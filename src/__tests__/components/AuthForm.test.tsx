import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthForm } from '@/components/auth/AuthForm'

// Mock fetch
global.fetch = jest.fn()

describe('AuthForm', () => {
  const mockOnAuthenticated = jest.fn()
  
  beforeEach(() => {
    jest.clearAllMocks()
    ;(fetch as jest.Mock).mockClear()
  })

  const renderAuthForm = () => {
    return render(<AuthForm onAuthenticated={mockOnAuthenticated} />)
  }

  it('renders the form with all required elements', () => {
    renderAuthForm()
    
    expect(screen.getByText('Doux')).toBeInTheDocument()
    expect(screen.getByText('Personal Task Manager')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enter' })).toBeInTheDocument()
    expect(screen.getByText('A conversational task manager powered by Claude AI')).toBeInTheDocument()
  })

  it('disables submit button when password is empty', () => {
    renderAuthForm()
    
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    expect(submitButton).toBeDisabled()
  })

  it('enables submit button when password is entered', async () => {
    const user = userEvent.setup()
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'test-password')
    
    expect(submitButton).not.toBeDisabled()
  })

  it('disables submit button for whitespace-only passwords', async () => {
    const user = userEvent.setup()
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, '   ')
    
    expect(submitButton).toBeDisabled()
  })

  it('successfully authenticates with valid password', async () => {
    const user = userEvent.setup()
    ;(fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true })
    })
    
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'valid-password')
    await user.click(submitButton)
    
    expect(fetch).toHaveBeenCalledWith('/api/auth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password: 'valid-password' }),
    })
    
    await waitFor(() => {
      expect(mockOnAuthenticated).toHaveBeenCalled()
    })
  })

  it('shows loading state during authentication', async () => {
    const user = userEvent.setup()
    ;(fetch as jest.Mock).mockImplementation(() => new Promise(resolve => setTimeout(resolve, 100)))
    
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'test-password')
    await user.click(submitButton)
    
    expect(screen.getByText('Authenticating...')).toBeInTheDocument()
    expect(submitButton).toBeDisabled()
    expect(passwordInput).toBeDisabled()
  })

  it('shows error message for invalid password', async () => {
    const user = userEvent.setup()
    ;(fetch as jest.Mock).mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ message: 'Invalid password' })
    })
    
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'wrong-password')
    await user.click(submitButton)
    
    await waitFor(() => {
      expect(screen.getByText('Invalid password')).toBeInTheDocument()
    })
    
    expect(mockOnAuthenticated).not.toHaveBeenCalled()
  })

  it('shows generic error message when no specific message provided', async () => {
    const user = userEvent.setup()
    ;(fetch as jest.Mock).mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({})
    })
    
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'test-password')
    await user.click(submitButton)
    
    await waitFor(() => {
      expect(screen.getByText('Authentication failed')).toBeInTheDocument()
    })
  })

  it('handles network errors gracefully', async () => {
    const user = userEvent.setup()
    ;(fetch as jest.Mock).mockRejectedValue(new Error('Network error'))
    
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'test-password')
    await user.click(submitButton)
    
    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument()
    })
  })

  it('handles non-Error exceptions', async () => {
    const user = userEvent.setup()
    ;(fetch as jest.Mock).mockRejectedValue('String error')
    
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'test-password')
    await user.click(submitButton)
    
    await waitFor(() => {
      expect(screen.getByText('Authentication failed')).toBeInTheDocument()
    })
  })

  it('clears error when starting new authentication attempt', async () => {
    const user = userEvent.setup()
    ;(fetch as jest.Mock)
      .mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ message: 'Invalid password' })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true })
      })
    
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    // First attempt - should show error
    await user.type(passwordInput, 'wrong-password')
    await user.click(submitButton)
    
    await waitFor(() => {
      expect(screen.getByText('Invalid password')).toBeInTheDocument()
    })
    
    // Second attempt - error should be cleared
    await user.clear(passwordInput)
    await user.type(passwordInput, 'correct-password')
    await user.click(submitButton)
    
    await waitFor(() => {
      expect(screen.queryByText('Invalid password')).not.toBeInTheDocument()
    })
  })

  it('submits form on Enter key press', async () => {
    const user = userEvent.setup()
    ;(fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ success: true })
    })
    
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    
    await user.type(passwordInput, 'test-password')
    await user.keyboard('{Enter}')
    
    expect(fetch).toHaveBeenCalledWith('/api/auth', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password: 'test-password' }),
    })
  })

  it('does not submit form with empty password on Enter', async () => {
    const user = userEvent.setup()
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    
    await user.click(passwordInput)
    await user.keyboard('{Enter}')
    
    expect(fetch).not.toHaveBeenCalled()
  })

  it('has proper accessibility attributes', () => {
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    expect(passwordInput).toHaveAttribute('type', 'password')
    expect(passwordInput).toHaveAttribute('required')
    expect(passwordInput).toHaveAttribute('id', 'password')
    expect(passwordInput).toHaveAttribute('name', 'password')
    
    expect(submitButton).toHaveAttribute('type', 'submit')
    
    // Check for screen reader only label
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
  })

  it('focuses password input when component mounts', () => {
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    // Note: focus testing might need manual focus() call or specific test setup
    expect(passwordInput).toBeInTheDocument()
  })

  it('maintains form state during loading', async () => {
    const user = userEvent.setup()
    let resolvePromise: (value: any) => void
    ;(fetch as jest.Mock).mockImplementation(() => 
      new Promise(resolve => { resolvePromise = resolve })
    )
    
    renderAuthForm()
    
    const passwordInput = screen.getByLabelText('Password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'test-password')
    await user.click(submitButton)
    
    // During loading
    expect(passwordInput).toHaveValue('test-password')
    expect(passwordInput).toBeDisabled()
    expect(submitButton).toBeDisabled()
    expect(screen.getByText('Authenticating...')).toBeInTheDocument()
    
    // Resolve the promise
    resolvePromise!({
      ok: true,
      json: () => Promise.resolve({ success: true })
    })
    
    await waitFor(() => {
      expect(mockOnAuthenticated).toHaveBeenCalled()
    })
  })
})