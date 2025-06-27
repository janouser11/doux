'use client';

import { Task } from '@/types';
import { TaskCardOptimistic } from './TaskCardOptimistic';
import { useState, useMemo, memo, useCallback } from 'react';
import { isToday, isPast } from 'date-fns';
import {
  Target,
  AlertTriangle,
  Flame,
  TrendingUp,
  Folder,
  FolderOpen,
  PartyPopper,
} from 'lucide-react';
import { parseLocalDate } from '@/lib/date-utils';

interface TaskListProps {
  tasks: Task[];
  onUpdate: (id: string, updates: Partial<Task>) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
  showCompleted?: boolean;
  showAllDoneMessage?: boolean;
}

export const TaskList = memo(function TaskList({
  tasks,
  onUpdate,
  onDelete,
  showCompleted = false,
  showAllDoneMessage = true,
}: TaskListProps) {
  const [completedExpanded, setCompletedExpanded] = useState(false);

  const toggleCompletedExpanded = useCallback(() => {
    setCompletedExpanded((prev) => !prev);
  }, []);

  const groupedTasks = useMemo(() => {
    const groups = {
      overdue: [] as Task[],
      urgent: [] as Task[],
      high: [] as Task[],
      normal: [] as Task[],
      completed: [] as Task[],
    };

    tasks.forEach((task) => {
      if (task.status === 'completed') {
        groups.completed.push(task);
      } else if (
        task.due_date &&
        isPast(parseLocalDate(task.due_date)) &&
        !isToday(parseLocalDate(task.due_date))
      ) {
        groups.overdue.push(task);
      } else if (task.priority === 'urgent') {
        groups.urgent.push(task);
      } else if (task.priority === 'high') {
        groups.high.push(task);
      } else {
        groups.normal.push(task);
      }
    });

    return groups;
  }, [tasks]);

  const activeTasks = [
    ...groupedTasks.overdue,
    ...groupedTasks.urgent,
    ...groupedTasks.high,
    ...groupedTasks.normal,
  ];

  if (tasks.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        <Target className="w-16 h-16 mb-4 mx-auto text-gray-400" />
        <p className="text-lg">No tasks yet</p>
        <p className="text-sm">Start by creating your first task!</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Overdue Section */}
      {groupedTasks.overdue.length > 0 && (
        <section>
          <div className="bg-red-100 border border-red-200 rounded-lg p-3 mb-4">
            <h2 className="text-red-800 font-semibold flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Overdue ({groupedTasks.overdue.length})
            </h2>
          </div>
          <div className="space-y-3">
            {groupedTasks.overdue.map((task) => (
              <div key={task.id} className="transition-all duration-500">
                <TaskCardOptimistic task={task} onUpdate={onUpdate} onDelete={onDelete} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Urgent Section */}
      {groupedTasks.urgent.length > 0 && (
        <section>
          <h2 className="text-red-700 font-semibold mb-3 flex items-center gap-2">
            <Flame className="w-5 h-5" />
            Urgent ({groupedTasks.urgent.length})
          </h2>
          <div className="space-y-3">
            {groupedTasks.urgent.map((task) => (
              <div key={task.id} className="transition-all duration-500">
                <TaskCardOptimistic task={task} onUpdate={onUpdate} onDelete={onDelete} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* High Priority Section */}
      {groupedTasks.high.length > 0 && (
        <section>
          <h2 className="text-orange-700 font-semibold mb-3 flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            High Priority ({groupedTasks.high.length})
          </h2>
          <div className="space-y-3">
            {groupedTasks.high.map((task) => (
              <div key={task.id} className="transition-all duration-500">
                <TaskCardOptimistic task={task} onUpdate={onUpdate} onDelete={onDelete} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Normal Tasks Section */}
      {groupedTasks.normal.length > 0 && (
        <section>
          <h2 className="text-gray-400 font-semibold mb-3 flex items-center">
            Tasks ({groupedTasks.normal.length})
          </h2>
          <div className="space-y-3">
            {groupedTasks.normal.map((task) => (
              <div key={task.id} className="transition-all duration-500">
                <TaskCardOptimistic task={task} onUpdate={onUpdate} onDelete={onDelete} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Completed Section */}
      {showCompleted && groupedTasks.completed.length > 0 && (
        <section>
          <button
            onClick={toggleCompletedExpanded}
            className="text-green-700 font-semibold mb-3 flex items-center gap-2 hover:text-green-800 transition-colors"
          >
            {completedExpanded ? (
              <FolderOpen className="w-5 h-5" />
            ) : (
              <Folder className="w-5 h-5" />
            )}
            Completed ({groupedTasks.completed.length})
          </button>

          {completedExpanded && (
            <div className="space-y-3 opacity-75">
              {groupedTasks.completed.map((task) => (
                <div key={task.id} className="transition-all duration-500">
                  <TaskCardOptimistic task={task} onUpdate={onUpdate} onDelete={onDelete} />
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {showAllDoneMessage && activeTasks.length === 0 && groupedTasks.completed.length > 0 && (
        <div className="text-center py-8 text-green-600">
          <PartyPopper className="w-16 h-16 mb-4 mx-auto" />
          <p className="text-lg font-semibold">All done!</p>
          <p className="text-sm">You&apos;ve completed all your tasks.</p>
        </div>
      )}
    </div>
  );
});
