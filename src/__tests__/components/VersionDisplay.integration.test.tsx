/**
 * TDD Test Suite 1: Version Display Integration Tests
 * 
 * These tests verify that version display shows clean "v1.0 Beta" format
 * instead of technical "1.1.0-beta.1" format in the actual UI.
 */

import React from 'react'
import { render, screen } from '@testing-library/react'
import { SessionProvider } from 'next-auth/react'
import { AppLayout } from '@/components/layout/AppLayout'
import { Session } from 'next-auth'

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    pathname: '/',
  }),
  usePathname: () => '/',
}))

// Mock DailyRequestDisplay to avoid fetch issues
jest.mock('@/components/ui/DailyRequestDisplay', () => ({
  DailyRequestDisplay: () => <div data-testid="daily-request-display">Mock Daily Requests</div>
}))

// Mock FeedbackModal
jest.mock('@/components/ui/FeedbackModal', () => ({
  FeedbackModal: () => <div data-testid="feedback-modal">Mock Feedback</div>
}))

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

describe('TDD Test Suite 1: Version Display', () => {
  beforeEach(() => {
    // Mock environment variables for testing
    process.env.NEXT_PUBLIC_APP_VERSION = '4.0.0-beta.1'
    process.env.NODE_ENV = 'production'
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('Version Format Display', () => {
    test('should display version in user-friendly format "v1.0 Beta" instead of technical format', () => {
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      // Should show user-friendly format
      expect(screen.getByText('v4.0 Beta')).toBeInTheDocument()
      
      // Should NOT show technical format
      expect(screen.queryByText('4.0.0-beta.1')).not.toBeInTheDocument()
    })

    test('should display clean version format for production releases', () => {
      process.env.NEXT_PUBLIC_APP_VERSION = '1.0.0'
      
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      // Should show clean production format
      expect(screen.getByText('v1.0')).toBeInTheDocument()
      
      // Should NOT show technical format
      expect(screen.queryByText('1.0.0')).not.toBeInTheDocument()
    })

    test('should display development version format in dev environment', () => {
      process.env.NEXT_PUBLIC_APP_VERSION = '1.2.0'
      process.env.NODE_ENV = 'development'
      
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      // Should show dev format
      expect(screen.getByText('v1.2 Dev')).toBeInTheDocument()
      
      // DEV badge was removed - only version text shows designation
      // expect(screen.getByText('DEV')).toBeInTheDocument()
    })

    test('should display RC version format correctly', () => {
      process.env.NEXT_PUBLIC_APP_VERSION = '2.0.0-rc.1'
      
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      // Should show RC format
      expect(screen.getByText('v2.0 RC')).toBeInTheDocument()
      
      // Should NOT show technical format
      expect(screen.queryByText('2.0.0-rc.1')).not.toBeInTheDocument()
    })
  })

  describe('Version Badge Styling', () => {
    test('should render version badge with proper styling classes', () => {
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      const versionBadge = screen.getByText('v4.0 Beta')
      
      // Should have proper badge styling
      expect(versionBadge).toHaveClass('px-1.5', 'py-0.5', 'sm:px-2', 'text-xs', 'font-medium')
      expect(versionBadge).toHaveClass('bg-blue-100', 'dark:bg-blue-900/30')
      expect(versionBadge).toHaveClass('text-blue-700', 'dark:text-blue-300')
      expect(versionBadge).toHaveClass('rounded-full')
      expect(versionBadge).toHaveClass('inline-flex')
    })

    test('should position version badge correctly in header', () => {
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      const header = screen.getByRole('banner')
      const versionBadge = screen.getByText('v4.0 Beta')
      
      // Version badge should be inside header
      expect(header).toContainElement(versionBadge)
      
      // Should be positioned next to the app title
      const appTitle = screen.getByText('Doux')
      expect(appTitle.parentElement?.parentElement).toContainElement(versionBadge)
    })
  })

  describe('Fallback Behavior', () => {
    test('should show fallback version when env var is missing', () => {
      delete process.env.NEXT_PUBLIC_APP_VERSION
      
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      // Should show fallback version
      expect(screen.getByText('v1.0')).toBeInTheDocument()
    })

    test('should handle invalid version format gracefully', () => {
      process.env.NEXT_PUBLIC_APP_VERSION = 'invalid-version'
      
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      )

      // Should show fallback version for invalid input
      expect(screen.getByText('v1.0')).toBeInTheDocument()
    })
  })
})