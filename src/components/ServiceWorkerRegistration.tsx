'use client'

import { useEffect } from 'react'

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      window.location.protocol === 'https:'
    ) {
      const registerServiceWorker = async () => {
        try {
          // Check if we already have a working service worker
          const existingRegistration = await navigator.serviceWorker.getRegistration()
          
          if (existingRegistration?.active) {
            console.log('SW already active:', existingRegistration.scope)
            return existingRegistration
          }

          // Register new service worker
          const registration = await navigator.serviceWorker.register('/sw.js', {
            scope: '/',
            updateViaCache: 'none'
          })
          
          console.log('SW registered:', registration.scope)
          
          // Wait for the service worker to become ready
          await navigator.serviceWorker.ready
          console.log('SW is ready and active')
          
          // Dispatch custom event when SW is ready for PWA install prompt
          window.dispatchEvent(new CustomEvent('sw-ready'))
          
          return registration
          
        } catch (error) {
          console.error('SW registration failed:', error)
          throw error
        }
      }

      registerServiceWorker()
    }
  }, [])

  return null
}