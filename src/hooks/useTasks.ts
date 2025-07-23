/**
 * Shared task state management hook
 * Provides synchronized task data across components
 */

import { useState, useEffect, useCallback } from 'react';
import { Task } from '@/types';

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch('/api/tasks?limit=100', {
        credentials: 'include', // Ensure cookies are sent
        headers: {
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
        // Force fresh data
        cache: 'no-store',
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required - please log in again');
        }
        throw new Error(`Failed to load tasks: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      setTasks(data.tasks || []);
    } catch (err) {
      console.error('Error loading tasks:', err);
      setError(err instanceof Error ? err.message : 'Failed to load tasks');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load tasks on mount
  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  // Manual refresh function
  const refreshTasks = useCallback(() => {
    loadTasks();
  }, [loadTasks]);

  // Add task optimistically
  const addTask = useCallback((task: Task) => {
    setTasks((prev) => [task, ...prev]);
  }, []);

  // Update task optimistically and persist to API
  const updateTask = useCallback(
    async (taskId: string, updates: Partial<Task>) => {
      // Optimistic update first
      setTasks((prev) => prev.map((task) => (task.id === taskId ? { ...task, ...updates } : task)));

      try {
        // Persist to API
        const response = await fetch(`/api/task/${taskId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-cache',
          },
          credentials: 'include',
          body: JSON.stringify(updates),
        });

        if (!response.ok) {
          throw new Error(`Failed to update task: ${response.status}`);
        }

        const updatedTask = await response.json();

        // Update with server response to ensure consistency
        setTasks((prev) => prev.map((task) => (task.id === taskId ? updatedTask : task)));
      } catch (error) {
        console.error('Failed to update task:', error);
        // Revert optimistic update on failure
        loadTasks(); // Reload all tasks from server
      }
    },
    [loadTasks]
  );

  // Remove task optimistically
  const removeTask = useCallback((taskId: string) => {
    setTasks((prev) => prev.filter((task) => task.id !== taskId));
  }, []);

  return {
    tasks,
    isLoading,
    error,
    refreshTasks,
    addTask,
    updateTask,
    removeTask,
  };
}
