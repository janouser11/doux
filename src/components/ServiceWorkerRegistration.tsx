'use client'

import { useEffect } from 'react'

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      window.location.protocol === 'https:'
    ) {
      // Clean up any existing service workers first
      const cleanupAndRegister = async () => {
        try {
          // Get all existing registrations
          const registrations = await navigator.serviceWorker.getRegistrations()
          
          // Unregister all existing service workers
          for (const registration of registrations) {
            console.log('Unregistering existing SW:', registration.scope)
            await registration.unregister()
          }
          
          // Clear all caches to ensure clean state
          if ('caches' in window) {
            const cacheNames = await caches.keys()
            await Promise.all(
              cacheNames.map(cacheName => {
                console.log('Deleting cache:', cacheName)
                return caches.delete(cacheName)
              })
            )
          }
          
          // Register new service worker with updateViaCache: 'none' to prevent stale SW
          const registration = await navigator.serviceWorker.register('/sw.js', {
            scope: '/',
            updateViaCache: 'none'
          })
          
          console.log('SW registered:', registration)
          
          // Monitor all state changes
          const logStateChange = (state: string, worker: ServiceWorker | null) => {
            console.log(`SW state changed to: ${state}`, {
              scriptURL: worker?.scriptURL,
              state: worker?.state
            })
          }
          
          // Handle initial state
          if (registration.installing) {
            logStateChange('installing', registration.installing)
            monitorWorker(registration.installing, registration)
          } else if (registration.waiting) {
            logStateChange('waiting', registration.waiting)
            monitorWorker(registration.waiting, registration)
          } else if (registration.active) {
            logStateChange('active', registration.active)
          }
          
          // Handle updates
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing
            console.log('SW update found')
            
            if (newWorker) {
              logStateChange('installing (update)', newWorker)
              monitorWorker(newWorker, registration)
            }
          })
          
          // Function to monitor worker state changes
          function monitorWorker(worker: ServiceWorker, reg: ServiceWorkerRegistration) {
            worker.addEventListener('statechange', () => {
              logStateChange(worker.state, worker)
              
              // Handle different states
              switch (worker.state) {
                case 'installed':
                  if (navigator.serviceWorker.controller) {
                    // New content available
                    console.log('New content available, notifying user...')
                    // Don't force refresh, let user decide
                  } else {
                    // Content cached for offline use
                    console.log('Content cached for offline use')
                  }
                  break
                  
                case 'activated':
                  console.log('SW activated and ready')
                  // SW is fully ready, PWA install prompt can be shown
                  break
                  
                case 'redundant':
                  console.error('SW became redundant - this indicates a registration error')
                  // Attempt recovery
                  setTimeout(() => {
                    console.log('Attempting SW recovery...')
                    cleanupAndRegister()
                  }, 5000)
                  break
              }
            })
          }
          
          // Check for updates periodically
          setInterval(() => {
            registration.update().catch(err => {
              console.error('SW update check failed:', err)
            })
          }, 60000) // Check every minute
          
        } catch (error) {
          console.error('SW registration failed:', error)
          // Retry after delay
          setTimeout(() => {
            console.log('Retrying SW registration...')
            cleanupAndRegister()
          }, 10000)
        }
      }
      
      // Start the registration process
      cleanupAndRegister()
    }
  }, [])

  return null // This component doesn't render anything
}