/**
 * Integration test for feedback functionality
 * Tests the complete flow from UI to API
 */

import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { rest } from 'msw'
import { setupServer } from 'msw/node'
import { FeedbackModal } from '@/components/ui/FeedbackModal'

// Setup MSW server for this test file
const server = setupServer(
  rest.post('/api/feedback', async (req, res, ctx) => {
    const body = await req.json()
    
    // Validate request
    if (!body.message || body.message.trim() === '') {
      return res(
        ctx.status(400),
        ctx.json({ error: 'Message is required' })
      )
    }
    
    if (body.type && !['bug', 'feature', 'general', 'improvement'].includes(body.type)) {
      return res(
        ctx.status(400),
        ctx.json({ error: 'Invalid feedback type' })
      )
    }
    
    // Success response
    return res(
      ctx.status(200),
      ctx.json({
        success: true,
        feedback: {
          id: 'test-feedback-id',
          type: body.type || 'general',
          message: body.message,
          metadata: body.metadata || {},
          created_at: new Date().toISOString()
        }
      })
    )
  })
)

beforeAll(() => server.listen())
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

describe('Feedback Integration', () => {
  it('should complete full feedback submission flow', async () => {
    const mockOnClose = jest.fn()
    
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    // Verify modal is open
    expect(screen.getByRole('heading', { name: 'Send Feedback' })).toBeInTheDocument()
    
    // Select feedback type
    const bugReportButton = screen.getByText('Bug Report')
    await userEvent.click(bugReportButton)
    
    // Enter feedback message
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'Found a bug when creating tasks')
    
    // Submit feedback
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    await userEvent.click(submitButton)
    
    // Verify loading state
    expect(screen.getByText('Sending...')).toBeInTheDocument()
    
    // Wait for success state
    await waitFor(() => {
      expect(screen.getByText('Thank you!')).toBeInTheDocument()
      expect(screen.getByText('Your feedback has been submitted successfully.')).toBeInTheDocument()
    })
    
    // Wait for modal to close
    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalled()
    }, { timeout: 3000 })
  })

  it('should handle API errors gracefully', async () => {
    server.use(
      rest.post('/api/feedback', (req, res, ctx) => {
        return res(
          ctx.status(500),
          ctx.json({ error: 'Internal server error' })
        )
      })
    )
    
    const mockOnClose = jest.fn()
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
    
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    // Enter feedback
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'Test feedback')
    
    // Submit
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    await userEvent.click(submitButton)
    
    // Verify error was logged
    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Failed to submit feedback')
    })
    
    // Modal should stay open on error
    expect(mockOnClose).not.toHaveBeenCalled()
    
    consoleSpy.mockRestore()
  })

  it('should validate empty message', async () => {
    const mockOnClose = jest.fn()
    
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    // Try to submit without entering message
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    expect(submitButton).toBeDisabled()
    
    // Enter and clear message
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'Test')
    expect(submitButton).toBeEnabled()
    
    await userEvent.clear(textarea)
    expect(submitButton).toBeDisabled()
  })

  it('should include metadata in submission', async () => {
    let capturedRequest: any = null
    
    server.use(
      rest.post('/api/feedback', async (req, res, ctx) => {
        capturedRequest = await req.json()
        return res(ctx.json({ success: true, feedback: { id: 'test' } }))
      })
    )
    
    render(<FeedbackModal isOpen={true} onClose={jest.fn()} />)
    
    // Submit feedback
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'Test feedback')
    
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    await userEvent.click(submitButton)
    
    // Verify metadata was included
    await waitFor(() => {
      expect(capturedRequest).toBeTruthy()
      expect(capturedRequest.metadata).toHaveProperty('userAgent')
      expect(capturedRequest.metadata).toHaveProperty('timestamp')
      expect(capturedRequest.metadata).toHaveProperty('url')
    })
  })
})