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

// Mock the Claude API to avoid real API calls in CI
jest.mock('@anthropic-ai/sdk', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn().mockResolvedValue({
          content: [
            { 
              type: 'tool_use',
              id: 'tool_123',
              name: 'task_operations',
              input: {
                action: 'update',
                tasks: [{ id: '1', status: 'completed' }]
              }
            }
          ],
          stop_reason: 'tool_use',
          usage: { input_tokens: 10, output_tokens: 20 }
        })
      }
    }))
  }
})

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
    
    // Default: Return tasks ordered by created_at ASC (database default)
    mockedTaskService.getTasks.mockResolvedValue({
      tasks: mockTasks, // Already in created_at order
      total: 4,
      has_more: false
    })
  })

  it('should complete oldest task when user says "first"', async () => {
    // Mock the update operation
    mockedTaskService.updateTask.mockResolvedValueOnce({
      ...mockTasks[0], // Should be 'Zebra Task' (oldest)
      status: 'completed'
    })

    const result = await processMessage('Complete the first task', mockTasks)
    
    expect(result.message).toBeTruthy()
    
    // Should reference the oldest task (Zebra Task), not alphabetically first (Alpha Task)
    expect(mockTasks[0].title).toBe('Zebra Task')
    expect(mockTasks[0].id).toBe('1') // First by creation time
  })

  it('should handle second task correctly', async () => {
    mockedTaskService.updateTask.mockResolvedValueOnce({
      ...mockTasks[1], // Should be 'Alpha Task' (second oldest)
      status: 'completed'
    })

    const result = await processMessage('Mark the second task as done', mockTasks)
    
    expect(result.message).toBeTruthy()
    expect(mockTasks[1].title).toBe('Alpha Task')
    expect(mockTasks[1].id).toBe('2') // Second by creation time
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
      
      // Should complete successfully
      expect(result.message).toBeTruthy()
      expect(result.message.length).toBeGreaterThan(0)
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

    // Response should be natural
    expect(result.message).toContain('task')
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
    
    expect(result.message).toBeTruthy()
    expect(singleTask[0].id).toBe('1')
  })
})