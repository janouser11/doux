'use client'

import { useEffect } from 'react'
import { Button } from '@/components/ui/Button'

interface TasksErrorPageProps {
  error: Error & { digest?: string }
  reset: () => void
}

export default function TasksErrorPage({ error, reset }: TasksErrorPageProps) {
  useEffect(() => {
    console.error('Tasks page error:', error)
  }, [error])

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-8 text-center">
        <div className="space-y-4">
          <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
            <svg 
              className="w-8 h-8 text-red-600" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002 2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" 
              />
            </svg>
          </div>
          
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-gray-900">
              Tasks Error
            </h1>
            <p className="text-gray-600">
              We couldn&apos;t load your tasks. This might be a temporary issue.
            </p>
          </div>
          
          {process.env.NODE_ENV === 'development' && (
            <details className="text-left bg-red-50 p-4 rounded-lg border border-red-200">
              <summary className="font-medium text-red-800 cursor-pointer">
                Error Details (Development)
              </summary>
              <pre className="mt-2 text-sm text-red-700 whitespace-pre-wrap break-words">
                {error.message}
                {error.stack && `\n\n${error.stack}`}
              </pre>
            </details>
          )}
        </div>
        
        <div className="space-y-3">
          <Button 
            onClick={reset}
            className="w-full"
          >
            Retry loading tasks
          </Button>
          
          <Button 
            variant="outline"
            onClick={() => window.location.href = '/'}
            className="w-full"
          >
            Go to chat
          </Button>
          
          <p className="text-sm text-gray-500">
            Your data is safe. Try refreshing the page or contact support if the issue persists.
          </p>
        </div>
      </div>
    </div>
  )
}