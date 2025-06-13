import { NextRequest, NextResponse } from 'next/server'
import { processMessage, parseBasicKeywords } from '@/lib/claude'
import { TaskService } from '@/lib/db'
import { TaskOperation, Task, ChatResponse } from '@/types'
import { requireAuth } from '@/lib/auth-server'
import { v4 as uuidv4 } from 'uuid'

export async function POST(request: NextRequest) {
  // Check authentication
  const authError = requireAuth(request)
  if (authError) return authError
  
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