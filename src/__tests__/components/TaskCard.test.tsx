import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TaskCard } from '@/components/tasks/TaskCard'
import { Task } from '@/types'

describe('TaskCard', () => {
  const mockOnUpdate = jest.fn()
  const mockOnDelete = jest.fn()
  
  beforeEach(() => {
    jest.clearAllMocks()
  })

  const baseTask: Task = {
    id: '123',
    title: 'Test Task',
    description: 'Test Description',
    status: 'active',
    priority: 'medium',
    created_at: '2024-01-15T10:00:00Z',
    updated_at: '2024-01-15T10:00:00Z',
    metadata: {}
  }

  const renderTaskCard = (task: Partial<Task> = {}) => {
    const fullTask = { ...baseTask, ...task }
    return render(
      <TaskCard 
        task={fullTask} 
        onUpdate={mockOnUpdate} 
        onDelete={mockOnDelete} 
      />
    )
  }

  describe('Basic rendering', () => {
    it('renders task title and description', () => {
      renderTaskCard()
      
      expect(screen.getByText('Test Task')).toBeInTheDocument()
      expect(screen.getByText('Test Description')).toBeInTheDocument()
    })

    it('renders task without description', () => {
      renderTaskCard({ description: undefined })
      
      expect(screen.getByText('Test Task')).toBeInTheDocument()
      expect(screen.queryByText('Test Description')).not.toBeInTheDocument()
    })

    it('renders checkbox for status toggle', () => {
      renderTaskCard()
      
      const checkbox = screen.getByRole('checkbox')
      expect(checkbox).toBeInTheDocument()
      expect(checkbox).not.toBeChecked()
    })

    it('renders delete button with proper accessibility', () => {
      renderTaskCard()
      
      const deleteButton = screen.getByRole('button', { name: 'Delete task permanently' })
      expect(deleteButton).toBeInTheDocument()
      expect(deleteButton).toHaveAttribute('aria-label', 'Delete task permanently')
    })
  })

  describe('Status handling', () => {
    it('shows unchecked checkbox for non-completed tasks', () => {
      renderTaskCard({ status: 'active' })
      
      const checkbox = screen.getByRole('checkbox')
      expect(checkbox).not.toBeChecked()
    })

    it('shows checked checkbox for completed tasks', () => {
      renderTaskCard({ status: 'completed' })
      
      const checkbox = screen.getByRole('checkbox')
      expect(checkbox).toBeChecked()
    })

    it('applies line-through styling to completed tasks', () => {
      renderTaskCard({ status: 'completed' })
      
      const title = screen.getByText('Test Task')
      expect(title).toHaveClass('line-through')
    })

    it('toggles status from active to completed when checkbox clicked', async () => {
      const user = userEvent.setup()
      renderTaskCard({ status: 'active' })
      
      const checkbox = screen.getByRole('checkbox')
      await user.click(checkbox)
      
      expect(mockOnUpdate).toHaveBeenCalledWith('123', { status: 'completed' })
    })

    it('toggles status from completed to active when checkbox clicked', async () => {
      const user = userEvent.setup()
      renderTaskCard({ status: 'completed' })
      
      const checkbox = screen.getByRole('checkbox')
      await user.click(checkbox)
      
      expect(mockOnUpdate).toHaveBeenCalledWith('123', { status: 'active' })
    })

    it('displays correct status labels', () => {
      const statusTests = [
        { status: 'inbox' as const, label: 'todo' },
        { status: 'active' as const, label: 'active' },
        { status: 'completed' as const, label: 'completed' },
        { status: 'archived' as const, label: 'archived' }
      ]

      statusTests.forEach(({ status, label }) => {
        const { unmount } = renderTaskCard({ status })
        expect(screen.getByText(label)).toBeInTheDocument()
        unmount()
      })
    })
  })

  describe('Priority styling', () => {
    it('applies urgent priority styling', () => {
      renderTaskCard({ priority: 'urgent' })
      
      const taskCard = screen.getByText('Test Task').closest('div')!.parentElement!
      expect(taskCard).toHaveClass('border-l-red-500', 'bg-red-50')
      expect(screen.getByText('urgent priority')).toBeInTheDocument()
    })

    it('applies high priority styling', () => {
      renderTaskCard({ priority: 'high' })
      
      const taskCard = screen.getByText('Test Task').closest('div')!.parentElement!
      expect(taskCard).toHaveClass('border-l-orange-500', 'bg-orange-50')
      expect(screen.getByText('high priority')).toBeInTheDocument()
    })

    it('applies medium priority styling', () => {
      renderTaskCard({ priority: 'medium' })
      
      const taskCard = screen.getByText('Test Task').closest('div')!.parentElement!
      expect(taskCard).toHaveClass('border-l-blue-500', 'bg-white')
      expect(screen.getByText('medium priority')).toBeInTheDocument()
    })

    it('applies low priority styling', () => {
      renderTaskCard({ priority: 'low' })
      
      const taskCard = screen.getByText('Test Task').closest('div')!.parentElement!
      expect(taskCard).toHaveClass('border-l-gray-500', 'bg-gray-50')
      expect(screen.getByText('low priority')).toBeInTheDocument()
    })
  })

  describe('Due date handling', () => {
    beforeEach(() => {
      // Mock current date to be January 16, 2024
      jest.useFakeTimers()
      jest.setSystemTime(new Date('2024-01-16T12:00:00Z'))
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('displays "Today" for today\'s due date', () => {
      renderTaskCard({ due_date: '2024-01-16' })
      
      expect(screen.getByText('Today')).toBeInTheDocument()
    })

    it('displays "Overdue" for past due dates', () => {
      renderTaskCard({ due_date: '2024-01-15' })
      
      expect(screen.getByText('Overdue (Jan 15)')).toBeInTheDocument()
    })

    it('displays future dates normally', () => {
      renderTaskCard({ due_date: '2024-01-20' })
      
      expect(screen.getByText('Jan 20, 2024')).toBeInTheDocument()
    })

    it('applies overdue styling to overdue tasks', () => {
      renderTaskCard({ 
        due_date: '2024-01-15', 
        status: 'active' 
      })
      
      const taskCard = screen.getByText('Test Task').closest('div')!.parentElement!
      expect(taskCard).toHaveClass('bg-red-100')
      
      const dueDateElement = screen.getByText('Overdue (Jan 15)')
      expect(dueDateElement).toHaveClass('text-red-600', 'font-medium')
    })

    it('does not apply overdue styling to completed overdue tasks', () => {
      renderTaskCard({ 
        due_date: '2024-01-15', 
        status: 'completed' 
      })
      
      const taskCard = screen.getByText('Test Task').closest('div')!.parentElement!
      expect(taskCard).not.toHaveClass('bg-red-100')
    })

    it('handles tasks without due dates', () => {
      renderTaskCard({ due_date: undefined })
      
      expect(screen.queryByText(/Today|Overdue|Jan/)).not.toBeInTheDocument()
    })
  })

  describe('Delete functionality', () => {
    it('calls onDelete with task id when delete button clicked', async () => {
      const user = userEvent.setup()
      renderTaskCard()
      
      const deleteButton = screen.getByRole('button', { name: 'Delete task permanently' })
      await user.click(deleteButton)
      
      expect(mockOnDelete).toHaveBeenCalledWith('123')
    })

    it('shows tooltip on delete button hover', async () => {
      const user = userEvent.setup()
      renderTaskCard()
      
      const deleteButton = screen.getByRole('button', { name: 'Delete task permanently' })
      
      await user.hover(deleteButton)
      
      // The tooltip is visible on hover (handled by CSS)
      expect(screen.getByText('Delete task')).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('has proper ARIA labels', () => {
      renderTaskCard()
      
      const checkbox = screen.getByRole('checkbox')
      const deleteButton = screen.getByRole('button', { name: 'Delete task permanently' })
      
      expect(checkbox).toBeInTheDocument()
      expect(deleteButton).toHaveAttribute('aria-label', 'Delete task permanently')
    })

    it('supports keyboard navigation', async () => {
      const user = userEvent.setup()
      renderTaskCard()
      
      const checkbox = screen.getByRole('checkbox')
      const deleteButton = screen.getByRole('button', { name: 'Delete task permanently' })
      
      // Tab to checkbox
      await user.tab()
      expect(checkbox).toHaveFocus()
      
      // Space to toggle
      await user.keyboard(' ')
      expect(mockOnUpdate).toHaveBeenCalledWith('123', { status: 'completed' })
      
      // Tab to delete button
      await user.tab()
      expect(deleteButton).toHaveFocus()
      
      // Enter to delete
      await user.keyboard('{Enter}')
      expect(mockOnDelete).toHaveBeenCalledWith('123')
    })

    it('maintains focus indicators', () => {
      renderTaskCard()
      
      const checkbox = screen.getByRole('checkbox')
      const deleteButton = screen.getByRole('button', { name: 'Delete task permanently' })
      
      expect(checkbox).toHaveClass('focus:ring-blue-500')
      // Button focus styles are handled by the Button component
      expect(deleteButton).toBeInTheDocument()
    })
  })

  describe('Edge cases', () => {
    it('handles task with missing id gracefully', () => {
      const taskWithoutId = { ...baseTask, id: undefined }
      
      render(
        <TaskCard 
          task={taskWithoutId as Task} 
          onUpdate={mockOnUpdate} 
          onDelete={mockOnDelete} 
        />
      )
      
      expect(screen.getByText('Test Task')).toBeInTheDocument()
    })

    it('handles very long task titles', () => {
      const longTitle = 'A'.repeat(200)
      renderTaskCard({ title: longTitle })
      
      expect(screen.getByText(longTitle)).toBeInTheDocument()
    })

    it('handles very long descriptions', () => {
      const longDescription = 'B'.repeat(500)
      renderTaskCard({ description: longDescription })
      
      const descriptionElement = screen.getByText(longDescription)
      expect(descriptionElement).toHaveClass('line-clamp-2')
    })

    it('handles null/undefined description gracefully', () => {
      renderTaskCard({ description: null as any })
      
      expect(screen.getByText('Test Task')).toBeInTheDocument()
      expect(screen.queryByText('null')).not.toBeInTheDocument()
    })

    it('handles invalid date strings gracefully', () => {
      renderTaskCard({ due_date: 'invalid-date' })
      
      // Should not crash, might show "Invalid Date" or handle gracefully
      expect(screen.getByText('Test Task')).toBeInTheDocument()
    })
  })

  describe('Visual states', () => {
    it('applies hover effects', () => {
      renderTaskCard()
      
      const taskCard = screen.getByText('Test Task').closest('div')!.parentElement!
      expect(taskCard).toHaveClass('hover:shadow-md')
    })

    it('applies transition effects', () => {
      renderTaskCard()
      
      const taskCard = screen.getByText('Test Task').closest('div')!.parentElement!
      expect(taskCard).toHaveClass('transition-shadow')
    })

    it('combines overdue and priority styling correctly', () => {
      renderTaskCard({ 
        priority: 'urgent',
        due_date: '2024-01-15',
        status: 'active' 
      })
      
      const taskCard = screen.getByText('Test Task').closest('div')!.parentElement!
      expect(taskCard).toHaveClass('border-l-red-500', 'bg-red-100')
    })
  })
})