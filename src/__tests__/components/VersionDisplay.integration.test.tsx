/**
 * TDD Test Suite 1: Version Display Integration Tests
 *
 * These tests verify that version display shows clean "v20.0 Beta" format
 * in the actual UI with proper styling and positioning.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import { SessionProvider } from 'next-auth/react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Session } from 'next-auth';

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
    pathname: '/',
  }),
  usePathname: () => '/',
}));

// Mock DailyRequestDisplay to avoid fetch issues
jest.mock('@/components/ui/DailyRequestDisplay', () => ({
  DailyRequestDisplay: () => <div data-testid="daily-request-display">Mock Daily Requests</div>,
}));

// Mock FeedbackModal
jest.mock('@/components/ui/FeedbackModal', () => ({
  FeedbackModal: () => <div data-testid="feedback-modal">Mock Feedback</div>,
}));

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
};

describe('TDD Test Suite 1: Version Display', () => {
  describe('Version Format Display', () => {
    test('should display version with appropriate styling', () => {
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      );

      // Version should be displayed without environment suffix
      const versionText = screen.getByText('v20.0 Beta');
      expect(versionText).toBeInTheDocument();

      // Should have proper badge styling
      expect(versionText).toHaveClass('px-1.5', 'py-0.5', 'sm:px-2', 'text-xs', 'font-medium');
      expect(versionText).toHaveClass('bg-blue-100', 'dark:bg-blue-900/30');
      expect(versionText).toHaveClass('text-blue-700', 'dark:text-blue-300');
      expect(versionText).toHaveClass('rounded-full');
      expect(versionText).toHaveClass('inline-flex');
    });

    test('should position version badge correctly in header', () => {
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      );

      const header = screen.getByRole('banner');
      const versionBadge = screen.getByText('v20.0 Beta');

      // Version badge should be inside header
      expect(header).toContainElement(versionBadge);

      // Should be positioned next to the app title
      const appTitle = screen.getByText('Doux');
      expect(appTitle.parentElement?.parentElement).toContainElement(versionBadge);
    });
  });

  describe('Integration with App Layout', () => {
    test('should render version display as part of complete layout', () => {
      render(
        <SessionProvider session={mockSession}>
          <AppLayout session={mockSession}>
            <div>Test Content</div>
          </AppLayout>
        </SessionProvider>
      );

      // All essential components should be present
      expect(screen.getByText('Doux')).toBeInTheDocument();
      expect(screen.getByText('v20.0 Beta')).toBeInTheDocument();
      // DailyRequestDisplay is not part of AppLayout
      expect(screen.getByTestId('feedback-modal')).toBeInTheDocument();
    });
  });
});
