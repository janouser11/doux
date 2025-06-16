import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FeedbackModal } from '@/components/ui/FeedbackModal'

// Mock fetch
global.fetch = jest.fn()

describe('FeedbackModal', () => {
  const mockOnClose = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    ;(global.fetch as jest.Mock).mockClear()
  })

  it('should not render when closed', () => {
    render(<FeedbackModal isOpen={false} onClose={mockOnClose} />)
    
    expect(screen.queryByText('Send Feedback')).not.toBeInTheDocument()
  })

  it('should render when open', () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    expect(screen.getByRole('heading', { name: 'Send Feedback' })).toBeInTheDocument()
    expect(screen.getByText('Feedback Type')).toBeInTheDocument()
    expect(screen.getByText('Message')).toBeInTheDocument()
  })

  it('should display all feedback type options', () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    expect(screen.getByText('General Feedback')).toBeInTheDocument()
    expect(screen.getByText('Bug Report')).toBeInTheDocument()
    expect(screen.getByText('Feature Request')).toBeInTheDocument()
    expect(screen.getByText('Improvement')).toBeInTheDocument()
  })

  it('should select feedback type when clicked', async () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const bugButton = screen.getByText('Bug Report')
    await userEvent.click(bugButton)
    
    // Check if the button has the selected styles
    expect(bugButton.closest('button')).toHaveClass('border-blue-500')
  })

  it('should update message textarea', async () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'This is test feedback')
    
    expect(textarea).toHaveValue('This is test feedback')
  })

  it('should disable submit button when message is empty', () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    expect(submitButton).toBeDisabled()
  })

  it('should enable submit button when message has content', async () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'Test feedback')
    
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    expect(submitButton).toBeEnabled()
  })

  it('should submit feedback successfully', async () => {
    ;(global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, feedback: { id: 'test-id' } })
    })

    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    // Select type
    const featureButton = screen.getByText('Feature Request')
    await userEvent.click(featureButton)
    
    // Enter message
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'Test feature request')
    
    // Submit form
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    await userEvent.click(submitButton)
    
    // Check API was called correctly
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'feature',
          message: 'Test feature request',
          metadata: expect.objectContaining({
            userAgent: expect.any(String),
            timestamp: expect.any(String),
            url: expect.any(String)
          })
        })
      })
    })
    
    // Check success message
    await waitFor(() => {
      expect(screen.getByText('Thank you!')).toBeInTheDocument()
      expect(screen.getByText('Your feedback has been submitted successfully.')).toBeInTheDocument()
    })
    
    // Check modal closes after delay
    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalled()
    }, { timeout: 3000 })
  })

  it('should handle submission errors', async () => {
    ;(global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 500
    })

    const consoleSpy = jest.spyOn(console, 'error').mockImplementation()

    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'Test feedback')
    
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    await userEvent.click(submitButton)
    
    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Failed to submit feedback')
    })
    
    consoleSpy.mockRestore()
  })

  it('should handle network errors', async () => {
    ;(global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'))

    const consoleSpy = jest.spyOn(console, 'error').mockImplementation()

    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'Test feedback')
    
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    await userEvent.click(submitButton)
    
    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Error submitting feedback:', expect.any(Error))
    })
    
    consoleSpy.mockRestore()
  })

  it('should close modal when cancel is clicked', async () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const cancelButton = screen.getByRole('button', { name: /cancel/i })
    await userEvent.click(cancelButton)
    
    expect(mockOnClose).toHaveBeenCalled()
  })

  it('should close modal when X is clicked', async () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const closeButton = screen.getByRole('button', { 'aria-label': 'Close' })
    fireEvent.click(closeButton)
    
    expect(mockOnClose).toHaveBeenCalled()
  })

  it('should not close modal while submitting', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({ ok: true, json: async () => ({}) }), 100))
    )

    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'Test feedback')
    
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    await userEvent.click(submitButton)
    
    // Try to close while submitting
    const cancelButton = screen.getByRole('button', { name: /cancel/i })
    expect(cancelButton).toBeDisabled()
    
    const closeButton = screen.getByRole('button', { 'aria-label': 'Close' })
    expect(closeButton).toBeDisabled()
  })

  it('should show loading state while submitting', async () => {
    ;(global.fetch as jest.Mock).mockImplementation(() => 
      new Promise(resolve => setTimeout(() => resolve({ ok: true, json: async () => ({}) }), 100))
    )

    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    await userEvent.type(textarea, 'Test feedback')
    
    const submitButton = screen.getByRole('button', { name: /send feedback/i })
    await userEvent.click(submitButton)
    
    expect(screen.getByText('Sending...')).toBeInTheDocument()
  })

  it('should have accessible text contrast', () => {
    render(<FeedbackModal isOpen={true} onClose={mockOnClose} />)
    
    const textarea = screen.getByPlaceholderText(/share your thoughts/i)
    expect(textarea).toHaveClass('text-gray-900')
    expect(textarea).toHaveClass('placeholder-gray-500')
  })
})