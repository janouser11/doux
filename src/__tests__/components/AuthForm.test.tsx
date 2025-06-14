import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthForm } from '@/components/auth/AuthForm'

// Mock the router
const mockPush = jest.fn()
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: jest.fn(),
  }),
}))

// Mock fetch
global.fetch = jest.fn()

describe('AuthForm', () => {
  const mockOnAuthenticated = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    ;(global.fetch as jest.Mock).mockReset()
    mockOnAuthenticated.mockClear()
  })

  it('renders the authentication form', () => {
    render(<AuthForm onAuthenticated={mockOnAuthenticated} />)
    
    expect(screen.getByText('Doux')).toBeInTheDocument()
    expect(screen.getByText('Personal Task Manager')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('Enter password')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enter' })).toBeInTheDocument()
  })

  it('does not submit form when password is empty', async () => {
    const user = userEvent.setup()
    render(<AuthForm onAuthenticated={mockOnAuthenticated} />)
    
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    await user.click(submitButton)
    
    expect(global.fetch).not.toHaveBeenCalled()
    expect(mockOnAuthenticated).not.toHaveBeenCalled()
  })

  it('submits the form with valid password', async () => {
    const user = userEvent.setup()
    ;(global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'Authentication successful' }),
    })
    
    render(<AuthForm onAuthenticated={mockOnAuthenticated} />)
    
    const passwordInput = screen.getByPlaceholderText('Enter password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'test-password')
    await user.click(submitButton)
    
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: 'test-password' }),
      })
      expect(mockOnAuthenticated).toHaveBeenCalled()
    })
  })

  it('shows error message on authentication failure', async () => {
    const user = userEvent.setup()
    ;(global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ message: 'Invalid password' }),
    })
    
    render(<AuthForm onAuthenticated={mockOnAuthenticated} />)
    
    const passwordInput = screen.getByPlaceholderText('Enter password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'wrong-password')
    await user.click(submitButton)
    
    await waitFor(() => {
      expect(screen.getByText('Invalid password')).toBeInTheDocument()
      expect(mockOnAuthenticated).not.toHaveBeenCalled()
    })
  })

  it('shows loading state during submission', async () => {
    const user = userEvent.setup()
    ;(global.fetch as jest.Mock).mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 100))
    )
    
    render(<AuthForm onAuthenticated={mockOnAuthenticated} />)
    
    const passwordInput = screen.getByPlaceholderText('Enter password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'test-password')
    await user.click(submitButton)
    
    expect(screen.getByText('Authenticating...')).toBeInTheDocument()
    expect(submitButton).toBeDisabled()
  })

  it('handles network errors gracefully', async () => {
    const user = userEvent.setup()
    ;(global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'))
    
    render(<AuthForm onAuthenticated={mockOnAuthenticated} />)
    
    const passwordInput = screen.getByPlaceholderText('Enter password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'test-password')
    await user.click(submitButton)
    
    await waitFor(() => {
      expect(screen.getByText('Network error')).toBeInTheDocument()
      expect(mockOnAuthenticated).not.toHaveBeenCalled()
    })
  })


  it('prevents multiple simultaneous submissions', async () => {
    const user = userEvent.setup()
    ;(global.fetch as jest.Mock).mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 100))
    )
    
    render(<AuthForm onAuthenticated={mockOnAuthenticated} />)
    
    const passwordInput = screen.getByPlaceholderText('Enter password')
    const submitButton = screen.getByRole('button', { name: 'Enter' })
    
    await user.type(passwordInput, 'test-password')
    await user.click(submitButton)
    await user.click(submitButton)
    await user.click(submitButton)
    
    expect(global.fetch).toHaveBeenCalledTimes(1)
  })


  it('submits form on Enter key press', async () => {
    const user = userEvent.setup()
    ;(global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ message: 'Authentication successful' }),
    })
    
    render(<AuthForm onAuthenticated={mockOnAuthenticated} />)
    
    const passwordInput = screen.getByPlaceholderText('Enter password')
    
    await user.type(passwordInput, 'test-password{enter}')
    
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalled()
    })
  })
})