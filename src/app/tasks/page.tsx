'use client'

/**
 * Tasks page - Mobile/tablet dedicated view for task management
 * Desktop users are redirected to the main split view
 */

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { AppLayout } from '@/components/layout/AppLayout'
import { TasksView } from '@/components/tasks/TasksView'

export default function TasksPage() {
  const router = useRouter()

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
    <AppLayout>
      {/* Full-width tasks view for mobile/tablet */}
      <div className="col-span-full h-full">
        <TasksView />
      </div>
    </AppLayout>
  )
}