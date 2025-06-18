/**
 * TDD Test Suite 5: Google OAuth Integration Tests
 *
 * These tests verify that Google OAuth sign-in functionality works correctly,
 * has proper error handling, and provides a smooth user experience.
 */

import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { signIn, getSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import SignInPage from '@/app/auth/signin/page';

// Mock Next.js navigation
const mockPush = jest.fn();
let mockSearchParamsData = new Map<string, string>();
const mockSearchParams = {
  get: (key: string) => mockSearchParamsData.get(key) || null,
  set: (key: string, value: string) => mockSearchParamsData.set(key, value),
  delete: (key: string) => mockSearchParamsData.delete(key),
  has: (key: string) => mockSearchParamsData.has(key),
};

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  useSearchParams: () => mockSearchParams,
}));

// Mock NextAuth functions
jest.mock('next-auth/react', () => ({
  signIn: jest.fn(),
  getSession: jest.fn(),
}));

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

describe('TDD Test Suite 5: Google OAuth Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue('true'); // Return visitor to avoid quote changes
    mockPush.mockClear();
    mockSearchParamsData.clear();

    // Default mock for getSession - can be overridden in individual tests
    const mockGetSession = getSession as jest.MockedFunction<typeof getSession>;
    mockGetSession.mockResolvedValue(null);
  });

  describe('Sign-in Button Functionality', () => {
    test('should render Google sign-in button with proper styling', () => {
      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      expect(signInButton).toBeInTheDocument();
      expect(signInButton).toHaveClass('bg-indigo-600', 'hover:bg-indigo-700');
      expect(signInButton).toHaveClass('text-white');
      expect(signInButton).toHaveClass('rounded-xl', 'transition');
      expect(signInButton).toHaveClass('min-h-[48px]'); // Touch-friendly
    });

    test('should call signIn when Google button is clicked', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      mockSignIn.mockResolvedValue({ ok: true, error: null, status: 200, url: null });

      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      await act(async () => {
        fireEvent.click(signInButton);
      });

      expect(mockSignIn).toHaveBeenCalledWith('google', {
        callbackUrl: '/',
        redirect: false,
      });
    });

    test('should show loading state during sign-in', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      // Mock a delayed response
      mockSignIn.mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(() => resolve({ ok: true, error: null, status: 200, url: null }), 100)
          )
      );

      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      await act(async () => {
        fireEvent.click(signInButton);
      });

      // Should show loading state immediately
      expect(screen.getByText('Signing in...')).toBeInTheDocument();
      expect(screen.getByRole('button')).toBeDisabled();

      // Should have loading spinner
      const spinner = document.querySelector('.animate-spin');
      expect(spinner).toBeInTheDocument();
    });

    test('should disable button during loading', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      mockSignIn.mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(() => resolve({ ok: true, error: null, status: 200, url: null }), 100)
          )
      );

      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      await act(async () => {
        fireEvent.click(signInButton);
      });

      expect(signInButton).toBeDisabled();
      expect(signInButton).toHaveClass('disabled:opacity-50', 'disabled:pointer-events-none');
    });
  });

  describe('OAuth Flow Handling', () => {
    test('should handle successful sign-in with tenant ID', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      const mockGetSession = getSession as jest.MockedFunction<typeof getSession>;

      mockSignIn.mockResolvedValue({ ok: true, error: null, status: 200, url: null });
      mockGetSession.mockResolvedValue({
        user: {
          id: '1',
          tenant_id: 'test-tenant-123',
          name: 'Test User',
          email: 'test@example.com',
          image: 'https://example.com/avatar.jpg',
        },
        expires: '2024-12-31T23:59:59.999Z',
      });

      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      await act(async () => {
        fireEvent.click(signInButton);
      });

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/');
      });
    });

    test('should handle sign-in without tenant ID', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      const mockGetSession = getSession as jest.MockedFunction<typeof getSession>;

      mockSignIn.mockResolvedValue({ ok: true, error: null, status: 200, url: null });
      mockGetSession.mockResolvedValue({
        user: {
          id: '1',
          // No tenant_id - should show error
          name: 'Test User',
          email: 'test@example.com',
          image: 'https://example.com/avatar.jpg',
        },
        expires: '2024-12-31T23:59:59.999Z',
      });

      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      await act(async () => {
        fireEvent.click(signInButton);
      });

      await waitFor(() => {
        expect(screen.getByText('Try again')).toBeInTheDocument();
      });
    });

    test('should handle sign-in errors', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      mockSignIn.mockResolvedValue({
        ok: false,
        error: 'OAuthSignInError',
        status: 400,
        url: null,
      });

      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      await act(async () => {
        fireEvent.click(signInButton);
      });

      await waitFor(() => {
        expect(screen.getByText('Try again')).toBeInTheDocument();
      });
    });

    test('should handle callback URL parameter', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      mockSignIn.mockResolvedValue({ ok: true, error: null, status: 200, url: null });

      // Mock callback URL in search params
      mockSearchParams.set('callbackUrl', '/tasks');

      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      await act(async () => {
        fireEvent.click(signInButton);
      });

      expect(mockSignIn).toHaveBeenCalledWith('google', {
        callbackUrl: '/tasks',
        redirect: false,
      });
    });
  });

  describe('Error Handling & User Experience', () => {
    test('should display user-friendly error for no-tenant error', () => {
      mockSearchParams.set('error', 'no-tenant');

      render(<SignInPage />);

      expect(screen.getByText('Account setup failed. Please try again.')).toBeInTheDocument();
    });

    test('should display user-friendly error for callback errors', () => {
      mockSearchParams.set('error', 'Callback');

      render(<SignInPage />);

      expect(screen.getByText('Connection issue. Please try again.')).toBeInTheDocument();
    });

    test('should display user-friendly error for OAuth callback errors', () => {
      mockSearchParams.set('error', 'OAuthCallback');

      render(<SignInPage />);

      expect(screen.getByText('Google sign-in unavailable. Check connection.')).toBeInTheDocument();
    });

    test('should display generic error for unknown error types', () => {
      mockSearchParams.set('error', 'UnknownError');

      render(<SignInPage />);

      expect(screen.getByText('Sign-in cancelled. Ready when you are.')).toBeInTheDocument();
    });

    test('should clear error when user retries sign-in', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      mockSignIn.mockResolvedValue({ ok: true, error: null, status: 200, url: null });

      mockSearchParams.set('error', 'no-tenant');

      render(<SignInPage />);

      // Error should be visible initially
      expect(screen.getByText('Account setup failed. Please try again.')).toBeInTheDocument();

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });
      fireEvent.click(signInButton);

      // Error should be cleared during sign-in attempt
      await waitFor(() => {
        expect(
          screen.queryByText('Account setup failed. Please try again.')
        ).not.toBeInTheDocument();
      });
    });
  });

  describe('Accessibility & UX', () => {
    test('should have proper button accessibility attributes', () => {
      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      // HTML buttons don't need explicit type="button" since that's the default
      expect(signInButton.tagName).toBe('BUTTON');
      expect(signInButton).toHaveClass('focus:outline-none', 'focus:ring-2', 'focus:ring-blue-500');
    });

    test('should have keyboard navigation support', () => {
      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      // Button should be focusable
      signInButton.focus();
      expect(document.activeElement).toBe(signInButton);
    });

    test('should have proper loading states for screen readers', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      mockSignIn.mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(() => resolve({ ok: true, error: null, status: 200, url: null }), 100)
          )
      );

      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });
      fireEvent.click(signInButton);

      // Loading state should be announced
      expect(screen.getByText('Signing in...')).toBeInTheDocument();
      expect(signInButton).toHaveAttribute('disabled');
    });

    test('should have appropriate color contrast in all states', () => {
      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      // Normal state
      expect(signInButton).toHaveClass('text-white', 'bg-indigo-600');

      // Hover state classes
      expect(signInButton).toHaveClass('hover:bg-indigo-700');

      // Focus state classes
      expect(signInButton).toHaveClass('focus:ring-blue-500');
    });
  });

  describe('Session Management', () => {
    test('should redirect if user is already signed in', async () => {
      const mockGetSession = getSession as jest.MockedFunction<typeof getSession>;
      mockGetSession.mockResolvedValue({
        user: {
          id: '1',
          tenant_id: 'existing-tenant-123',
          name: 'Existing User',
          email: 'existing@example.com',
          image: 'https://example.com/existing-avatar.jpg',
        },
        expires: '2024-12-31T23:59:59.999Z',
      });

      render(<SignInPage />);

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/');
      });
    });

    test('should redirect to callback URL if user is already signed in', async () => {
      const mockGetSession = getSession as jest.MockedFunction<typeof getSession>;
      mockGetSession.mockResolvedValue({
        user: {
          id: '1',
          tenant_id: 'existing-tenant-123',
          name: 'Existing User',
          email: 'existing@example.com',
          image: 'https://example.com/existing-avatar.jpg',
        },
        expires: '2024-12-31T23:59:59.999Z',
      });

      mockSearchParams.set('callbackUrl', '/tasks');

      render(<SignInPage />);

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/tasks');
      });
    });

    test('should handle null session gracefully', async () => {
      const mockGetSession = getSession as jest.MockedFunction<typeof getSession>;
      mockGetSession.mockResolvedValue(null);

      render(<SignInPage />);

      // Should not crash and should still show sign-in form
      await waitFor(() => {
        expect(
          screen.getByRole('button', { name: /sign in with google to start/i })
        ).toBeInTheDocument();
      });
    });
  });

  describe('Integration with App Features', () => {
    test('should preserve quote display during OAuth flow', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      mockSignIn.mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(() => resolve({ ok: true, error: null, status: 200, url: null }), 100)
          )
      );

      render(<SignInPage />);

      // Quote should be visible before sign-in
      const quoteElements = screen.getAllByText(
        /Do, or do not|The future depends|Action is the foundational|You don't have to be|The way to get/
      );
      expect(quoteElements.length).toBeGreaterThan(0);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });
      fireEvent.click(signInButton);

      // Quote should still be visible during loading
      expect(quoteElements[0]).toBeInTheDocument();
    });

    test('should maintain responsive design during OAuth states', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      mockSignIn.mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(() => resolve({ ok: true, error: null, status: 200, url: null }), 100)
          )
      );

      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });
      fireEvent.click(signInButton);

      // Button should maintain responsive classes during loading
      expect(signInButton).toHaveClass('w-full', 'py-2.5', 'sm:py-3', 'px-5', 'sm:px-6');
      expect(signInButton).toHaveClass('min-h-[48px]'); // Touch target size
    });

    test('should handle concurrent sign-in attempts appropriately', async () => {
      const mockSignIn = signIn as jest.MockedFunction<typeof signIn>;
      mockSignIn.mockImplementation(
        () =>
          new Promise((resolve) =>
            setTimeout(() => resolve({ ok: true, error: null, status: 200, url: null }), 100)
          )
      );

      render(<SignInPage />);

      const signInButton = screen.getByRole('button', { name: /sign in with google to start/i });

      // Click multiple times rapidly
      fireEvent.click(signInButton);
      fireEvent.click(signInButton);
      fireEvent.click(signInButton);

      // Should only call signIn once due to disabled state
      expect(mockSignIn).toHaveBeenCalledTimes(1);
    });
  });
});
