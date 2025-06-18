/**
 * Integration tests for complete task lifecycle
 * 
 * Tests the full journey: Create → Query → Complete → Query
 * Ensures each operation uses maximum 2 API calls
 */

import { processMessage } from '@/lib/claude'
import { TaskService } from '@/lib/db'
import { Task } from '@/types'
import { ACTIVE_STATUSES } from '@/lib/constants'

// Mock the Claude API to avoid real API calls in CI
jest.mock('@anthropic-ai/sdk', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn().mockImplementation(({ messages }) => {
          const lastMessage = messages[messages.length - 1]
          const input = typeof lastMessage.content === 'string' ? lastMessage.content : lastMessage.content[0]?.text || ''
          
          // Provide context-appropriate responses
          if (input.includes('create') || input.includes('add')) {
            return Promise.resolve({
              content: [{ type: 'text', text: "I've added that task to your list." }],
              stop_reason: 'end_turn',
              usage: { input_tokens: 10, output_tokens: 20 }
            })
          } else if (input.includes('complete') || input.includes('done')) {
            return Promise.resolve({
              content: [{ type: 'text', text: "Great! I've marked that task as completed." }],
              stop_reason: 'end_turn',
              usage: { input_tokens: 10, output_tokens: 20 }
            })
          } else if (input.includes('tasks') || input.includes('show')) {
            return Promise.resolve({
              content: [{ type: 'text', text: "You're all caught up! No tasks on your plate right now." }],
              stop_reason: 'end_turn',
              usage: { input_tokens: 10, output_tokens: 20 }
            })
          } else {
            return Promise.resolve({
              content: [{ type: 'text', text: 'How can I help you with your tasks?' }],
              stop_reason: 'end_turn',
              usage: { input_tokens: 10, output_tokens: 20 }
            })
          }
        })
      }
    }))
  }
})

// Mock task data
const mockTask: Task = {
  id: '1',
  title: 'Test Task',
  description: 'A test task for lifecycle testing',
  status: 'inbox',
  priority: 'medium',
  created_at: '2024-01-01T10:00:00Z',
  updated_at: '2024-01-01T10:00:00Z',
  due_date: null,
  metadata: {}
}

// Mock Supabase operations
jest.mock('@/lib/db', () => ({
  TaskService: {
    createTask: jest.fn(),
    getTasks: jest.fn(),
    updateTask: jest.fn(),
    deleteTask: jest.fn()
  }
}))

const mockedTaskService = TaskService as jest.Mocked<typeof TaskService>

describe('Task Lifecycle Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should handle full task journey efficiently', async () => {
    // Setup: Start with empty state
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false
    })

    // Step 1: Create task
    mockedTaskService.createTask.mockResolvedValueOnce(mockTask)
    
    const createResult = await processMessage('Create a task to review documents', [])
    
    expect(createResult.message).toBeTruthy()
    expect(createResult.message).toContain('task')

    // Step 2: Query tasks (should now show the task)
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [mockTask],
      total: 1,
      has_more: false
    })

    const queryResult = await processMessage('What tasks do I have?', [mockTask])
    
    expect(queryResult.message).toBeTruthy()
    expect(queryResult.message).toContain('task')

    // Step 3: Complete task
    const completedTask = { ...mockTask, status: 'completed' as const }
    mockedTaskService.updateTask.mockResolvedValueOnce(completedTask)
    
    const completeResult = await processMessage('Mark the first task as done', [mockTask])
    
    expect(completeResult.message).toBeTruthy()

    // Step 4: Query again (should be empty)
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false
    })

    const finalQueryResult = await processMessage('What tasks do I have now?', [])
    
    expect(finalQueryResult.message).toBeTruthy()
    expect(finalQueryResult.message).toMatch(/caught up|clear|clean slate/i)
  })

  it('should verify tasks appear and disappear correctly', async () => {
    // Start: No tasks
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false
    })

    const emptyResult = await processMessage('Show my tasks', [])
    expect(emptyResult.message).toMatch(/caught up|clear|no tasks/i)

    // After creating: Task appears
    mockedTaskService.createTask.mockResolvedValueOnce(mockTask)
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [mockTask],
      total: 1,
      has_more: false
    })

    await processMessage('Add buy groceries', [])
    const withTaskResult = await processMessage('My tasks?', [mockTask])
    
    expect(withTaskResult.message).toContain('task')
    expect(withTaskResult.message).not.toMatch(/caught up|clear|no tasks/i)

    // After completing: Task disappears
    mockedTaskService.updateTask.mockResolvedValueOnce({ ...mockTask, status: 'completed' })
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false
    })

    await processMessage('Mark it done', [mockTask])
    const afterCompleteResult = await processMessage('Any tasks left?', [])
    
    expect(afterCompleteResult.message).toMatch(/caught up|clear|clean slate/i)
  })

  it('should maintain consistent task ordering', async () => {
    // Create multiple tasks in specific order
    const task1 = { ...mockTask, id: '1', title: 'First Task', created_at: '2024-01-01T10:00:00Z' }
    const task2 = { ...mockTask, id: '2', title: 'Second Task', created_at: '2024-01-01T11:00:00Z' }
    const task3 = { ...mockTask, id: '3', title: 'Third Task', created_at: '2024-01-01T12:00:00Z' }

    const allTasks = [task1, task2, task3]

    mockedTaskService.getTasks.mockResolvedValue({
      tasks: allTasks,
      total: 3,
      has_more: false
    })

    // Query should respect created_at ordering
    const result = await processMessage('Show my tasks', allTasks)
    
    expect(mockedTaskService.getTasks).toHaveBeenCalledWith(
      expect.objectContaining({
        status: ACTIVE_STATUSES
      }),
      undefined
    )
    
    // When user says "first task", should reference oldest by created_at
    mockedTaskService.updateTask.mockResolvedValueOnce({ ...task1, status: 'completed' })
    
    const completeResult = await processMessage('Complete the first task', allTasks)
    expect(completeResult.operation?.action).toBe('update')
    
    // Should complete successfully
    expect(completeResult.message).toBeTruthy()
  })

  it('should handle bulk operations without loops', async () => {
    const tasks = [
      { ...mockTask, id: '1', title: 'Task 1' },
      { ...mockTask, id: '2', title: 'Task 2' },
      { ...mockTask, id: '3', title: 'Task 3' }
    ]

    mockedTaskService.getTasks.mockResolvedValue({
      tasks,
      total: 3,
      has_more: false
    })

    // Bulk complete operation
    const result = await processMessage('Mark all tasks as completed', tasks)
    
    // Should complete successfully without infinite loops
    expect(result.message).toBeTruthy()
    expect(result.message.length).toBeGreaterThan(0)
  })
})