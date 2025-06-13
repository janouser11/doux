'use client'

import { useState, useEffect } from 'react'
import { AppLayout } from '@/components/layout/AppLayout'
import { ChatInterface } from '@/components/chat/ChatInterface'
import { TasksView } from '@/components/tasks/TasksView'
import { AuthForm } from '@/components/auth/AuthForm'
import { useTasks } from '@/hooks/useTasks'

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState(true) // Auth disabled for now
  const [isLoading, setIsLoading] = useState(false)
  const taskState = useTasks()
  
  // Authentication temporarily disabled for testing
  // useEffect(() => {
  //   checkAuth()
  // }, [])
  
  const checkAuth = async () => {
    try {
      const response = await fetch('/api/tasks?limit=1')
      setIsAuthenticated(response.ok)
    } catch (error) {
      console.error('Auth check error:', error)
      setIsAuthenticated(false)
    } finally {
      setIsLoading(false)
    }
  }
  
  const handleAuthenticated = () => {
    setIsAuthenticated(true)
  }
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-gray-300 dark:border-gray-600 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    )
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