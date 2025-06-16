'use client'

/**
 * TasksView - Simplified tasks display for the sidebar
 * Shows only the task list without chat interface
 */

import { useState, useEffect } from 'react'
import { format } from 'date-fns'
import { Task } from '@/types'
import { TaskList } from './TaskList'
import { ClipboardList } from 'lucide-react'

interface TasksViewProps {
  className?: string
  tasks?: Task[]
  isLoading?: boolean
  error?: string | null
  onRefresh?: () => void
  onUpdate?: (id: string, updates: Partial<Task>) => void
  onDelete?: (id: string) => void
}

export function TasksView({ 
  className = "", 
  tasks: propTasks, 
  isLoading: propIsLoading = false, 
  error: propError = null, 
  onRefresh,
  onUpdate,
  onDelete
}: TasksViewProps) {
  // Use prop data if provided, otherwise fetch locally
  const [localTasks, setLocalTasks] = useState<Task[]>([])
  const [localIsLoading, setLocalIsLoading] = useState(true)
  const [localError, setLocalError] = useState<string | null>(null)
  
  const tasks = propTasks ?? localTasks
  const isLoading = propIsLoading || localIsLoading
  const error = propError ?? localError
  
  const today = format(new Date(), 'EEEE, MMMM d')
  
  // Load tasks locally if no props provided
  useEffect(() => {
    if (!propTasks) {
      loadTasks()
    } else {
      setLocalIsLoading(false)
    }
  }, [propTasks])

  const loadTasks = async () => {
    try {
      setLocalIsLoading(true)
      setLocalError(null)
      const response = await fetch('/api/tasks')
      if (!response.ok) throw new Error('Failed to load tasks')
      
      const data = await response.json()
      setLocalTasks(data.tasks || [])
    } catch (error) {
      console.error('Error loading tasks:', error)
      setLocalError('Failed to load tasks')
    } finally {
      setLocalIsLoading(false)
    }
  }

  const handleRefresh = () => {
    if (onRefresh) {
      onRefresh()
    } else {
      loadTasks()
    }
  }

  const handleUpdate = async (id: string, updates: Partial<Task>) => {
    try {
      // Optimistically update UI
      if (onUpdate) {
        onUpdate(id, updates)
      }
      
      // Make API call
      const response = await fetch(`/api/task/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      })

      if (!response.ok) {
        throw new Error('Failed to update task')
      }
      
      // Refresh data to ensure consistency
      handleRefresh()
    } catch (error) {
      console.error('Error updating task:', error)
      // Revert optimistic update by refreshing
      handleRefresh()
    }
  }

  const handleDelete = async (id: string) => {
    try {
      // Optimistically remove from UI
      if (onDelete) {
        onDelete(id)
      }
      
      // Make API call
      const response = await fetch(`/api/task/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('Failed to delete task')
      }
      
      // Refresh data to ensure consistency
      handleRefresh()
    } catch (error) {
      console.error('Error deleting task:', error)
      // Revert optimistic update by refreshing
      handleRefresh()
    }
  }

  const activeTasks = tasks.filter(task => task.status !== 'completed' && task.status !== 'archived')
  const completedToday = tasks.filter(task => task.status === 'completed')

  return (
    <div className={`bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm ${className}`} style={{ height: 'calc(100vh - 140px)' }}>
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 rounded-t-lg">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
          <ClipboardList className="w-5 h-5" />
          Your Tasks
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
          {today}
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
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
          <div className="text-center py-12">
            <ClipboardList className="w-16 h-16 mb-4 mx-auto text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
              No tasks yet
            </h3>
            <p className="text-gray-600 dark:text-gray-400 text-sm max-w-sm mx-auto">
              Use the chat to create your first task. Try saying &quot;Create a task to buy groceries&quot;
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Active Tasks */}
            {activeTasks.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-3 flex items-center">
                  <span className="w-2 h-2 bg-blue-500 rounded-full mr-2"></span>
                  Active Tasks ({activeTasks.length})
                </h3>
                <TaskList 
                  tasks={activeTasks} 
                  onUpdate={handleUpdate} 
                  onDelete={handleDelete} 
                />
              </div>
            )}

            {/* Completed Tasks */}
            {completedToday.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-3 flex items-center">
                  <span className="w-2 h-2 bg-green-500 rounded-full mr-2"></span>
                  Completed Today ({completedToday.length})
                </h3>
                <TaskList 
                  tasks={completedToday} 
                  onUpdate={handleUpdate} 
                  onDelete={handleDelete} 
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default TasksView