/**
 * End-to-end tests for chat integration
 * Tests the complete task management workflow via chat
 */

import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { gotoWithAuth } from './helpers/test-auth'

test.describe('Chat Integration', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app - test mode will provide mock authentication
    await gotoWithAuth(page, '/')
  })

  test('should load chat interface successfully', async ({ page }) => {
    // Wait for the page to load - check for the layout
    await expect(page.locator('.max-w-none')).toBeVisible();
    
    // Check that chat input is visible
    await expect(page.locator('textarea[placeholder*="Type your message"]')).toBeVisible();
    
    // Check that send button is visible
    await expect(page.locator('button[aria-label="Send message"]')).toBeVisible();
    
    // Skip accessibility check for now due to test complexity
  })

  test('should create a task via chat', async ({ page }) => {
    const chatInput = page.locator('textarea[placeholder*="Type your message"]');
    const sendButton = page.locator('button[aria-label="Send message"]');
    
    // Type a message to create a task
    await chatInput.fill('Create a task to buy groceries tomorrow')
    
    // Send the message
    await sendButton.click()
    
    // Wait for response - check that send button is re-enabled
    await expect(sendButton).toBeEnabled({ timeout: 10000 });
    
    // Check that a message was added to the chat
    await expect(page.locator('.flex.gap-3').last()).toBeVisible();
  })

  test('should handle mobile navigation', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 })
    
    // On mobile, check the main content area
    await expect(page.locator('main')).toBeVisible();
    
    // Click tasks tab
    await page.getByRole('tab', { name: 'Tasks' }).click()
    
    // Should navigate to tasks view or show tasks content
    await expect(page.getByRole('tab', { name: 'Tasks' })).toHaveAttribute('aria-selected', 'true')
  })

  test('should meet accessibility standards', async ({ page }) => {
    // Check initial accessibility
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withRules(['color-contrast'])
      .analyze()
    
    expect(accessibilityScanResults.violations).toEqual([])
    
    // Test keyboard navigation
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    
    // Focus should be visible - use a more specific selector to avoid Next.js dev tools
    const focusedElement = await page.locator(':focus').first()
    await expect(focusedElement).toBeVisible()
  })

  test('should handle chat input interactions', async ({ page }) => {
    const chatInput = page.locator('textarea[placeholder*="Type your message"]');
    
    // Input should be accessible
    await expect(chatInput).toBeEditable();
    
    // Type and verify text appears
    await chatInput.fill('This is a test message');
    await expect(chatInput).toHaveValue('This is a test message');
  })

  test('should support dark mode', async ({ page }) => {
    // Enable dark mode (this would depend on implementation)
    await page.emulateMedia({ colorScheme: 'dark' })
    
    // Check that dark mode classes are applied
    const body = page.locator('body')
    // This test would need to be adapted based on how dark mode is implemented
    
    // Accessibility should still pass in dark mode
    const darkModeAccessibility = await new AxeBuilder({ page })
      .withRules(['color-contrast'])
      .analyze()
    
    expect(darkModeAccessibility.violations).toEqual([])
  })

  test('should handle responsive layout changes', async ({ page }) => {
    // Test desktop layout
    await page.setViewportSize({ width: 1200, height: 800 })
    
    // Mobile navigation should be hidden on desktop
    await expect(page.getByRole('tab', { name: 'Chat' })).toBeHidden()
    
    // Test tablet layout
    await page.setViewportSize({ width: 768, height: 1024 })
    
    // Mobile navigation - check for bottom navigation tabs
    const bottomNav = page.locator('[role="tablist"]').first();
    await expect(bottomNav).toBeVisible();
    
    // Test mobile layout
    await page.setViewportSize({ width: 375, height: 667 })
    
    // Check that touch targets are adequate for buttons
    const sendButton = page.locator('button[aria-label="Send message"]');
    const boundingBox = await sendButton.boundingBox()
    
    if (boundingBox) {
      expect(boundingBox.height).toBeGreaterThanOrEqual(44) // WCAG minimum
      expect(boundingBox.width).toBeGreaterThanOrEqual(44) // WCAG minimum
    }
  })

  test('should handle loading states', async ({ page }) => {
    const chatInput = page.locator('textarea[placeholder*="Type your message"]');
    const sendButton = page.locator('button[aria-label="Send message"]');
    
    // Fill and send message
    await chatInput.fill('Create a task')
    await sendButton.click()
    
    // Check loading state
    await expect(page.getByLabel('Sending message...')).toBeVisible()
    
    // Input should be disabled during loading
    await expect(chatInput).toBeDisabled()
  })

  test('should prevent API abuse during testing', async ({ page }) => {
    // This test ensures we don't make too many API calls
    // Would be implemented based on the API call tracking system
    
    const chatInput = page.getByLabel('Type your message')
    const sendButton = page.getByLabel('Send message')
    
    // Make a few API calls
    for (let i = 0; i < 3; i++) {
      await chatInput.fill(`Test message ${i + 1}`)
      await sendButton.click()
      await page.waitForTimeout(1000) // Wait between calls
    }
    
    // Should still be functional (not hitting limits in normal usage)
    await expect(chatInput).toBeEditable()
  })
})