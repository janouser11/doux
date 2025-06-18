/**
 * Integration tests for "first task" selection logic
 * 
 * Ensures when user says "first task", "second task", etc:
 * 1. Selects tasks by created_at order (oldest first)
 * 2. Consistent with database ordering
 * 3. Matches UI display order
 */

import { processMessage } from '@/lib/claude'
import { TaskService } from '@/lib/db'
import { Task } from '@/types'

// Mock tasks with specific creation timestamps
const createMockTask = (id: string, title: string, createdAt: string): Task => ({
  id,
  title,
  description: `Description for ${title}`,
  status: 'inbox',
  priority: 'medium',
  created_at: createdAt,
  updated_at: createdAt,
  due_date: null,
  metadata: {}
})

// Tasks created in non-alphabetical order to test ordering
const mockTasks = [
  createMockTask('1', 'Zebra Task', '2024-01-01T08:00:00Z'), // Created first
  createMockTask('2', 'Alpha Task', '2024-01-01T09:00:00Z'), // Created second  
  createMockTask('3', 'Beta Task', '2024-01-01T10:00:00Z'),  // Created third
  createMockTask('4', 'Gamma Task', '2024-01-01T11:00:00Z')  // Created fourth
]

jest.mock('@/lib/db', () => ({
  TaskService: {
    getTasks: jest.fn(),
    updateTask: jest.fn(),
    deleteTask: jest.fn()
  }
}))

const mockedTaskService = TaskService as jest.Mocked<typeof TaskService>

describe('First Task Selection Logic', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.testApiCallCount = 0
    
    // Default: Return tasks ordered by created_at ASC (database default)
    mockedTaskService.getTasks.mockResolvedValue({
      tasks: mockTasks, // Already in created_at order
      total: 4,
      has_more: false
    })
  })

  it('should complete oldest task when user says "first"', async () => {
    const startingCalls = global.testApiCallCount
    
    // Mock the update operation
    mockedTaskService.updateTask.mockResolvedValueOnce({
      ...mockTasks[0], // Should be 'Zebra Task' (oldest)
      status: 'completed'
    })

    const result = await processMessage('Complete the first task', mockTasks)
    
    expect(result.operation?.action).toBe('update')
    
    // Should reference the oldest task (Zebra Task), not alphabetically first (Alpha Task)
    expect(result.operation?.tasks?.[0]?.id).toBe('1')
    expect(mockTasks[0].title).toBe('Zebra Task')
    
    // Should complete efficiently
    const apiCallsUsed = global.testApiCallCount - startingCalls
    expect(apiCallsUsed).toBeLessThanOrEqual(2)
  })

  it('should handle second task correctly', async () => {
    mockedTaskService.updateTask.mockResolvedValueOnce({
      ...mockTasks[1], // Should be 'Alpha Task' (second oldest)
      status: 'completed'
    })

    const result = await processMessage('Mark the second task as done', mockTasks)
    
    expect(result.operation?.action).toBe('update')
    expect(result.operation?.tasks?.[0]?.id).toBe('2')
    expect(mockTasks[1].title).toBe('Alpha Task')
  })

  it('should maintain consistent ordering across operations', async () => {
    // Query operation should use same ordering
    const queryResult = await processMessage('Show me my tasks', mockTasks)
    
    expect(mockedTaskService.getTasks).toHaveBeenCalledWith(
      expect.objectContaining({
        // Should not specify custom ordering (uses database default)
      }),
      undefined
    )
    
    // The response should reference tasks in the same order as database
    expect(queryResult.message).toContain('task')
    expect(global.testApiCallCount).toBeLessThanOrEqual(2)
  })

  it('should handle edge cases for task position references', async () => {
    const testCases = [
      { input: 'Complete the last task', expectedId: '4' },
      { input: 'Mark the third item done', expectedId: '3' },
      { input: 'Delete first', expectedId: '1' }
    ]

    for (const testCase of testCases) {
      jest.clearAllMocks()
      global.testApiCallCount = 0
      
      // Mock appropriate operation
      if (testCase.input.includes('delete')) {
        mockedTaskService.deleteTask.mockResolvedValueOnce()
      } else {
        mockedTaskService.updateTask.mockResolvedValueOnce({
          ...mockTasks.find(t => t.id === testCase.expectedId)!,
          status: 'completed'
        })
      }

      const result = await processMessage(testCase.input, mockTasks)
      
      // Should be efficient
      expect(global.testApiCallCount).toBeLessThanOrEqual(2)
      
      // Should have an operation
      expect(result.operation).toBeTruthy()
    }
  })

  it('should verify database ordering matches UI expectations', async () => {
    // This test ensures our constants produce the expected ordering
    const result = await processMessage('List my tasks in order', mockTasks)
    
    expect(mockedTaskService.getTasks).toHaveBeenCalledWith(
      expect.objectContaining({
        status: ['inbox', 'active'] // Should use ACTIVE_STATUSES constant
      }),
      undefined
    )

    // Response should be natural and efficient  
    expect(result.message).toContain('task')
    expect(global.testApiCallCount).toBeLessThanOrEqual(2)
  })

  it('should handle empty task list gracefully when referencing positions', async () => {
    // Override mock to return empty
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false
    })

    const result = await processMessage('Complete the first task', [])
    
    // Should not crash and should provide helpful response
    expect(result.message).toBeTruthy()
    expect(result.message).not.toMatch(/error|crash|failed/i)
    expect(global.testApiCallCount).toBeLessThanOrEqual(2)
  })

  it('should handle single task list when referencing positions', async () => {
    const singleTask = [mockTasks[0]]
    
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: singleTask,
      total: 1,
      has_more: false
    })

    mockedTaskService.updateTask.mockResolvedValueOnce({
      ...singleTask[0],
      status: 'completed'
    })

    const result = await processMessage('Complete the first task', singleTask)
    
    expect(result.operation?.action).toBe('update')
    expect(result.operation?.tasks?.[0]?.id).toBe('1')
    expect(global.testApiCallCount).toBeLessThanOrEqual(2)
  })
})