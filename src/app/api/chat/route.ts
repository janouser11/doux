import { NextRequest, NextResponse } from 'next/server'
import { processMessage, parseBasicKeywords } from '@/lib/claude'
import { TaskService } from '@/lib/db'
import { TaskOperation, Task, ChatResponse } from '@/types'
import { getServerSession } from 'next-auth'
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth'
import { supabaseAdmin } from '@/lib/supabase'
import { v4 as uuidv4 } from 'uuid'

export async function POST(request: NextRequest) {
  // Get session from NextAuth
  const session = await getServerSession(authOptions)
  
  // Check authentication
  let authenticatedSession
  try {
    authenticatedSession = requireAuthentication(session)
  } catch (error) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Authentication required' },
      { status: 401 }
    )
  }
  
  const tenantId = authenticatedSession.user.tenant_id
  
  try {
    const { message, conversation_id, timezone = 'UTC' } = await request.json()
    
    if (!message || typeof message !== 'string' || message.length > 1000) {
      return NextResponse.json(
        { error: 'bad_request', message: 'Valid message is required (max 1000 chars)' },
        { status: 400 }
      )
    }
    
    // Get current active tasks for context (scoped to tenant)
    const activeTasksResponse = await TaskService.getTasks({ 
      status: ['inbox', 'active'],
      limit: 10
    }, tenantId)
    const recentTasks = activeTasksResponse.tasks
    
    // Conversation loop - let Claude continue until the request is complete
    const MAX_ITERATIONS = 5 // Safety limit
    let iteration = 0
    let conversationHistory: Array<{ role: 'user' | 'assistant', content: string }> = [
      { role: 'user', content: message }
    ]
    let allAffectedTasks: Task[] = []
    let finalResponse = ''
    
    while (iteration < MAX_ITERATIONS) {
      iteration++
      console.log(`\n🔄 CONVERSATION ITERATION ${iteration}`)
      
      let claudeResponse
      let operation: TaskOperation | undefined
      
      try {
        // Call Claude with conversation history
        console.log('=== CALLING CLAUDE API ===')
        console.log('Conversation turns:', conversationHistory.length)
        console.log('Recent tasks count:', recentTasks.length)
        
        // Add timeout protection (30 seconds)
        const timeoutPromise = new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Claude API timeout')), 30000)
        )
        
        // For subsequent iterations, pass the conversation history
        const claudeMessages = iteration === 1 
          ? conversationHistory[0].content  // First iteration - just the user message
          : conversationHistory             // Subsequent - full conversation history
        
        claudeResponse = await Promise.race([
          processMessage(
            iteration === 1 ? message : conversationHistory, 
            recentTasks, 
            timezone, 
            tenantId
          ),
          timeoutPromise
        ]) as any
        
        operation = claudeResponse.operation
        console.log('=== CLAUDE API SUCCESS ===')
        console.log('Claude response message:', claudeResponse.message)
        console.log('Operation:', operation)
        
        // Add Claude's response to conversation history
        conversationHistory.push({ role: 'assistant', content: claudeResponse.message })
        
      } catch (error) {
        console.error('=== CLAUDE API FAILED ===', error)
        break // Exit loop on API failure
      }
    
      // Check if Claude is done (no operation = conversation complete)
      if (!operation) {
        console.log('✅ Claude has completed the request (no more operations)')
        finalResponse = claudeResponse.message
        break // Exit loop - Claude is done
      }
      
      // Execute the operation and format results for Claude
      const affectedTasks: Task[] = []
      let operationType: 'create' | 'update' | 'delete' | 'query' | 'none' = 'none'
      let operationResult = ''
      
      // Execute the operation
      if (operation) {
        operationType = operation.action as any
        
        try {
          switch (operation.action) {
            case 'create':
            if (operation.tasks) {
              for (const task of operation.tasks) {
                const createdTask = await TaskService.createTask({
                  title: task.title,
                  description: task.description,
                  due_date: task.due_date,
                  priority: task.priority || 'medium',
                  status: task.status || 'inbox',
                  metadata: task.metadata || {},
                }, tenantId)
                affectedTasks.push(createdTask)
              }
              // Format result for Claude
              const taskTitles = affectedTasks.map(t => `"${t.title}"`).join(', ')
              operationResult = `I've successfully added ${affectedTasks.length} task${affectedTasks.length > 1 ? 's' : ''}: ${taskTitles}`
            }
            break
            
          case 'update':
            if (operation.tasks) {
              for (const task of operation.tasks) {
                if (task.id) {
                  const updatedTask = await TaskService.updateTask(task.id, task, tenantId)
                  affectedTasks.push(updatedTask)
                }
              }
              // Format result with specific completion acknowledgments and remaining tasks
              if (affectedTasks.length === 1) {
                const task = affectedTasks[0]
                if (task.status === 'completed') {
                  // Get remaining active tasks for context
                  const remainingTasksResponse = await TaskService.getTasks({ 
                    status: ['inbox', 'active'],
                    limit: 5
                  }, tenantId)
                  const remainingCount = remainingTasksResponse.total
                  
                  if (remainingCount > 0) {
                    operationResult = `I marked "${task.title}" as done! You have ${remainingCount} task${remainingCount > 1 ? 's' : ''} remaining.`
                  } else {
                    operationResult = `I marked "${task.title}" as done! All your tasks are now complete - great work!`
                  }
                } else if (operation.tasks[0].priority) {
                  operationResult = `I updated "${task.title}" to ${task.priority} priority.`
                } else {
                  operationResult = `I updated the task "${task.title}".`
                }
              } else {
                const completedTasks = affectedTasks.filter(t => t.status === 'completed')
                if (completedTasks.length > 0) {
                  const taskTitles = completedTasks.map(t => `"${t.title}"`).join(', ')
                  
                  // Get remaining active tasks for context
                  const remainingTasksResponse = await TaskService.getTasks({ 
                    status: ['inbox', 'active'],
                    limit: 5
                  }, tenantId)
                  const remainingCount = remainingTasksResponse.total
                  
                  if (remainingCount > 0) {
                    operationResult = `I marked ${completedTasks.length} task${completedTasks.length > 1 ? 's' : ''} as done: ${taskTitles}. You have ${remainingCount} task${remainingCount > 1 ? 's' : ''} remaining.`
                  } else {
                    operationResult = `I marked ${completedTasks.length} task${completedTasks.length > 1 ? 's' : ''} as done: ${taskTitles}. All your tasks are now complete!`
                  }
                } else {
                  operationResult = `I've updated ${affectedTasks.length} tasks.`
                }
              }
            }
            break
            
          case 'delete':
            if (operation.tasks) {
              for (const task of operation.tasks) {
                if (task.id) {
                  await TaskService.deleteTask(task.id, tenantId)
                  affectedTasks.push(task)
                }
              }
              // Format result for Claude
              operationResult = `I've deleted ${affectedTasks.length} task${affectedTasks.length > 1 ? 's' : ''}`
            }
            break
            
          case 'query':
            // Default to active tasks if no status specified
            const queryParams = operation.query_params || {}
            if (!queryParams.status && !queryParams.view) {
              queryParams.status = ['inbox', 'active']
            }
            const queryResult = await TaskService.getTasks(queryParams, tenantId)
            affectedTasks.push(...queryResult.tasks)
            
            // Format query results clearly for Claude
            if (queryResult.tasks.length > 0) {
              const taskList = queryResult.tasks.map((task) => {
                // Simple status indicator  
                const statusIndicator = task.status === 'completed' ? '✓' : 
                                      task.status === 'active' ? '→' : '•'
                
                // Priority indicator (only for urgent/high)
                const priorityIndicator = task.priority === 'urgent' ? ' [URGENT]' : 
                                        task.priority === 'high' ? ' [HIGH]' : ''
                
                let taskInfo = `${statusIndicator} ${task.title}${priorityIndicator}`
                if (task.due_date) {
                  const dueDate = new Date(task.due_date).toLocaleDateString()
                  taskInfo += ` (due: ${dueDate})`
                }
                return taskInfo
              }).join('\n')
              
              operationResult = `Here are your current tasks:\n${taskList}`
            } else {
              // Check if this is a general status query vs filtered search
              const isGeneralStatusQuery = !operation.query_params ||
                (operation.query_params.status && 
                 Array.isArray(operation.query_params.status) && 
                 operation.query_params.status.includes('active') && 
                 operation.query_params.status.includes('inbox') &&
                 !operation.query_params.priority &&
                 !operation.query_params.search &&
                 !operation.query_params.view) ||
                // Also handle case with no query params (general "show all" request)
                (Object.keys(operation.query_params || {}).length === 0 || 
                 (Object.keys(operation.query_params || {}).length === 1 && operation.query_params.limit))
              
              if (isGeneralStatusQuery) {
                operationResult = "All done! You've completed all your active tasks. Great work staying on top of everything!"
              } else {
                operationResult = "No tasks found matching those criteria. Try adjusting your search or check if you have tasks with different priorities or statuses."
              }
            }
            break
            
          case 'bulk_update':
            // For simplicity, implement basic bulk update
            if (operation.bulk_criteria && operation.tasks?.[0]) {
              const queryResult = await TaskService.getTasks(operation.bulk_criteria, tenantId)
              for (const task of queryResult.tasks) {
                const updatedTask = await TaskService.updateTask(task.id!, operation.tasks[0], tenantId)
                affectedTasks.push(updatedTask)
              }
            }
            break
            
          case 'bulk_delete':
            // Delete tasks matching criteria
            if (operation.bulk_criteria) {
              const queryResult = await TaskService.getTasks(operation.bulk_criteria, tenantId)
              for (const task of queryResult.tasks) {
                await TaskService.deleteTask(task.id!, tenantId)
                affectedTasks.push(task)
              }
            } else {
              // If no criteria, delete all tasks (dangerous but requested)
              const allTasks = await TaskService.getTasks({}, tenantId)
              for (const task of allTasks.tasks) {
                await TaskService.deleteTask(task.id!, tenantId)
                affectedTasks.push(task)
              }
            }
            break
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
              p_error_message: null
            })
          } catch (analyticsError) {
            // Don't fail the main operation if analytics fails
            console.warn('Analytics tracking failed:', analyticsError)
          }
        }
      } catch (dbError) {
        console.error('Database operation failed:', dbError)
        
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
              p_error_message: dbError instanceof Error ? dbError.message : String(dbError)
            })
          } catch (analyticsError) {
            console.warn('Analytics tracking failed for error case:', analyticsError)
          }
        }
        
        console.error('Operation execution failed, exiting conversation loop')
        finalResponse = 'I encountered an error processing that operation. ' + (dbError instanceof Error ? dbError.message : String(dbError))
        break // Exit loop on operation failure
      }
      
      // Add operation results to all affected tasks
      allAffectedTasks.push(...affectedTasks)
      
      // Log operation results but DON'T send them back to Claude
      // (This was causing a conversation loop where Claude kept recreating tasks)
      if (operationResult) {
        console.log(`📝 Operation completed: ${operationResult.substring(0, 100)}...`)
        // Do NOT add this to conversationHistory - it causes Claude to repeat operations
        
        // For query operations, return the formatted results instead of Claude's message
        if (operation.action === 'query') {
          finalResponse = operationResult
          console.log('✅ Query operation completed - returning formatted results')
        } else {
          // For other operations, return Claude's message
          finalResponse = claudeResponse.message
          console.log('✅ Operation completed successfully - ending conversation')
        }
        break // Exit loop after successful operation
      }
      
      // Track the last successful response (if no operation was performed)
      finalResponse = claudeResponse.message
    }
    
    } // End of conversation loop
    
    console.log(`\n🎉 CONVERSATION COMPLETE after ${iteration} iteration(s)`)
    console.log(`Total affected tasks: ${allAffectedTasks.length}`)
    
    const response: ChatResponse = {
      response: finalResponse,
      operation: {
        type: allAffectedTasks.length > 0 ? 'create' : 'none', // Simplified for now
        affected_tasks: allAffectedTasks,
        count: allAffectedTasks.length,
      },
      conversation_id: conversation_id || uuidv4(),
    }
    
    return NextResponse.json(response)
    
  } catch (error) {
    console.error('Chat API error:', error)
    
    const requestId = uuidv4()
    console.error(`Request ID ${requestId}:`, error)
    
    return NextResponse.json(
      {
        error: 'internal_error',
        message: 'An unexpected error occurred',
        request_id: requestId,
      },
      { status: 500 }
    )
  }
}