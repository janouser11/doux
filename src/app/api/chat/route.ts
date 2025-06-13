import { NextRequest, NextResponse } from 'next/server'
import { processMessage, parseBasicKeywords } from '@/lib/claude'
import { TaskService } from '@/lib/db'
import { TaskOperation, Task, ChatResponse } from '@/types'
import { requireAuth } from '@/lib/auth-server'
import { v4 as uuidv4 } from 'uuid'

export async function POST(request: NextRequest) {
  // Auth temporarily disabled for testing
  // const authError = requireAuth(request)
  // if (authError) return authError
  
  try {
    const { message, conversation_id, timezone = 'UTC' } = await request.json()
    
    if (!message || typeof message !== 'string' || message.length > 1000) {
      return NextResponse.json(
        { error: 'bad_request', message: 'Valid message is required (max 1000 chars)' },
        { status: 400 }
      )
    }
    
    // Get recent tasks for context
    const recentTasks = await TaskService.getRecentTasks(5)
    
    let claudeResponse
    let operation: TaskOperation | undefined
    
    try {
      // Try Claude API first
      claudeResponse = await processMessage(message, recentTasks, timezone)
      operation = claudeResponse.operation
    } catch (error) {
      console.error('Claude API failed, using fallback:', error)
      
      // Fallback to basic keyword parsing
      operation = parseBasicKeywords(message) || undefined
      claudeResponse = {
        message: operation 
          ? 'I understood your request and will process it.'
          : "I'm having trouble understanding that request. Try something like 'create task' or 'show today's tasks'.",
      }
    }
    
    const affectedTasks: Task[] = []
    let operationType: 'create' | 'update' | 'delete' | 'query' | 'none' = 'none'
    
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
                })
                affectedTasks.push(createdTask)
              }
            }
            break
            
          case 'update':
            if (operation.tasks) {
              for (const task of operation.tasks) {
                if (task.id) {
                  const updatedTask = await TaskService.updateTask(task.id, task)
                  affectedTasks.push(updatedTask)
                }
              }
            }
            break
            
          case 'delete':
            if (operation.tasks) {
              for (const task of operation.tasks) {
                if (task.id) {
                  await TaskService.deleteTask(task.id)
                  affectedTasks.push(task)
                }
              }
            }
            break
            
          case 'query':
            const queryResult = await TaskService.getTasks(operation.query_params || {})
            affectedTasks.push(...queryResult.tasks)
            
            // Format query results for chat display
            if (queryResult.tasks.length > 0) {
              const taskList = queryResult.tasks.map((task, index) => {
                // Simple status indicator  
                const statusIndicator = task.status === 'completed' ? '✓' : 
                                      task.status === 'active' ? '→' : '•'
                
                // Priority indicator (only for urgent/high)
                const priorityIndicator = task.priority === 'urgent' ? ' [URGENT]' : 
                                        task.priority === 'high' ? ' [HIGH]' : ''
                
                let taskInfo = `${index + 1}. ${statusIndicator} ${task.title}${priorityIndicator}`
                if (task.due_date) {
                  const dueDate = new Date(task.due_date).toLocaleDateString()
                  taskInfo += ` (due: ${dueDate})`
                }
                return taskInfo
              }).join('\n')
              
              // Combine Claude's personalized intro with formatted task list
              const existingMessage = claudeResponse.message || ""
              claudeResponse.message = existingMessage + "\n\n" + taskList
            } else {
              // Append a helpful message about having no tasks
              const existingMessage = claudeResponse.message || "I checked your tasks for you."
              claudeResponse.message = existingMessage + "\n\nYou don't have any tasks matching that criteria. Looks like you're all caught up! 🎉"
            }
            break
            
          case 'bulk_update':
            // For simplicity, implement basic bulk update
            if (operation.bulk_criteria && operation.tasks?.[0]) {
              const queryResult = await TaskService.getTasks(operation.bulk_criteria)
              for (const task of queryResult.tasks) {
                const updatedTask = await TaskService.updateTask(task.id!, operation.tasks[0])
                affectedTasks.push(updatedTask)
              }
            }
            break
            
          case 'bulk_delete':
            // Delete tasks matching criteria
            if (operation.bulk_criteria) {
              const queryResult = await TaskService.getTasks(operation.bulk_criteria)
              for (const task of queryResult.tasks) {
                await TaskService.deleteTask(task.id!)
                affectedTasks.push(task)
              }
            } else {
              // If no criteria, delete all tasks (dangerous but requested)
              const allTasks = await TaskService.getTasks({})
              for (const task of allTasks.tasks) {
                await TaskService.deleteTask(task.id!)
                affectedTasks.push(task)
              }
            }
            break
        }
      } catch (dbError) {
        console.error('Database operation failed:', dbError)
        return NextResponse.json(
          { error: 'internal_error', message: 'Failed to execute task operation' },
          { status: 500 }
        )
      }
    }
    
    const response: ChatResponse = {
      response: claudeResponse.message,
      operation: {
        type: operationType,
        affected_tasks: affectedTasks,
        count: affectedTasks.length,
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