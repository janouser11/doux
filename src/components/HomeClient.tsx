'use client'

import { AppLayout } from '@/components/layout/AppLayout'
import { ChatInterface } from '@/components/chat/ChatInterface'
import { TasksView } from '@/components/tasks/TasksView'
import { PWAInstallPrompt } from '@/components/PWAInstallPrompt'
import { OfflineIndicator } from '@/components/OfflineIndicator'
import { useTasks } from '@/hooks/useTasks'
import { Session } from 'next-auth'

interface HomeClientProps {
  session: Session
}

export function HomeClient({ session }: HomeClientProps) {
  const taskState = useTasks()
  
  return (
    <>
      <OfflineIndicator />
      <AppLayout session={session}>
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
            onUpdate={taskState.updateTask}
            onDelete={taskState.removeTask}
          />
        </div>
        
        {/* PWA Install Prompt */}
        <PWAInstallPrompt />
      </AppLayout>
    </>
  )
}