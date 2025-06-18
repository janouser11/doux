/**
 * E2E Smoke Tests for Staging Environment
 * 
 * Tests critical user journeys against the real staging deployment:
 * - Empty → Create → Complete → Empty cycle
 * - Performance monitoring (response times)
 * - Natural language variety
 */

import { test, expect } from '@playwright/test'

// Staging environment configuration
const STAGING_URL = process.env.STAGING_URL || 'https://doux-qcinum66a-janouser11s-projects.vercel.app'
const STAGING_PASSWORD = process.env.STAGING_PASSWORD || process.env.SITE_PASSWORD

test.describe.skip('Staging Environment - Critical Path', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to staging environment
    await page.goto(STAGING_URL)
    
    // Authenticate if required
    if (STAGING_PASSWORD) {
      await page.fill('input[type="password"]', STAGING_PASSWORD)
      await page.click('button[type="submit"]')
      await page.waitForSelector('[data-testid="chat-input"]')
    }
  })

  test('Critical Path: Empty → Create → Complete → Empty', async ({ page }) => {
    const chatInput = page.locator('[data-testid="chat-input"]')
    const chatMessages = page.locator('[data-testid="chat-message"]')
    
    // Step 1: Start with empty state query
    const startTime = Date.now()
    await chatInput.fill('What tasks do I have?')
    await chatInput.press('Enter')
    
    // Wait for response and measure time
    await page.waitForSelector('[data-testid="chat-message"]:last-child')
    const emptyQueryTime = Date.now() - startTime
    
    // Verify empty state response is natural
    const emptyResponse = await chatMessages.last().textContent()
    expect(emptyResponse).toMatch(/caught up|clear|clean slate|no tasks|free time/i)
    expect(emptyResponse).not.toBe('No tasks found...')
    expect(emptyQueryTime).toBeLessThan(5000) // Should respond within 5 seconds
    
    // Step 2: Create a task
    const createStartTime = Date.now()
    await chatInput.fill('Create a task to test the staging environment')
    await chatInput.press('Enter')
    
    await page.waitForSelector('[data-testid="chat-message"]:last-child')
    const createTime = Date.now() - createStartTime
    
    const createResponse = await chatMessages.last().textContent()
    expect(createResponse).toMatch(/created|added|task/i)
    expect(createTime).toBeLessThan(5000)
    
    // Step 3: Query tasks (should show the created task)
    const queryStartTime = Date.now()
    await chatInput.fill('Show me my tasks')
    await chatInput.press('Enter')
    
    await page.waitForSelector('[data-testid="chat-message"]:last-child')
    const queryTime = Date.now() - queryStartTime
    
    const queryResponse = await chatMessages.last().textContent()
    expect(queryResponse).toContain('test the staging environment')
    expect(queryTime).toBeLessThan(5000)
    
    // Step 4: Complete the task
    const completeStartTime = Date.now()
    await chatInput.fill('Mark the first task as completed')
    await chatInput.press('Enter')
    
    await page.waitForSelector('[data-testid="chat-message"]:last-child')
    const completeTime = Date.now() - completeStartTime
    
    const completeResponse = await chatMessages.last().textContent()
    expect(completeResponse).toMatch(/completed|done|finished/i)
    expect(completeTime).toBeLessThan(5000)
    
    // Step 5: Final query (should be empty again)
    const finalStartTime = Date.now()
    await chatInput.fill('Any tasks left?')
    await chatInput.press('Enter')
    
    await page.waitForSelector('[data-testid="chat-message"]:last-child')
    const finalTime = Date.now() - finalStartTime
    
    const finalResponse = await chatMessages.last().textContent()
    expect(finalResponse).toMatch(/caught up|clear|clean slate|no tasks/i)
    expect(finalTime).toBeLessThan(5000)
    
    // Overall performance check
    const totalTime = createTime + queryTime + completeTime + finalTime
    expect(totalTime).toBeLessThan(15000) // Total journey under 15 seconds
  })

  test('Natural Language Variety Test', async ({ page }) => {
    const chatInput = page.locator('[data-testid="chat-input"]')
    const chatMessages = page.locator('[data-testid="chat-message"]')
    
    const queries = [
      'What tasks do I have?',
      'Show me my tasks',
      'Any tasks for me?',
      'What should I work on?',
      'Tasks today?'
    ]
    
    const responses: string[] = []
    
    for (const query of queries) {
      await chatInput.fill(query)
      await chatInput.press('Enter')
      
      await page.waitForSelector('[data-testid="chat-message"]:last-child')
      
      const response = await chatMessages.last().textContent()
      responses.push(response || '')
      
      // Wait a bit between queries to avoid rate limiting
      await page.waitForTimeout(1000)
    }
    
    // Verify response variety (at least 2 different responses)
    const uniqueResponses = new Set(responses)
    expect(uniqueResponses.size).toBeGreaterThan(1)
    
    // All should be natural language
    responses.forEach(response => {
      expect(response).not.toBe('No tasks found...')
      expect(response).not.toMatch(/^(No tasks|Empty|None)$/i)
    })
  })

  test('Performance Baseline Measurement', async ({ page }) => {
    const chatInput = page.locator('[data-testid="chat-input"]')
    
    const operations = [
      { type: 'query', input: 'What tasks do I have?' },
      { type: 'create', input: 'Add buy groceries to my list' },
      { type: 'query', input: 'Show my tasks' },
      { type: 'complete', input: 'Mark it done' },
      { type: 'query', input: 'Any tasks left?' }
    ]
    
    const performanceMetrics: Record<string, number[]> = {
      query: [],
      create: [],
      complete: []
    }
    
    for (const operation of operations) {
      const startTime = Date.now()
      
      await chatInput.fill(operation.input)
      await chatInput.press('Enter')
      
      await page.waitForSelector('[data-testid="chat-message"]:last-child')
      
      const responseTime = Date.now() - startTime
      performanceMetrics[operation.type].push(responseTime)
      
      await page.waitForTimeout(500) // Brief pause between operations
    }
    
    // Calculate averages
    const avgQueryTime = performanceMetrics.query.reduce((a, b) => a + b, 0) / performanceMetrics.query.length
    const avgCreateTime = performanceMetrics.create.reduce((a, b) => a + b, 0) / performanceMetrics.create.length
    const avgCompleteTime = performanceMetrics.complete.reduce((a, b) => a + b, 0) / performanceMetrics.complete.length
    
    // Performance expectations (staging might be slower than production)
    expect(avgQueryTime).toBeLessThan(8000) // 8 seconds max for queries
    expect(avgCreateTime).toBeLessThan(10000) // 10 seconds max for creates
    expect(avgCompleteTime).toBeLessThan(8000) // 8 seconds max for completes
    
    console.log('Performance Metrics:')
    console.log(`Average Query Time: ${avgQueryTime}ms`)
    console.log(`Average Create Time: ${avgCreateTime}ms`)
    console.log(`Average Complete Time: ${avgCompleteTime}ms`)
  })

  test('Error Handling and Recovery', async ({ page }) => {
    const chatInput = page.locator('[data-testid="chat-input"]')
    const chatMessages = page.locator('[data-testid="chat-message"]')
    
    // Test various edge cases
    const edgeCases = [
      '', // Empty input
      '   ', // Whitespace only
      'Complete task 999', // Non-existent task
      'What about those things?', // Vague query
      'Show me tasks from last year' // Complex time query
    ]
    
    for (const input of edgeCases) {
      if (input.trim()) { // Skip empty inputs for now
        await chatInput.fill(input)
        await chatInput.press('Enter')
        
        await page.waitForSelector('[data-testid="chat-message"]:last-child', { timeout: 10000 })
        
        const response = await chatMessages.last().textContent()
        
        // Should not crash or return error messages
        expect(response).toBeTruthy()
        expect(response).not.toMatch(/error|crash|failed|internal server error/i)
        
        await page.waitForTimeout(1000)
      }
    }
  })

  test('Mobile Responsiveness Check', async ({ page }) => {
    // Test mobile viewport
    await page.setViewportSize({ width: 375, height: 667 })
    
    const chatInput = page.locator('[data-testid="chat-input"]')
    const chatMessages = page.locator('[data-testid="chat-message"]')
    
    // Verify mobile layout
    expect(await chatInput.isVisible()).toBe(true)
    
    // Test basic functionality on mobile
    await chatInput.fill('What tasks do I have?')
    await chatInput.press('Enter')
    
    await page.waitForSelector('[data-testid="chat-message"]:last-child')
    
    const response = await chatMessages.last().textContent()
    expect(response).toBeTruthy()
    
    // Reset to desktop
    await page.setViewportSize({ width: 1280, height: 720 })
  })
})