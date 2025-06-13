'use client'

import { Task, Priority, Status } from '@/types'
import { format, isToday, isPast } from 'date-fns'
import { Button } from '@/components/ui/Button'
import { useState } from 'react'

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

export function TaskCard({ task, onUpdate, onDelete }: TaskCardProps) {
  const [showActions, setShowActions] = useState(false)
  
  const handleStatusToggle = () => {
    const newStatus = task.status === 'completed' ? 'active' : 'completed'
    onUpdate(task.id!, { status: newStatus })
  }
  
  const formatDueDate = (dateString: string) => {
    const date = new Date(dateString)
    if (isToday(date)) return 'Today'
    if (isPast(date)) return `Overdue (${format(date, 'MMM d')})`
    return format(date, 'MMM d, yyyy')
  }
  
  const isOverdue = task.due_date && isPast(new Date(task.due_date)) && task.status !== 'completed'
  
  return (
    <div
      className={`border-l-4 p-4 rounded-r-lg shadow-sm hover:shadow-md transition-shadow ${priorityColors[task.priority]} ${isOverdue ? 'bg-red-100' : ''}`}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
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
                {task.status}
              </span>
            </div>
          </div>
        </div>
        
        {showActions && (
          <div className="flex items-center space-x-2 ml-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onUpdate(task.id!, { 
                priority: task.priority === 'urgent' ? 'high' : 'urgent' 
              })}
              title="Toggle priority"
            >
              {task.priority === 'urgent' ? '⬇️' : '⬆️'}
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onUpdate(task.id!, { 
                status: task.status === 'active' ? 'inbox' : 'active' 
              })}
              title="Toggle status"
            >
              {task.status === 'active' ? '📥' : '🏃'}
            </Button>
            
            <Button
              variant="danger"
              size="sm"
              onClick={() => onDelete(task.id!)}
              title="Delete task"
            >
              🗑️
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}