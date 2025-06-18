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

// Mock the package.json require
jest.mock(
  '../../../package.json',
  () => ({
    version: '1.0.0-beta.1',
  }),
  { virtual: true }
);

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

  test('should format beta version correctly', () => {
    process.env.NEXT_PUBLIC_APP_VERSION = '1.0.0-beta.1';
    process.env.NODE_ENV = 'production';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    expect(screen.getByText('v1.0 Beta')).toBeInTheDocument();
  });

  test('should format release candidate version correctly', () => {
    process.env.NEXT_PUBLIC_APP_VERSION = '1.2.0-rc.1';
    process.env.NODE_ENV = 'production';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    expect(screen.getByText('v1.2 RC')).toBeInTheDocument();
  });

  test('should format development version correctly', () => {
    process.env.NEXT_PUBLIC_APP_VERSION = '1.3.0';
    process.env.NODE_ENV = 'development';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    expect(screen.getByText('v1.3 Dev')).toBeInTheDocument();
  });

  test('should format production version correctly', () => {
    process.env.NEXT_PUBLIC_APP_VERSION = '1.5.0';
    process.env.NODE_ENV = 'production';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    expect(screen.getByText('v1.5')).toBeInTheDocument();
  });

  test('should handle already formatted beta version', () => {
    process.env.NEXT_PUBLIC_APP_VERSION = 'v1.0 Beta';
    process.env.NODE_ENV = 'production';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    expect(screen.getByText('v1.0 Beta')).toBeInTheDocument();
  });

  test('should handle default version when env var is missing', () => {
    delete process.env.NEXT_PUBLIC_APP_VERSION;
    process.env.NODE_ENV = 'production';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    expect(screen.getByText('v1.0')).toBeInTheDocument();
  });

  test('should show development indicator in development mode', () => {
    process.env.NEXT_PUBLIC_APP_VERSION = '1.0.0';
    process.env.NODE_ENV = 'development';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    expect(screen.getByText('v1.0 Dev')).toBeInTheDocument();
    // DEV badge was removed - only version text shows designation
  });

  test('should not show development indicator in production', () => {
    process.env.NEXT_PUBLIC_APP_VERSION = '1.0.0';
    process.env.NODE_ENV = 'production';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    expect(screen.getByText('v1.0')).toBeInTheDocument();
    // DEV badge was removed - no separate badge to check
  });

  test('should handle edge case versions', () => {
    // Test single digit versions
    process.env.NEXT_PUBLIC_APP_VERSION = '2.0.0-beta.5';
    process.env.NODE_ENV = 'production';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    expect(screen.getByText('v2.0 Beta')).toBeInTheDocument();
  });

  test('should fallback to package.json in test environment', () => {
    // Remove the env var to test fallback
    delete process.env.NEXT_PUBLIC_APP_VERSION;
    process.env.NODE_ENV = 'test';

    render(
      <AppLayout session={mockSession}>
        <div>Test content</div>
      </AppLayout>
    );

    // Should read from mocked package.json and format it
    expect(screen.getByText('v1.0 Beta')).toBeInTheDocument();
  });
});
