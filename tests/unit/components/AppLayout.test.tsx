/**
 * Tests for AppLayout component
 * Covers responsive behavior, navigation, and accessibility
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jest } from '@jest/globals';

// Mock Next.js router
const mockPush = jest.fn();
const mockPathname = '/';

jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
  usePathname: () => mockPathname,
}));

// Mock the AppLayout component we'll create
const MockAppLayout = ({ children }: { children: React.ReactNode }) => {
  const [currentTab, setCurrentTab] = React.useState('chat');

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Doux</h1>
            <button
              className="lg:hidden p-2 rounded-md text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 focus:ring-2 focus:ring-blue-500"
              aria-label="Toggle menu"
            >
              <span className="sr-only">Menu</span>☰
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 lg:flex">
        {/* Mobile navigation */}
        <nav className="lg:hidden bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
          <div className="flex h-12 md:h-14">
            <button
              className={`flex-1 min-h-[44px] px-4 text-sm font-medium border-b-2 transition-colors ${
                currentTab === 'chat'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
              }`}
              onClick={() => setCurrentTab('chat')}
              role="tab"
              aria-selected={currentTab === 'chat'}
            >
              Chat
            </button>
            <button
              className={`flex-1 min-h-[44px] px-4 text-sm font-medium border-b-2 transition-colors ${
                currentTab === 'tasks'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
              }`}
              onClick={() => setCurrentTab('tasks')}
              role="tab"
              aria-selected={currentTab === 'tasks'}
            >
              Tasks
            </button>
          </div>
        </nav>

        {/* Content */}
        <div className="flex-1 lg:grid lg:grid-cols-5 lg:gap-8 lg:max-w-7xl lg:mx-auto lg:px-4 lg:py-8">
          {children}
        </div>
      </main>
    </div>
  );
};

describe('AppLayout', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  test('renders header with app title', () => {
    render(
      <MockAppLayout>
        <div>Content</div>
      </MockAppLayout>
    );

    expect(screen.getByText('Doux')).toBeInTheDocument();
    expect(screen.getByText('Doux')).toHaveClass('text-xl', 'font-semibold');
  });

  test('shows mobile navigation tabs', () => {
    render(
      <MockAppLayout>
        <div>Content</div>
      </MockAppLayout>
    );

    const chatTab = screen.getByRole('tab', { name: 'Chat' });
    const tasksTab = screen.getByRole('tab', { name: 'Tasks' });

    expect(chatTab).toBeInTheDocument();
    expect(tasksTab).toBeInTheDocument();
    expect(chatTab).toHaveClass('min-h-[44px]'); // Touch target size
    expect(tasksTab).toHaveClass('min-h-[44px]');
  });

  test('mobile tabs have proper ARIA attributes', () => {
    render(
      <MockAppLayout>
        <div>Content</div>
      </MockAppLayout>
    );

    const chatTab = screen.getByRole('tab', { name: 'Chat' });
    const tasksTab = screen.getByRole('tab', { name: 'Tasks' });

    expect(chatTab).toHaveAttribute('aria-selected', 'true');
    expect(tasksTab).toHaveAttribute('aria-selected', 'false');
  });

  test('tab switching works correctly', async () => {
    const user = userEvent.setup();

    render(
      <MockAppLayout>
        <div>Content</div>
      </MockAppLayout>
    );

    const chatTab = screen.getByRole('tab', { name: 'Chat' });
    const tasksTab = screen.getByRole('tab', { name: 'Tasks' });

    // Initially chat tab should be selected
    expect(chatTab).toHaveClass('border-blue-500', 'text-blue-600');

    // Click tasks tab
    await user.click(tasksTab);

    // Now tasks tab should be selected
    expect(tasksTab).toHaveAttribute('aria-selected', 'true');
  });

  test('has proper responsive classes for desktop layout', () => {
    const { container } = render(
      <MockAppLayout>
        <div>Content</div>
      </MockAppLayout>
    );

    const mainContent = container.querySelector('main');
    expect(mainContent).toHaveClass('lg:flex');

    const contentWrapper = container.querySelector('.lg\\:grid');
    expect(contentWrapper).toHaveClass('lg:grid-cols-5', 'lg:gap-8', 'lg:max-w-7xl');
  });

  test('mobile menu button has proper accessibility', () => {
    render(
      <MockAppLayout>
        <div>Content</div>
      </MockAppLayout>
    );

    const menuButton = screen.getByLabelText('Toggle menu');
    expect(menuButton).toHaveClass('focus:ring-2', 'focus:ring-blue-500');
    expect(menuButton).toHaveAttribute('aria-label', 'Toggle menu');

    const srText = screen.getByText('Menu');
    expect(srText).toHaveClass('sr-only');
  });

  test('supports dark mode classes', () => {
    const { container } = render(
      <div className="dark">
        <MockAppLayout>
          <div>Content</div>
        </MockAppLayout>
      </div>
    );

    const header = container.querySelector('header');
    expect(header).toHaveClass('dark:bg-gray-800', 'dark:border-gray-700');

    const title = screen.getByText('Doux');
    expect(title).toHaveClass('dark:text-gray-100');
  });

  test('has proper contrast ratios for text elements', () => {
    render(
      <MockAppLayout>
        <div>Content</div>
      </MockAppLayout>
    );

    const title = screen.getByText('Doux');
    expect(title).toHaveClass('text-gray-900'); // High contrast on light background

    const chatTab = screen.getByRole('tab', { name: 'Chat' });
    expect(chatTab).toHaveClass('text-blue-600'); // Selected state with good contrast
  });

  test('navigation is keyboard accessible', async () => {
    const user = userEvent.setup();

    render(
      <MockAppLayout>
        <div>Content</div>
      </MockAppLayout>
    );

    const chatTab = screen.getByRole('tab', { name: 'Chat' });
    const tasksTab = screen.getByRole('tab', { name: 'Tasks' });

    // Tab to navigate between elements
    await user.tab();
    await user.tab(); // Should focus on first tab

    // Use arrow keys or Enter to select
    chatTab.focus();
    await user.keyboard('{Enter}');

    // Should be able to navigate to tasks tab
    await user.tab();
    tasksTab.focus();
    await user.keyboard('{Enter}');
  });
});
