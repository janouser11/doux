/**
 * Integration tests for API call efficiency
 * 
 * Critical performance monitoring:
 * 1. No operation exceeds 2 Claude API calls
 * 2. Bulk operations don't create infinite loops  
 * 3. Conversation flow completes in minimal iterations
 */

import { processMessage } from '@/lib/claude'
import { TaskService } from '@/lib/db'
import { Task } from '@/types'
import { API_LIMITS } from '@/lib/constants'

const mockTask: Task = {
  id: '1',
  title: 'Test Task',
  description: 'A test task',
  status: 'inbox',
  priority: 'medium',
  created_at: '2024-01-01T10:00:00Z',
  updated_at: '2024-01-01T10:00:00Z',
  due_date: null,
  metadata: {}
}

jest.mock('@/lib/db', () => ({
  TaskService: {
    createTask: jest.fn(),
    getTasks: jest.fn(),
    updateTask: jest.fn(),
    deleteTask: jest.fn()
  }
}))

const mockedTaskService = TaskService as jest.Mocked<typeof TaskService>

describe('API Efficiency Monitoring', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.testApiCallCount = 0
  })

  it('should never exceed 2 API calls per request', async () => {
    const operations = [
      // Query operations
      { input: 'What tasks do I have?', setupTasks: [] },
      { input: 'Show my tasks', setupTasks: [mockTask] },
      { input: 'Any tasks for me?', setupTasks: [] },
      
      // Create operations  
      { input: 'Create a task to buy groceries', setupTasks: [] },
      { input: 'Add finish report to my list', setupTasks: [] },
      
      // Update operations
      { input: 'Mark the first task done', setupTasks: [mockTask] },
      { input: 'Complete task 1', setupTasks: [mockTask] },
      
      // Bulk operations
      { input: 'Mark all tasks as completed', setupTasks: [mockTask, { ...mockTask, id: '2' }] }
    ]

    // Setup mocks for all operations
    mockedTaskService.getTasks.mockResolvedValue({
      tasks: [],
      total: 0,
      has_more: false
    })
    mockedTaskService.createTask.mockResolvedValue(mockTask)
    mockedTaskService.updateTask.mockResolvedValue({ ...mockTask, status: 'completed' })

    for (const operation of operations) {
      const startingCalls = global.testApiCallCount
      
      await processMessage(operation.input, operation.setupTasks)
      
      const apiCallsUsed = global.testApiCallCount - startingCalls
      
      // Critical constraint: Never exceed 2 API calls
      expect(apiCallsUsed).toBeLessThanOrEqual(API_LIMITS.MAX_ITERATIONS_PER_REQUEST)
      expect(apiCallsUsed).toBeGreaterThan(0) // Should make at least one call
    }
  })

  it('should handle conversation history efficiently', async () => {
    const conversationHistory = [
      { role: 'user' as const, content: 'Hello Claude' },
      { role: 'assistant' as const, content: 'Hello! How can I help you today?' },
      { role: 'user' as const, content: 'What tasks do I have?' }
    ]

    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false
    })

    const startingCalls = global.testApiCallCount
    
    const result = await processMessage(conversationHistory, [])
    
    const apiCallsUsed = global.testApiCallCount - startingCalls
    
    // Conversation history should not increase API call count
    expect(apiCallsUsed).toBeLessThanOrEqual(API_LIMITS.MAX_ITERATIONS_PER_REQUEST)
    expect(result.message).toBeTruthy()
  })

  it('should complete bulk operations in minimal iterations', async () => {
    // Create multiple tasks for bulk operation
    const multipleTasks = [
      { ...mockTask, id: '1', title: 'Task 1' },
      { ...mockTask, id: '2', title: 'Task 2' },
      { ...mockTask, id: '3', title: 'Task 3' },
      { ...mockTask, id: '4', title: 'Task 4' },
      { ...mockTask, id: '5', title: 'Task 5' }
    ]

    mockedTaskService.getTasks.mockResolvedValue({
      tasks: multipleTasks,
      total: 5,
      has_more: false
    })

    const bulkOperations = [
      'Mark all tasks as completed',
      'Delete all my tasks',
      'Set all priorities to high',
      'Complete everything on my list'
    ]

    for (const operation of bulkOperations) {
      const startingCalls = global.testApiCallCount
      
      await processMessage(operation, multipleTasks)
      
      const apiCallsUsed = global.testApiCallCount - startingCalls
      
      // Bulk operations should complete in 2 iterations, not 5+
      expect(apiCallsUsed).toBeLessThanOrEqual(API_LIMITS.MAX_ITERATIONS_PER_REQUEST)
      
      // Should not approach the old buggy behavior (5+ calls)
      expect(apiCallsUsed).toBeLessThan(5)
    }
  })

  it('should prevent infinite loops in conversation flow', async () => {
    // Simulate potential loop conditions
    const loopRiskScenarios = [
      { input: 'Show tasks', tasks: [] }, // Empty result
      { input: 'Complete all', tasks: [] }, // No tasks to complete
      { input: 'What should I do?', tasks: [] }, // Open-ended query
      { input: 'Help me prioritize', tasks: [mockTask] } // Complex request
    ]

    mockedTaskService.getTasks.mockResolvedValue({
      tasks: [],
      total: 0,
      has_more: false
    })

    for (const scenario of loopRiskScenarios) {
      const startingCalls = global.testApiCallCount
      const maxSafeCalls = 10 // Safety limit much higher than expected
      
      await processMessage(scenario.input, scenario.tasks)
      
      const apiCallsUsed = global.testApiCallCount - startingCalls
      
      // Should never approach infinite loop territory
      expect(apiCallsUsed).toBeLessThan(maxSafeCalls)
      expect(apiCallsUsed).toBeLessThanOrEqual(API_LIMITS.MAX_ITERATIONS_PER_REQUEST)
    }
  })

  it('should track API usage accurately during complex operations', async () => {
    // Complex multi-step scenario
    const startingCalls = global.testApiCallCount
    
    // Step 1: Query empty state
    mockedTaskService.getTasks.mockResolvedValueOnce({
      tasks: [],
      total: 0,
      has_more: false
    })
    await processMessage('What tasks do I have?', [])
    const afterQuery = global.testApiCallCount
    
    // Step 2: Create task
    mockedTaskService.createTask.mockResolvedValueOnce(mockTask)
    await processMessage('Create a task to review documents', [])
    const afterCreate = global.testApiCallCount
    
    // Step 3: Complete task
    mockedTaskService.updateTask.mockResolvedValueOnce({ ...mockTask, status: 'completed' })
    await processMessage('Mark it done', [mockTask])
    const afterComplete = global.testApiCallCount
    
    // Each step should use ≤2 calls
    expect(afterQuery - startingCalls).toBeLessThanOrEqual(2)
    expect(afterCreate - afterQuery).toBeLessThanOrEqual(2)
    expect(afterComplete - afterCreate).toBeLessThanOrEqual(2)
    
    // Total should be ≤6 calls (3 operations × 2 max)
    expect(afterComplete - startingCalls).toBeLessThanOrEqual(6)
  })

  it('should maintain efficiency under rapid requests', async () => {
    // Simulate rapid user requests
    mockedTaskService.getTasks.mockResolvedValue({
      tasks: [mockTask],
      total: 1,
      has_more: false
    })

    const rapidRequests = [
      'What tasks?',
      'Any tasks?', 
      'Show tasks',
      'My tasks?',
      'Tasks today?'
    ]

    const startingCalls = global.testApiCallCount
    
    // Fire all requests concurrently
    const promises = rapidRequests.map(request => 
      processMessage(request, [mockTask])
    )
    
    const results = await Promise.all(promises)
    
    const totalCalls = global.testApiCallCount - startingCalls
    
    // Should complete all requests efficiently
    expect(totalCalls).toBeLessThanOrEqual(rapidRequests.length * 2)
    
    // All requests should succeed
    results.forEach(result => {
      expect(result.message).toBeTruthy()
    })
  })

  it('should respect test environment API limits', async () => {
    // Verify the test safety mechanism is working
    expect(API_LIMITS.TEST_MAX_API_CALLS).toBe(10)
    
    // Ensure we're not approaching the test limit
    expect(global.testApiCallCount).toBeLessThan(API_LIMITS.TEST_MAX_API_CALLS)
    
    mockedTaskService.getTasks.mockResolvedValue({
      tasks: [],
      total: 0,
      has_more: false
    })

    // Make several calls and verify we stay under limit
    for (let i = 0; i < 3; i++) {
      await processMessage('What tasks?', [])
    }
    
    expect(global.testApiCallCount).toBeLessThan(API_LIMITS.TEST_MAX_API_CALLS)
  })
})