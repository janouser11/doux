'use client'

import { useState, useEffect } from 'react'
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react'

interface CreditStatus {
  current_usage: number
  limit: number
  remaining: number
  percentage_used: number
  warning_threshold: boolean
  limit_reached: boolean
}

interface CreditDisplayProps {
  tenantId: string
}

export function CreditDisplay({ tenantId }: CreditDisplayProps) {
  const [credits, setCredits] = useState<CreditStatus | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchCredits() {
      try {
        setIsLoading(true)
        const response = await fetch('/api/credits')
        
        if (!response.ok) {
          throw new Error('Failed to fetch credits')
        }
        
        const data = await response.json()
        setCredits(data)
        setError(null)
      } catch (err) {
        console.error('Error fetching credits:', err)
        setError('Unable to load credits')
        setCredits(null)
      } finally {
        setIsLoading(false)
      }
    }

    fetchCredits()
    
    // Refresh credits every 30 seconds
    const interval = setInterval(fetchCredits, 30000)
    return () => clearInterval(interval)
  }, [tenantId])

  if (isLoading) {
    return (
      <div className="flex items-center space-x-2">
        <div className="w-4 h-4 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin"></div>
        <span className="text-sm text-gray-500">Loading...</span>
      </div>
    )
  }

  if (error || !credits) {
    return (
      <div className="flex items-center space-x-2">
        <AlertTriangle className="w-4 h-4 text-red-500" />
        <span className="text-sm text-red-500">Credits unavailable</span>
      </div>
    )
  }

  const getStatusColor = () => {
    if (credits.limit_reached) return 'text-red-600 dark:text-red-400'
    if (credits.warning_threshold) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-green-600 dark:text-green-400'
  }

  const getStatusIcon = () => {
    if (credits.limit_reached) return <XCircle className="w-4 h-4" />
    if (credits.warning_threshold) return <AlertTriangle className="w-4 h-4" />
    return <CheckCircle className="w-4 h-4" />
  }

  return (
    <span className="bg-gray-700 px-3 py-1 rounded-full text-xs font-medium text-green-400">
      {credits.remaining}/{credits.limit} credits
    </span>
  )
}