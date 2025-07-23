'use client';

/**
 * TasksView - Simplified tasks display for the sidebar
 * Shows only the task list without chat interface
 */

import { useState, useEffect } from 'react';
import { format, isToday } from 'date-fns';
import { Task } from '@/types';
import { TaskList } from './TaskList';
import { ClipboardList } from 'lucide-react';

interface TasksViewProps {
  className?: string;
  tasks?: Task[];
  isLoading?: boolean;
  error?: string | null;
  onRefresh?: () => void;
  onUpdate?: (id: string, updates: Partial<Task>) => void;
  onDelete?: (id: string) => void;
}

export function TasksView({
  className = '',
  tasks: propTasks,
  isLoading: propIsLoading = false,
  error: propError = null,
  onRefresh,
  onUpdate,
  onDelete,
}: TasksViewProps) {
  // Use prop data if provided, otherwise fetch locally
  const [localTasks, setLocalTasks] = useState<Task[]>([]);
  const [localIsLoading, setLocalIsLoading] = useState(true);
  const [localError, setLocalError] = useState<string | null>(null);

  const tasks = propTasks ?? localTasks;
  const isLoading = propIsLoading || localIsLoading;
  const error = propError ?? localError;

  const today = format(new Date(), 'EEEE, MMMM d');

  // Load tasks locally if no props provided
  useEffect(() => {
    if (!propTasks) {
      loadTasks();
    } else {
      setLocalIsLoading(false);
    }
  }, [propTasks]);

  const loadTasks = async () => {
    try {
      setLocalIsLoading(true);
      setLocalError(null);
      const response = await fetch('/api/tasks');
      if (!response.ok) throw new Error('Failed to load tasks');

      const data = await response.json();
      setLocalTasks(data.tasks || []);
    } catch (error) {
      console.error('Error loading tasks:', error);
      setLocalError('Failed to load tasks');
    } finally {
      setLocalIsLoading(false);
    }
  };

  const handleRefresh = () => {
    if (onRefresh) {
      onRefresh();
    } else {
      loadTasks();
    }
  };

  const handleUpdate = async (id: string, updates: Partial<Task>) => {
    try {
      // If using prop handler, just call it and return
      if (onUpdate) {
        return onUpdate(id, updates);
      }

      // Otherwise, handle locally with optimistic update
      if (!propTasks && updates.status === 'completed') {
        // For completion, just remove the task from local state immediately
        setLocalTasks((prev) => prev.filter((t) => t.id !== id));
      }

      // Make API call
      const response = await fetch(`/api/task/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      if (!response.ok) {
        throw new Error('Failed to update task');
      }

      // Only refresh for non-completion updates
      if (updates.status !== 'completed') {
        handleRefresh();
      }
    } catch (error) {
      console.error('Error updating task:', error);
      // Revert optimistic update by refreshing
      handleRefresh();
    }
  };

  const handleDelete = async (id: string) => {
    try {
      // Optimistically remove from UI
      if (onDelete) {
        onDelete(id);
      }

      // Make API call
      const response = await fetch(`/api/task/${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete task');
      }

      // Refresh data to ensure consistency
      handleRefresh();
    } catch (error) {
      console.error('Error deleting task:', error);
      // Revert optimistic update by refreshing
      handleRefresh();
    }
  };

  const activeTasks = tasks.filter(
    (task) => task.status !== 'completed' && task.status !== 'archived'
  );
  const completedToday = tasks.filter(
    (task) =>
      task.status === 'completed' && task.completed_at && isToday(new Date(task.completed_at))
  );

  return (
    <div className={`bg-transparent h-full flex flex-col overflow-hidden ${className}`}>
      {/* Header */}
      <div className="mb-4">
        <h2 className="text-base font-medium text-white flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-indigo-400" />
          Your Tasks
        </h2>
        <p className="text-sm text-gray-400 mt-1">{today}</p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden space-y-4 pr-2">
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-4">
            <p className="text-red-800 dark:text-red-200 text-sm">{error}</p>
            <button
              onClick={handleRefresh}
              className="mt-2 text-red-600 dark:text-red-400 text-sm underline hover:no-underline"
            >
              Try again
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-gray-300 dark:border-gray-600 border-t-blue-600"></div>
          </div>
        ) : activeTasks.length === 0 && completedToday.length === 0 ? (
          <div className="text-center py-8">
            <ClipboardList className="w-16 h-16 mb-4 mx-auto text-gray-500" />
            <h3 className="text-base font-medium text-white mb-2">No tasks yet</h3>
            <div className="bg-gray-700/50 p-4 rounded-md max-w-sm mx-auto">
              <p className="text-sm text-gray-400 italic">
                &quot;Create a task to buy groceries&quot;
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Active Tasks */}
            {activeTasks.length > 0 && (
              <TaskList
                tasks={activeTasks}
                onUpdate={handleUpdate}
                onDelete={handleDelete}
                showAllDoneMessage={false}
              />
            )}

            {/* Completed Tasks */}
            {completedToday.length > 0 && (
              <div>
                <h3 className="text-base font-medium text-white mb-3 flex items-center">
                  <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                  Completed Today ({completedToday.length})
                </h3>
                <TaskList
                  tasks={completedToday}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                  showAllDoneMessage={false}
                />
              </div>
            )}

            {/* All Done Message - Show when no active tasks but have completed tasks */}
            {activeTasks.length === 0 && completedToday.length > 0 && (
              <div className="text-center py-8 text-green-600">
                <ClipboardList className="w-16 h-16 mb-4 mx-auto" />
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-6">
                  <p className="text-lg font-semibold text-green-800 dark:text-green-200">
                    All done!
                  </p>
                  <p className="text-sm text-green-600 dark:text-green-400 mt-1">
                    You&apos;ve completed all your active tasks.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default TasksView;
