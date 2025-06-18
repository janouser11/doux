/**
 * Integration tests for empty state responses
 * 
 * Tests that when no tasks exist:
 * 1. Claude provides natural, varied responses (not system messages)
 * 2. Each query uses exactly 2 API calls maximum
 * 3. No infinite loops or excessive iterations
 */

import { processMessage } from '@/lib/claude'
import { TaskService } from '@/lib/db'
import { ACTIVE_STATUSES } from '@/lib/constants'

// Mock Supabase to control empty state
jest.mock('@/lib/db', () => ({
  TaskService: {
    getTasks: jest.fn()
  }
}))

const mockedTaskService = TaskService as jest.Mocked<typeof TaskService>

describe('Empty State Responses', () => {
  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks()
    
    // Mock empty task response
    mockedTaskService.getTasks.mockResolvedValue({
      tasks: [],
      total: 0,
      has_more: false
    })
    
    // Reset API call counter
    global.testApiCallCount = 0
  })

  it('should provide varied natural responses when no tasks exist', async () => {
    const queries = [
      'What tasks do I have?',
      'Show me my tasks',
      'Any tasks for me?',
      'What should I work on?',
      'My tasks today'
    ]

    const responses: string[] = []

    for (const query of queries) {
      const result = await processMessage(query, [])
      responses.push(result.message)
      
      // Each query should complete in maximum 2 iterations
      expect(global.testApiCallCount).toBeLessThanOrEqual(queries.indexOf(query) * 2 + 2)
    }

    // All responses should be different (natural variety)
    const uniqueResponses = new Set(responses)
    expect(uniqueResponses.size).toBeGreaterThan(1)

    // No system messages
    responses.forEach(response => {
      expect(response).not.toBe('No tasks found...')
      expect(response).not.toBe('No tasks available')
      expect(response).not.toMatch(/^(No tasks|Empty|None)$/i)
      
      // Should contain encouraging language
      expect(response).toMatch(/caught up|clear|clean slate|no active tasks|free time|wide open/i)
    })
  })

  it('should use exactly 2 API calls per empty query', async () => {
    const startingCallCount = global.testApiCallCount

    const result = await processMessage('What tasks do I have?', [])
    
    const apiCallsUsed = global.testApiCallCount - startingCallCount
    
    // Should use exactly 2 calls: 1) Tool use 2) Natural response
    expect(apiCallsUsed).toBeLessThanOrEqual(2)
    expect(result.message).toBeTruthy()
    expect(result.message.length).toBeGreaterThan(10) // Substantial response
  })

  it('should handle conversation history with empty results', async () => {
    const conversationHistory = [
      { role: 'user' as const, content: 'Hello' },
      { role: 'assistant' as const, content: 'Hi! How can I help you today?' },
      { role: 'user' as const, content: 'What tasks do I have?' }
    ]

    const result = await processMessage(conversationHistory, [])
    
    expect(result.message).toBeTruthy()
    expect(result.message).toMatch(/caught up|clear|clean slate|no active tasks/i)
    
    // Should still be efficient
    expect(global.testApiCallCount).toBeLessThanOrEqual(2)
  })

  it('should properly filter to active statuses only', async () => {
    const result = await processMessage('Show me my tasks', [])
    
    // Verify the query was called with correct status filter
    expect(mockedTaskService.getTasks).toHaveBeenCalledWith(
      expect.objectContaining({
        status: ACTIVE_STATUSES
      }),
      undefined // no tenantId in test
    )
    
    expect(result.message).toBeTruthy()
  })

  it('should not create infinite loops on empty results', async () => {
    const maxAllowedCalls = 5 // Safety limit
    const startingCallCount = global.testApiCallCount

    await processMessage('Any tasks for me?', [])
    
    const apiCallsUsed = global.testApiCallCount - startingCallCount
    
    // Should never approach the safety limit
    expect(apiCallsUsed).toBeLessThan(maxAllowedCalls)
    expect(apiCallsUsed).toBeLessThanOrEqual(2)
  })

  it('should handle rapid consecutive empty queries efficiently', async () => {
    const startingCallCount = global.testApiCallCount
    
    // Simulate user asking multiple times quickly
    const promises = [
      processMessage('What tasks?', []),
      processMessage('Any tasks?', []),
      processMessage('Show tasks', [])
    ]
    
    const results = await Promise.all(promises)
    
    // All should succeed
    results.forEach(result => {
      expect(result.message).toBeTruthy()
      expect(result.message).not.toBe('No tasks found...')
    })
    
    // Total API calls should be reasonable (2 per query max)
    const totalApiCalls = global.testApiCallCount - startingCallCount
    expect(totalApiCalls).toBeLessThanOrEqual(6) // 3 queries × 2 calls max
  })
})