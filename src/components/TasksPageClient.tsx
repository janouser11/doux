'use client'

/**
 * TasksPageClient - Client component for tasks page
 * Mobile/tablet dedicated view for task management
 * Desktop users are redirected to the main split view
 */

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Session } from 'next-auth'
import { AppLayout } from '@/components/layout/AppLayout'
import { TasksView } from '@/components/tasks/TasksView'
import { useTasks } from '@/hooks/useTasks'

interface TasksPageClientProps {
  session: Session
}

export function TasksPageClient({ session }: TasksPageClientProps) {
  const router = useRouter()
  const taskState = useTasks()

  // Redirect desktop users to the main page with split view
  useEffect(() => {
    const checkScreenSize = () => {
      if (window.innerWidth >= 1024) { // lg breakpoint
        router.push('/')
      }
    }

    checkScreenSize()
    window.addEventListener('resize', checkScreenSize)
    return () => window.removeEventListener('resize', checkScreenSize)
  }, [router])

  return (
    <AppLayout session={session}>
      {/* Full-width tasks view for mobile/tablet */}
      <div className="col-span-full h-full">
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