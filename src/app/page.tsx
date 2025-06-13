'use client'

import { useState, useEffect } from 'react'
import { AuthForm } from '@/components/auth/AuthForm'
import { TodayView } from '@/components/tasks/TodayView'

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  
  useEffect(() => {
    // Check if user is already authenticated
    checkAuth()
  }, [])
  
  const checkAuth = async () => {
    console.log('Checking authentication...')
    try {
      const response = await fetch('/api/tasks?limit=1')
      console.log('Auth check response:', response.status, response.ok)
      setIsAuthenticated(response.ok)
    } catch (error) {
      console.error('Auth check error:', error)
      setIsAuthenticated(false)
    } finally {
      console.log('Setting loading to false')
      setIsLoading(false)
    }
  }
  
  const handleAuthenticated = () => {
    setIsAuthenticated(true)
  }
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-gray-300 border-t-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }
  
  if (!isAuthenticated) {
    return <AuthForm onAuthenticated={handleAuthenticated} />
  }
  
  return <TodayView />
}