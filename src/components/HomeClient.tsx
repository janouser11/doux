'use client'

import { useState } from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { ChatInterface } from '@/components/chat/ChatInterface'
import { TasksView } from '@/components/tasks/TasksView'
import { AuthForm } from '@/components/auth/AuthForm'
import { useTasks } from '@/hooks/useTasks'

interface HomeClientProps {
  initialAuth: boolean
}

export function HomeClient({ initialAuth }: HomeClientProps) {
  const [isAuthenticated, setIsAuthenticated] = useState(initialAuth)
  const taskState = useTasks()
  
  const handleAuthenticated = () => {
    setIsAuthenticated(true)
  }
  
  if (!isAuthenticated) {
    return <AuthForm onAuthenticated={handleAuthenticated} />
  }
  
  return (
    <AppLayout>
      {/* Chat Column - Primary on mobile, left on desktop */}
      <div className="lg:col-span-3">
        <ChatInterface 
          onTaskOperation={taskState.refreshTasks}
        />
      </div>
      
      {/* Tasks Column - Hidden on mobile unless /tasks route, right on desktop */}
      <div className="hidden lg:block lg:col-span-2 h-full">
        <TasksView 
          tasks={taskState.tasks}
          isLoading={taskState.isLoading}
          error={taskState.error}
          onRefresh={taskState.refreshTasks}
        />
      </div>
    </AppLayout>
  )
}