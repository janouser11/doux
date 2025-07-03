import { NextRequest, NextResponse } from 'next/server';
import { processMessage, parseBasicKeywords } from '@/lib/claude';
import { TaskService, ConversationService } from '@/lib/db';
import { TaskOperation, Task, ChatResponse, ChatMessage } from '@/types';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { supabaseAdmin } from '@/lib/supabase';
import { v4 as uuidv4 } from 'uuid';
import { getCreditStatus } from '@/lib/credits';

export async function POST(request: NextRequest) {
  // Get session from NextAuth
  const session = await getServerSession(authOptions);

  // Check authentication
  let authenticatedSession;
  try {
    authenticatedSession = requireAuthentication(session);
  } catch (error) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Authentication required' },
      { status: 401 }
    );
  }

  const tenantId = authenticatedSession.user.tenant_id;

  try {
    const {
      message,
      conversation_id,
      timezone = 'UTC',
      context_window = 20,
    } = await request.json();

    if (!message || typeof message !== 'string' || message.length > 1000) {
      return NextResponse.json(
        { error: 'bad_request', message: 'Valid message is required (max 1000 chars)' },
        { status: 400 }
      );
    }

    // Handle conversation management with fallback
    let conversationId = conversation_id;
    let conversationHistory: ChatMessage[] = [];

    try {
      if (conversationId) {
        // Verify conversation exists and belongs to tenant
        const exists = await ConversationService.conversationExists(conversationId, tenantId);
        if (!exists) {
          // Invalid conversation ID, create a new one
          conversationId = await ConversationService.createConversation(tenantId);
        } else {
          // Load existing conversation history
          conversationHistory = await ConversationService.getConversation(conversationId, tenantId);
        }
      } else {
        // Create new conversation
        conversationId = await ConversationService.createConversation(tenantId);
      }
    } catch (convError) {
      console.error('Conversation management error:', convError);
      // Fallback: Continue without conversation persistence
      conversationId = null;
      conversationHistory = [];
    }

    // Save user message to conversation (with fallback)
    const userMessage: ChatMessage = {
      id: `msg_${uuidv4()}`,
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
    };

    if (conversationId) {
      try {
        await ConversationService.saveMessage(conversationId, userMessage, tenantId);
      } catch (saveError) {
        console.error('Failed to save user message:', saveError);
        // Continue without saving
      }
    }

    // Get current active tasks for context (scoped to tenant)
    const activeTasksResponse = await TaskService.getTasks(
      {
        status: ['inbox', 'active'],
        limit: 10,
      },
      tenantId
    );
    const recentTasks = activeTasksResponse.tasks;

    // Conversation loop - let Claude continue until the request is complete
    const MAX_ITERATIONS = 5; // Safety limit
    let iteration = 0;
    // Build Claude conversation format from our loaded history + new message
    const claudeHistory: Array<any> = [
      ...conversationHistory.slice(-context_window).map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
      { role: 'user', content: message },
    ];
    let allAffectedTasks: Task[] = [];
    let finalResponse = '';
    let lastToolUseId: string | undefined;
    let allOperationTypes: Set<string> = new Set();
    let lastCreditStatus: any = null;

    while (iteration < MAX_ITERATIONS) {
      iteration++;
      console.log(`\n🔄 CONVERSATION ITERATION ${iteration}`);

      let claudeResponse;
      let operation: TaskOperation | undefined;

      try {
        // Call Claude with conversation history
        console.log('=== CALLING CLAUDE API ===');
        console.log('Conversation turns:', claudeHistory.length);
        console.log('Recent tasks count:', recentTasks.length);

        // Add timeout protection (30 seconds)
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Claude API timeout')), 30000)
        );

        // For subsequent iterations, pass the conversation history
        const claudeMessages =
          iteration === 1
            ? claudeHistory // First iteration - include history for context
            : claudeHistory; // Subsequent - full conversation history

        claudeResponse = (await Promise.race([
          processMessage(claudeMessages, recentTasks, timezone, tenantId),
          timeoutPromise,
        ])) as any;

        operation = claudeResponse.operation;
        lastToolUseId = claudeResponse.toolUseId;
        // Store credit status from Claude response
        if (claudeResponse.creditStatus) {
          lastCreditStatus = claudeResponse.creditStatus;
        }
        console.log('=== CLAUDE API SUCCESS ===');
        console.log('Claude response message:', claudeResponse.message);
        console.log('Operation:', operation);
        console.log('Tool use ID:', lastToolUseId);

        // Add Claude's full response to conversation history (including tool uses)
        claudeHistory.push({
          role: 'assistant',
          content: claudeResponse.fullResponse || claudeResponse.message,
        });
      } catch (error) {
        console.error('=== CLAUDE API FAILED ===', error);
        break; // Exit loop on API failure
      }

      // Check if Claude is done (no operation = conversation complete)
      if (!operation) {
        console.log('✅ Claude has completed the request (no more operations)');
        finalResponse = claudeResponse.message;
        break; // Exit loop - Claude is done
      }

      // Execute the operation and format results for Claude
      const affectedTasks: Task[] = [];
      let operationType: 'create' | 'update' | 'delete' | 'query' | 'none' = 'none';

      // Execute the operation
      if (operation) {
        operationType = operation.action as any;
        allOperationTypes.add(operationType);

        try {
          switch (operation.action) {
            case 'create':
              if (operation.tasks) {
                for (const task of operation.tasks) {
                  const createdTask = await TaskService.createTask(
                    {
                      title: task.title,
                      description: task.description,
                      due_date: task.due_date,
                      priority: task.priority || 'medium',
                      status: task.status || 'inbox',
                      metadata: task.metadata || {},
                    },
                    tenantId
                  );
                  affectedTasks.push(createdTask);
                }
                // Tasks created successfully
              }
              break;

            case 'update':
              if (operation.tasks) {
                for (const task of operation.tasks) {
                  if (task.id) {
                    const updatedTask = await TaskService.updateTask(task.id, task, tenantId);
                    affectedTasks.push(updatedTask);
                  }
                }
                // Tasks updated successfully
              }
              break;

            case 'delete':
              if (operation.tasks) {
                for (const task of operation.tasks) {
                  if (task.id) {
                    await TaskService.deleteTask(task.id, tenantId);
                    affectedTasks.push(task);
                  }
                }
                // Tasks deleted successfully
              }
              break;

            case 'query':
              // Default to active tasks if no status specified
              const queryParams = operation.query_params || {};
              if (!queryParams.status && !queryParams.view) {
                queryParams.status = ['inbox', 'active'];
              }
              const queryResult = await TaskService.getTasks(queryParams, tenantId);
              affectedTasks.push(...queryResult.tasks);

              // Query executed successfully
              break;

            case 'bulk_update':
              // For simplicity, implement basic bulk update
              if (operation.bulk_criteria && operation.tasks?.[0]) {
                const queryResult = await TaskService.getTasks(operation.bulk_criteria, tenantId);
                for (const task of queryResult.tasks) {
                  const updatedTask = await TaskService.updateTask(
                    task.id!,
                    operation.tasks[0],
                    tenantId
                  );
                  affectedTasks.push(updatedTask);
                }
                // Bulk update completed
              }
              break;

            case 'bulk_delete':
              // Delete tasks matching criteria
              if (operation.bulk_criteria) {
                const queryResult = await TaskService.getTasks(operation.bulk_criteria, tenantId);
                for (const task of queryResult.tasks) {
                  await TaskService.deleteTask(task.id!, tenantId);
                  affectedTasks.push(task);
                }
              } else {
                // If no criteria, delete all tasks (dangerous but requested)
                const allTasks = await TaskService.getTasks({}, tenantId);
                for (const task of allTasks.tasks) {
                  await TaskService.deleteTask(task.id!, tenantId);
                  affectedTasks.push(task);
                }
              }
              // Bulk delete completed
              break;
          }

          // Archive task operation for ML training (Phase 4: Analytics)
          if (operation) {
            try {
              await supabaseAdmin.rpc('archive_task_operation', {
                p_tenant_id: tenantId,
                p_original_input: message,
                p_parsed_output: operation,
                p_task_id: affectedTasks[0]?.id || null,
                p_operation_type: operation.action,
                p_success: true,
                p_error_message: null,
              });
            } catch (analyticsError) {
              // Don't fail the main operation if analytics fails
              console.warn('Analytics tracking failed:', analyticsError);
            }
          }
        } catch (dbError) {
          console.error('Database operation failed:', dbError);

          // Archive failed operation for ML training
          if (operation) {
            try {
              await supabaseAdmin.rpc('archive_task_operation', {
                p_tenant_id: tenantId,
                p_original_input: message,
                p_parsed_output: operation,
                p_task_id: null,
                p_operation_type: operation.action,
                p_success: false,
                p_error_message: dbError instanceof Error ? dbError.message : String(dbError),
              });
            } catch (analyticsError) {
              console.warn('Analytics tracking failed for error case:', analyticsError);
            }
          }

          console.error('Operation execution failed, exiting conversation loop');
          finalResponse =
            'I encountered an error processing that operation. ' +
            (dbError instanceof Error ? dbError.message : String(dbError));
          break; // Exit loop on operation failure
        }
      } // End of operation if block

      // Add operation results to all affected tasks
      allAffectedTasks.push(...affectedTasks);

      // CRITICAL FIX: After executing operation, add tool result and get final response
      if (operation && lastToolUseId) {
        console.log(`📝 Operation completed, preparing tool result...`);

        // Prepare tool result based on operation type
        let toolResultContent = {};

        if (operation.action === 'query') {
          toolResultContent = {
            tasks: affectedTasks,
            total: affectedTasks.length,
            has_more: false,
          };
        } else if (operation.action === 'create') {
          toolResultContent = {
            created: affectedTasks,
            count: affectedTasks.length,
          };
        } else if (operation.action === 'update' || operation.action === 'bulk_update') {
          toolResultContent = {
            updated: affectedTasks,
            count: affectedTasks.length,
          };
        } else if (operation.action === 'delete' || operation.action === 'bulk_delete') {
          toolResultContent = {
            deleted: affectedTasks.length,
            tasks: affectedTasks.map((t) => ({ id: t.id, title: t.title })),
          };
        }

        // Add tool result to conversation
        claudeHistory.push({
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: lastToolUseId,
              content: JSON.stringify(toolResultContent),
            },
          ],
        });

        console.log('✅ Tool result added to conversation, continuing for final response...');
        // Continue loop to get Claude's final response
        continue;
      }

      // If no operation was requested, we're done
      if (!operation) {
        finalResponse = claudeResponse.message;
        console.log('✅ No operation requested - conversation complete');
        break;
      }

      // Track the last successful response (if no operation was performed)
      finalResponse = claudeResponse.message;
    } // End of conversation loop

    console.log(`\n🎉 CONVERSATION COMPLETE after ${iteration} iteration(s)`);
    console.log(`Total affected tasks: ${allAffectedTasks.length}`);

    // Save Claude's final response to the conversation (with fallback)
    const assistantMessage: ChatMessage = {
      id: `msg_${uuidv4()}`,
      role: 'assistant',
      content: finalResponse,
      timestamp: new Date().toISOString(),
      operation_performed:
        allAffectedTasks.length > 0
          ? {
              type: allAffectedTasks.some((t) => !t.id)
                ? 'create'
                : allAffectedTasks.some((t) => t.status === 'completed')
                  ? 'update'
                  : 'create',
              task_ids: allAffectedTasks.map((t) => t.id).filter(Boolean) as string[],
            }
          : undefined,
    };

    let currentConversation: any = null;

    if (conversationId) {
      try {
        await ConversationService.saveMessage(conversationId, assistantMessage, tenantId);

        // Get conversation metadata for response
        const conversations = await ConversationService.getRecentConversations(tenantId, 1);
        currentConversation = conversations.find((c) => c.id === conversationId);
      } catch (convSaveError) {
        console.error('Failed to save assistant message or get conversation:', convSaveError);
        // Continue without conversation metadata
      }
    }

    // Use the last credit status we stored from Claude response
    const creditStatus = lastCreditStatus;

    // Determine the primary operation type based on what was actually performed
    let primaryOperationType: 'create' | 'update' | 'delete' | 'query' | 'none' = 'none';
    if (allOperationTypes.size > 0) {
      // Priority: create > update > delete > query
      if (allOperationTypes.has('create')) primaryOperationType = 'create';
      else if (allOperationTypes.has('update')) primaryOperationType = 'update';
      else if (allOperationTypes.has('delete')) primaryOperationType = 'delete';
      else if (allOperationTypes.has('query')) primaryOperationType = 'query';
    }

    const response: ChatResponse = {
      response: finalResponse,
      operation: {
        type: primaryOperationType,
        affected_tasks: allAffectedTasks,
        count: allAffectedTasks.length,
      },
      conversation_id: conversationId,
      message_count: currentConversation?.message_count || 1,
      conversation_title: currentConversation?.title,
      credit_status: creditStatus
        ? {
            current_usage: creditStatus.current_usage,
            limit: creditStatus.limit,
            remaining: creditStatus.remaining,
            can_use_ai: creditStatus.can_use_ai,
            warning_message: creditStatus.warning_message,
          }
        : undefined,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('Chat API error:', error);

    const requestId = uuidv4();
    console.error(`Request ID ${requestId}:`, error);

    return NextResponse.json(
      {
        error: 'internal_error',
        message: 'An unexpected error occurred',
        request_id: requestId,
      },
      { status: 500 }
    );
  }
}
