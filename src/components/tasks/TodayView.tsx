'use client';

import { Task, ChatMessage } from '@/types';
import { TaskList } from './TaskList';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { format, isToday } from 'date-fns';
import { useState, useEffect, useCallback, startTransition } from 'react';

interface TodayViewProps {
  initialTasks?: Task[];
}

export function TodayView({ initialTasks = [] }: TodayViewProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = format(new Date(), 'EEEE, MMMM d');
  const activeTasks = tasks.filter(
    (task) => task.status !== 'completed' && task.status !== 'archived'
  );
  const completedToday = tasks.filter(
    (task) =>
      task.status === 'completed' && task.completed_at && isToday(new Date(task.completed_at))
  );

  const loadTasks = useCallback(async () => {
    try {
      const response = await fetch('/api/tasks?view=today', {
        credentials: 'include', // Ensure cookies are sent
        headers: {
          'Cache-Control': 'no-cache',
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Authentication required - please refresh the page');
        }
        throw new Error(`Failed to load tasks: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      setTasks(data.tasks || []);
      setError(null); // Clear any previous errors
    } catch (error) {
      console.error('Error loading tasks:', error);
      throw error; // Re-throw for retry logic
    }
  }, []);

  const loadTasksWithRetry = useCallback(
    async (retries = 3) => {
      for (let i = 0; i < retries; i++) {
        try {
          await loadTasks();
          return; // Success, exit retry loop
        } catch (error) {
          console.log(`Task loading attempt ${i + 1} failed:`, error);
          if (i === retries - 1) {
            // Last attempt failed
            setError('Failed to load tasks after multiple attempts');
          } else {
            // Wait before retrying (exponential backoff)
            await new Promise((resolve) => setTimeout(resolve, 1000 * Math.pow(2, i)));
          }
        }
      }
    },
    [loadTasks]
  );

  // Load tasks on component mount with retry logic
  useEffect(() => {
    loadTasksWithRetry();
  }, [loadTasksWithRetry]);

  const handleSendMessage = async (message: string) => {
    setIsLoading(true);
    setError(null);

    // Add user message
    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: message,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to process message');
      }

      const data = await response.json();

      // Add assistant message
      const assistantMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.response,
        timestamp: new Date().toISOString(),
        operation_performed:
          data.operation.type !== 'none'
            ? {
                type: data.operation.type,
                task_ids: data.operation.affected_tasks.map((t: Task) => t.id!),
              }
            : undefined,
      };
      setMessages((prev) => [...prev, assistantMessage]);

      // Optimistic update for chat operations
      if (data.operation.type !== 'none' && data.operation.affected_tasks.length > 0) {
        const { type, affected_tasks } = data.operation;

        if (type === 'create') {
          // Add new tasks optimistically
          setTasks((prev) => [...prev, ...affected_tasks]);
        } else if (type === 'update') {
          // Update existing tasks optimistically
          setTasks((prev) =>
            prev.map((task) => {
              const updatedTask = affected_tasks.find((t: Task) => t.id === task.id);
              return updatedTask ? updatedTask : task;
            })
          );
        } else if (type === 'delete') {
          // Remove deleted tasks optimistically
          const deletedIds = affected_tasks.map((t: Task) => t.id);
          setTasks((prev) => prev.filter((task) => !deletedIds.includes(task.id)));
        }

        // Don't refresh - trust the optimistic update
        // This prevents the flash after creating/updating tasks
      }
    } catch (error) {
      console.error('Error sending message:', error);

      const errorMessage: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Sorry, I encountered an error processing your request. Please try again.',
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errorMessage]);
      setError('Failed to process message');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateTask = useCallback(async (id: string, updates: Partial<Task>) => {
    // The OptimisticTaskCard now handles its own optimistic updates
    const response = await fetch(`/api/task/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updates),
    });

    if (!response.ok) throw new Error('Failed to update task');

    const updatedTask = await response.json();

    // Only update state if the task is NOT being completed
    // This prevents the flash when tasks move between sections
    if (updates.status !== 'completed') {
      startTransition(() => {
        setTasks((prev) => prev.map((task) => (task.id === id ? updatedTask : task)));
      });
    }
    // If completing a task, don't update state - let it disappear naturally
  }, []);

  const handleDeleteTask = useCallback(async (id: string) => {
    if (!confirm('Are you sure you want to delete this task?')) return;

    // The OptimisticTaskCard now handles its own optimistic updates
    const response = await fetch(`/api/task/${id}`, {
      method: 'DELETE',
    });

    if (!response.ok) throw new Error('Failed to delete task');

    // Remove from local state after successful deletion
    setTasks((prev) => prev.filter((task) => task.id !== id));
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Today, {today}</h1>
          <div className="mt-2 flex items-center space-x-4 text-sm text-gray-600">
            <span>{activeTasks.length} active</span>
            <span>•</span>
            <span>{completedToday.length} completed</span>
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="mb-6 bg-red-100 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
            <button onClick={() => setError(null)} className="ml-2 underline hover:no-underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Tasks Column */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm border p-6">
              <TaskList
                tasks={tasks}
                onUpdate={handleUpdateTask}
                onDelete={handleDeleteTask}
                showCompleted={true}
              />
            </div>
          </div>

          {/* Chat Column */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border">
              <div className="p-4 border-b">
                <h2 className="font-semibold text-gray-900">Task Assistant</h2>
                <p className="text-sm text-gray-600">Tell me what you&apos;d like to do</p>
              </div>

              <ChatInterface onTaskOperation={loadTasks} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
