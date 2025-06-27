import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { Session } from 'next-auth';
import { AppLayout } from '@/components/layout/AppLayout';

// Mock components that aren't needed for this test
jest.mock('@/components/ui/DailyRequestDisplay', () => ({
  DailyRequestDisplay: () => <div data-testid="daily-request-display">Daily Request Display</div>,
}));

jest.mock('@/components/ui/FeedbackModal', () => ({
  FeedbackModal: () => <div data-testid="feedback-modal">Feedback Modal</div>,
}));

// Mock Next.js hooks
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/',
}));

jest.mock('next-auth/react', () => ({
  signOut: jest.fn(),
}));

describe('Version Display Formatting', () => {
  const mockSession: Session = {
    user: {
      id: 'test-user',
      email: 'test@example.com',
      tenant_id: 'test-tenant',
    },
    expires: '2024-12-31',
  };

  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  test('should display version with production suffix', () => {
    process.env.NODE_ENV = 'production';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    // Should show current package.json version with prod suffix
    expect(screen.getByText('v10.0 Beta (prod)')).toBeInTheDocument();
  });

  test('should display version with development suffix', () => {
    process.env.NODE_ENV = 'development';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    // Should show current package.json version with dev suffix
    expect(screen.getByText('v10.0 Beta (dev)')).toBeInTheDocument();
  });

  test('should display version with test suffix', () => {
    process.env.NODE_ENV = 'test';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    // Should show current package.json version with test suffix
    expect(screen.getByText('v10.0 Beta (test)')).toBeInTheDocument();
  });

  test('should display version with staging suffix in preview', () => {
    process.env.NODE_ENV = 'production';
    process.env.VERCEL_ENV = 'preview';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    // Should show current package.json version with staging suffix
    expect(screen.getByText('v10.0 Beta (staging)')).toBeInTheDocument();
  });

  test('version display should be visible in header', () => {
    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    const versionBadge = screen.getByText(/v10\.0 Beta \(\w+\)/);
    expect(versionBadge).toBeInTheDocument();
    expect(versionBadge).toHaveClass('bg-blue-100', 'dark:bg-blue-900/30');
  });
});
