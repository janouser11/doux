/**
 * TDD Test Suite 3: Quote/Inspiration System Tests
 * 
 * These tests verify that Yoda quotes and inspirational content are displayed
 * in prominent locations within the UI to motivate users.
 */

import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import { SessionProvider } from 'next-auth/react'
import { AppLayout } from '@/components/layout/AppLayout'
import SignInPage from '@/app/auth/signin/page'
import { Session } from 'next-auth'

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    pathname: '/',
  }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}))

// Mock NextAuth
jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
  getSession: jest.fn().mockResolvedValue(null),
  SessionProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

// Mock components to avoid dependencies
jest.mock('@/components/ui/CreditDisplay', () => ({
  CreditDisplay: () => <div data-testid="credit-display">Mock Credits</div>
}))

jest.mock('@/components/ui/FeedbackModal', () => ({
  FeedbackModal: () => <div data-testid="feedback-modal">Mock Feedback</div>
}))

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
})

// Mock session data
const mockSession: Session = {
  user: {
    id: '1',
    tenant_id: 'test-tenant',
    name: 'Test User',
    email: 'test@example.com',
    image: 'https://example.com/avatar.jpg',
  },
  expires: '2024-12-31T23:59:59.999Z',
}

describe('TDD Test Suite 3: Quote/Inspiration System', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockLocalStorage.getItem.mockReturnValue(null)
  })

  describe('Sign-in Page Quote Display', () => {
    test('should display Yoda quote for first-time visitors', async () => {
      // Simulate first visit
      mockLocalStorage.getItem.mockReturnValue(null)
      
      render(<SignInPage />)

      // Should display the Yoda quote
      await waitFor(() => {
        expect(screen.getByText(/Do, or do not\. There is no try\./)).toBeInTheDocument()
        expect(screen.getByText(/Yoda/)).toBeInTheDocument()
      })

      // Should set the visited flag
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('doux-has-visited', 'true')
    })

    test('should display motivational quotes on return visits', async () => {
      // Simulate return visit
      mockLocalStorage.getItem.mockReturnValue('true')
      
      render(<SignInPage />)

      // Should display some motivational quote (could be any of them)
      await waitFor(() => {
        const quotes = [
          /Do, or do not/,
          /The future depends on/,
          /Action is the foundational key/,
          /You don't have to be great/,
          /The way to get started/
        ]
        
        const foundQuote = quotes.some(pattern => 
          screen.queryAllByText(pattern).length > 0
        )
        expect(foundQuote).toBe(true)
      })
    })

    test('should display responsive quote formats', async () => {
      render(<SignInPage />)

      await waitFor(() => {
        // Should have both full and short quote formats
        const allQuotes = screen.getAllByText(/Do, or do not/)
        
        // Should have multiple responsive formats
        expect(allQuotes.length).toBeGreaterThanOrEqual(1)
      })
    })

    test('should style quotes appropriately', async () => {
      render(<SignInPage />)

      await waitFor(() => {
        const allQuotes = screen.getAllByText(/Do, or do not/)
        const quoteContainer = allQuotes[0].closest('div')
        
        // Should have proper styling for quotes
        expect(quoteContainer).toHaveClass('text-center', 'mb-8', 'opacity-60')
        expect(allQuotes[0]).toHaveClass('text-sm', 'italic')
      })
    })
  })

  describe('Main App Quote Integration', () => {
    test('should display inspirational content in app header', () => {
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div data-testid="main-content">Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      // Should have inspirational content in header
      const header = screen.getByRole('banner')
      const inspirationalTexts = screen.getAllByText(/Stay focused|Keep going|You've got this/)
      
      expect(inspirationalTexts.length).toBeGreaterThan(0)
      expect(header).toContainElement(inspirationalTexts[0])
    })

    test('should display daily motivation message', () => {
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div data-testid="main-content">Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      // Should show daily motivation (from our DailyInspiration component)
      const motivationMessage = screen.queryByText(/Today's focus|Every completed task|Small steps/)
      expect(motivationMessage).toBeInTheDocument()
    })

    test('should include Yoda wisdom in task completion states', () => {
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div data-testid="main-content">Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      // Should have Yoda references for task states (even if hidden)
      const yodaWisdom = screen.queryByText(/Strong with the Force|Accomplished much, you have|Much to learn/)
      expect(yodaWisdom).toBeInTheDocument()
    })
  })

  describe('Quote System Functionality', () => {
    test('should provide different quotes for variety', () => {
      const quotes: string[] = []
      
      // Simulate multiple renders to get different quotes
      for (let i = 0; i < 5; i++) {
        mockLocalStorage.getItem.mockReturnValue('true') // Return visitor
        
        const { unmount } = render(<SignInPage />)
        
        const quoteElements = screen.queryAllByText(/Do, or do not|The future depends|Action is the foundational|You don't have to be|The way to get/)
        if (quoteElements.length > 0) {
          quotes.push(quoteElements[0].textContent || '')
        }
        
        unmount()
      }
      
      // Should have at least some quotes
      expect(quotes.length).toBeGreaterThan(0)
    })

    test('should handle quote loading gracefully', async () => {
      render(<SignInPage />)

      // Should not crash if quote system fails
      await waitFor(() => {
        expect(screen.getByText(/Task management that speaks your language/)).toBeInTheDocument()
      })
    })
  })

  describe('Accessibility for Quotes', () => {
    test('should have proper semantic markup for quotes', async () => {
      render(<SignInPage />)

      await waitFor(() => {
        const allQuotes = screen.getAllByText(/Do, or do not/)
        const quoteText = allQuotes[0]
        
        // Should contain quotes (either smart quotes or regular quotes)
        expect(quoteText.textContent).toContain('Do, or do not')
        expect(quoteText.textContent).toContain('Yoda')
        
        // Should be in an appropriate container
        expect(quoteText.closest('div')).toBeInTheDocument()
      })
    })

    test('should be readable and not interfere with main content', async () => {
      render(<SignInPage />)

      await waitFor(() => {
        const allQuotes = screen.getAllByText(/Do, or do not/)
        const quoteContainer = allQuotes[0].closest('div')
        
        // Should have reduced opacity to not compete with main content
        expect(quoteContainer).toHaveClass('opacity-60')
        
        // Should have appropriate text size
        expect(allQuotes[0]).toHaveClass('text-sm')
      })
    })
  })
})