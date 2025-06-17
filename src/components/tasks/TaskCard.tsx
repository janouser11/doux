'use client'

import { Task, Priority, Status } from '@/types'
import { format, isToday, isPast } from 'date-fns'
import { Button } from '@/components/ui/Button'
import { parseLocalDate } from '@/lib/date-utils'

interface TaskCardProps {
  task: Task
  onUpdate: (id: string, updates: Partial<Task>) => void
  onDelete: (id: string) => void
}

const priorityColors: Record<Priority, string> = {
  urgent: 'border-l-red-500 bg-red-50',
  high: 'border-l-orange-500 bg-orange-50',
  medium: 'border-l-blue-500 bg-white',
  low: 'border-l-gray-500 bg-gray-50',
}

const statusColors: Record<Status, string> = {
  inbox: 'text-gray-600',
  active: 'text-blue-600',
  completed: 'text-green-600 line-through',
  archived: 'text-gray-400',
}

const statusLabels: Record<Status, string> = {
  inbox: 'todo',
  active: 'active',
  completed: 'completed',
  archived: 'archived',
}

export function TaskCard({ task, onUpdate, onDelete }: TaskCardProps) {
  
  const handleStatusToggle = () => {
    const newStatus = task.status === 'completed' ? 'active' : 'completed'
    onUpdate(task.id!, { status: newStatus })
  }
  
  const formatDueDate = (dateString: string) => {
    const date = parseLocalDate(dateString)
    
    if (isToday(date)) return 'Today'
    if (isPast(date) && !isToday(date)) return `Overdue (${format(date, 'MMM d')})`
    return format(date, 'MMM d, yyyy')
  }
  
  const isOverdue = task.due_date && (() => {
    const date = parseLocalDate(task.due_date)
    return isPast(date) && !isToday(date) && task.status !== 'completed'
  })()
  
  return (
    <div
      className={`border-l-4 p-4 rounded-r-lg shadow-sm hover:shadow-md transition-shadow ${priorityColors[task.priority]} ${isOverdue ? 'bg-red-100' : ''}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3 flex-1">
          <input
            type="checkbox"
            checked={task.status === 'completed'}
            onChange={handleStatusToggle}
            className="mt-1 h-4 w-4 text-blue-600 rounded focus:ring-blue-500"
          />
          
          <div className="flex-1 min-w-0">
            <h3 className={`font-medium ${statusColors[task.status]}`}>
              {task.title}
            </h3>
            
            {task.description && (
              <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                {task.description}
              </p>
            )}
            
            <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
              {task.due_date && (
                <span className={`${isOverdue ? 'text-red-600 font-medium' : ''}`}>
                  {formatDueDate(task.due_date)}
                </span>
              )}
              
              <span className="capitalize">
                {task.priority} priority
              </span>
              
              <span className="capitalize">
                {statusLabels[task.status]}
              </span>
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
  )
}