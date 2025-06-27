'use client';

import { useState, useCallback, memo } from 'react';
import { Task, Priority, Status } from '@/types';
import { format, isToday, isPast } from 'date-fns';
import { Button } from '@/components/ui/Button';
import { parseLocalDate } from '@/lib/date-utils';
import { useDailyStats } from '@/contexts/DailyStatsContext';

interface TaskCardProps {
  task: Task;
  onUpdate: (id: string, updates: Partial<Task>) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
}

const priorityColors: Record<Priority, string> = {
  urgent: 'border-l-red-500 bg-red-50',
  high: 'border-l-orange-500 bg-orange-50',
  medium: 'border-l-blue-500 bg-white',
  low: 'border-l-gray-500 bg-gray-50',
};

const statusColors: Record<Status, string> = {
  inbox: 'text-gray-600',
  active: 'text-blue-600',
  completed: 'text-green-600 line-through',
  archived: 'text-gray-400',
};

const statusLabels: Record<Status, string> = {
  inbox: 'todo',
  active: 'active',
  completed: 'completed',
  archived: 'archived',
};

export const TaskCardOptimistic = memo(
  function TaskCardOptimistic({ task, onUpdate, onDelete }: TaskCardProps) {
    // Local optimistic state for immediate UI updates
    const [optimisticStatus, setOptimisticStatus] = useState<Status | null>(null);
    const [isUpdating, setIsUpdating] = useState(false);
    const { incrementCompleted, decrementCompleted } = useDailyStats();

    // Use optimistic status if available, otherwise use actual task status
    const displayStatus = optimisticStatus ?? task.status;

    const handleStatusToggle = useCallback(async () => {
      const wasCompleted = displayStatus === 'completed';
      const newStatus = wasCompleted ? 'active' : 'completed';

      // Apply optimistic update immediately
      setOptimisticStatus(newStatus);
      setIsUpdating(true);

      // Update daily stats optimistically
      if (wasCompleted) {
        decrementCompleted();
      } else {
        incrementCompleted();
      }

      try {
        // Call the update function immediately
        await Promise.resolve(onUpdate(task.id!, { status: newStatus }));

        // Clear optimistic state
        setOptimisticStatus(null);
      } catch (error) {
        // Revert on error
        console.error('Failed to update task:', error);
        setOptimisticStatus(null);

        // Revert daily stats
        if (wasCompleted) {
          incrementCompleted();
        } else {
          decrementCompleted();
        }
      } finally {
        setIsUpdating(false);
      }
    }, [displayStatus, task.id, onUpdate, incrementCompleted, decrementCompleted]);

    const formatDueDate = (dateString: string) => {
      const date = parseLocalDate(dateString);

      if (isToday(date)) return 'Today';
      if (isPast(date) && !isToday(date)) return `Overdue (${format(date, 'MMM d')})`;
      return format(date, 'MMM d, yyyy');
    };

    const isOverdue =
      task.due_date &&
      (() => {
        const date = parseLocalDate(task.due_date);
        return isPast(date) && !isToday(date) && displayStatus !== 'completed';
      })();

    return (
      <div
        className={`
        border-l-4 p-4 rounded-r-lg shadow-sm hover:shadow-md 
        transition-all duration-300 ease-out
        ${priorityColors[task.priority]} 
        ${isOverdue ? 'bg-red-100' : ''}
        ${displayStatus === 'completed' && isUpdating ? 'opacity-75' : 'opacity-100'}
      `}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-start space-x-3 flex-1">
            <label className="relative inline-flex items-center">
              <input
                type="checkbox"
                checked={displayStatus === 'completed'}
                onChange={handleStatusToggle}
                disabled={isUpdating}
                className="sr-only peer"
              />
              <div
                className={`
              mt-1 h-4 w-4 rounded border-2 flex items-center justify-center
              transition-all duration-150 ease-in-out cursor-pointer
              ${
                displayStatus === 'completed'
                  ? 'bg-blue-600 border-blue-600'
                  : 'bg-white border-gray-300 hover:border-gray-400'
              }
              ${isUpdating ? 'opacity-60' : ''}
              peer-focus:ring-2 peer-focus:ring-blue-500 peer-focus:ring-offset-1
            `}
              >
                {displayStatus === 'completed' && !isUpdating && (
                  <svg
                    className="w-3 h-3 text-white"
                    fill="none"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path d="M5 13l4 4L19 7"></path>
                  </svg>
                )}
                {isUpdating && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="h-3 w-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
              </div>
            </label>

            <div className="flex-1 min-w-0">
              <h3 className={`font-medium ${statusColors[displayStatus]}`}>{task.title}</h3>

              {task.description && (
                <p className="text-sm text-gray-600 mt-1 line-clamp-2">{task.description}</p>
              )}

              <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                {task.due_date && (
                  <span className={`${isOverdue ? 'text-red-600 font-medium' : ''}`}>
                    {formatDueDate(task.due_date)}
                  </span>
                )}

                <span className="capitalize">{task.priority} priority</span>

                <span className="capitalize">{statusLabels[displayStatus]}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center ml-4">
            <div className="relative group">
              <Button
                variant="danger"
                size="sm"
                onClick={() => onDelete(task.id!)}
                aria-label="Delete task permanently"
                disabled={isUpdating}
              >
                <span className="text-sm">×</span>
              </Button>
              <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-10">
                Delete task
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  },
  (prevProps, nextProps) => {
    // Custom comparison to prevent re-renders unless task actually changes
    return (
      prevProps.task.id === nextProps.task.id &&
      prevProps.task.status === nextProps.task.status &&
      prevProps.task.title === nextProps.task.title &&
      prevProps.task.priority === nextProps.task.priority &&
      prevProps.task.due_date === nextProps.task.due_date
    );
  }
);
