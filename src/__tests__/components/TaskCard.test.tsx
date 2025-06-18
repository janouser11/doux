import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskCard } from '@/components/tasks/TaskCard';
import { Task } from '@/types';
import { format } from 'date-fns';

// Mock date-fns to have consistent date formatting
jest.mock('date-fns', () => ({
  format: jest.fn((date, formatStr) => '2 hours ago'),
  differenceInDays: jest.fn(() => 0),
  parseISO: jest.fn((date) => new Date(date)),
  isToday: jest.fn(() => false),
  isPast: jest.fn(() => false),
}));

const mockTask: Task = {
  id: '123',
  title: 'Test Task',
  description: 'This is a test task description',
  status: 'active',
  priority: 'high',
  due_date: '2025-06-15T10:00:00Z',
  created_at: '2025-06-14T10:00:00Z',
  updated_at: '2025-06-14T10:00:00Z',
  metadata: {},
};

const mockOnUpdate = jest.fn();
const mockOnDelete = jest.fn();

describe('TaskCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders task information correctly', () => {
    render(<TaskCard task={mockTask} onUpdate={mockOnUpdate} onDelete={mockOnDelete} />);

    expect(screen.getByText('Test Task')).toBeInTheDocument();
    expect(screen.getByText('This is a test task description')).toBeInTheDocument();
    expect(screen.getByText('high priority')).toBeInTheDocument();
    expect(screen.getByText('active')).toBeInTheDocument();
  });

  it('renders different priority levels correctly', () => {
    const mediumTask = { ...mockTask, priority: 'medium' as const };
    const { rerender } = render(
      <TaskCard task={mockTask} onUpdate={mockOnUpdate} onDelete={mockOnDelete} />
    );

    expect(screen.getByText('high priority')).toBeInTheDocument();

    rerender(<TaskCard task={mediumTask} onUpdate={mockOnUpdate} onDelete={mockOnDelete} />);
    expect(screen.getByText('medium priority')).toBeInTheDocument();
  });

  it('shows completed state correctly', () => {
    const completedTask = {
      ...mockTask,
      status: 'completed' as const,
      completed_at: '2025-06-14T12:00:00Z',
    };
    render(<TaskCard task={completedTask} onUpdate={mockOnUpdate} onDelete={mockOnDelete} />);

    const checkbox = screen.getByRole('checkbox') as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    expect(screen.getByText('Test Task')).toHaveClass('line-through');
  });

  it('toggles task completion when checkbox is clicked', async () => {
    const user = userEvent.setup();
    render(<TaskCard task={mockTask} onUpdate={mockOnUpdate} onDelete={mockOnDelete} />);

    const checkbox = screen.getByRole('checkbox');
    await user.click(checkbox);

    expect(mockOnUpdate).toHaveBeenCalledWith('123', {
      status: 'completed',
    });
  });

  it('toggles task back to active when completed checkbox is unchecked', async () => {
    const user = userEvent.setup();
    const completedTask = {
      ...mockTask,
      status: 'completed' as const,
      completed_at: '2025-06-14T12:00:00Z',
    };
    render(<TaskCard task={completedTask} onUpdate={mockOnUpdate} onDelete={mockOnDelete} />);

    const checkbox = screen.getByRole('checkbox');
    await user.click(checkbox);

    expect(mockOnUpdate).toHaveBeenCalledWith('123', {
      status: 'active',
    });
  });

  it('shows delete button', () => {
    render(<TaskCard task={mockTask} onUpdate={mockOnUpdate} onDelete={mockOnDelete} />);

    const deleteButton = screen.getByRole('button', { name: /delete task permanently/i });
    expect(deleteButton).toBeInTheDocument();
  });

  it('calls onDelete when delete button is clicked', async () => {
    const user = userEvent.setup();
    render(<TaskCard task={mockTask} onUpdate={mockOnUpdate} onDelete={mockOnDelete} />);

    const deleteButton = screen.getByRole('button', { name: /delete task permanently/i });
    await user.click(deleteButton);

    expect(mockOnDelete).toHaveBeenCalledWith('123');
  });

  it('does not render description if not provided', () => {
    const taskWithoutDescription = { ...mockTask, description: undefined };
    render(
      <TaskCard task={taskWithoutDescription} onUpdate={mockOnUpdate} onDelete={mockOnDelete} />
    );

    expect(screen.queryByText('This is a test task description')).not.toBeInTheDocument();
  });

  it('shows overdue indicator for past due dates', () => {
    // Mock isPast to return true for overdue test
    jest.requireMock('date-fns').isPast.mockReturnValue(true);

    render(<TaskCard task={mockTask} onUpdate={mockOnUpdate} onDelete={mockOnDelete} />);

    expect(screen.getByText(/overdue/i)).toBeInTheDocument();
  });
});
