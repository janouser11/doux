'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/Button'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt(): Promise<void>
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [showInstallPrompt, setShowInstallPrompt] = useState(false)
  const [isServiceWorkerReady, setIsServiceWorkerReady] = useState(false)

  useEffect(() => {
    // Monitor service worker readiness
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready.then(() => {
        console.log('Service worker is ready')
        setIsServiceWorkerReady(true)
      }).catch((error) => {
        console.error('Service worker ready promise rejected:', error)
      })

      // Also check if there's already an active service worker
      navigator.serviceWorker.getRegistration().then((registration) => {
        if (registration?.active) {
          console.log('Service worker already active')
          setIsServiceWorkerReady(true)
        }
      })
    }

    const handler = (e: Event) => {
      console.log('beforeinstallprompt event fired')
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault()
      // Save the event so it can be triggered later
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      
      // Only show install prompt after SW is ready
      if (isServiceWorkerReady) {
        setShowInstallPrompt(true)
      }
    }

    window.addEventListener('beforeinstallprompt', handler)

    // Check if the app is already installed
    if ('getInstalledRelatedApps' in navigator) {
      (navigator as any).getInstalledRelatedApps().then((relatedApps: any[]) => {
        if (relatedApps.length > 0) {
          console.log('App is already installed')
        }
      })
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handler)
    }
  }, [isServiceWorkerReady])

  // When service worker becomes ready, show prompt if we have a deferred event
  useEffect(() => {
    if (isServiceWorkerReady && deferredPrompt && !showInstallPrompt) {
      const dismissed = sessionStorage.getItem('pwa-install-dismissed')
      if (!dismissed) {
        console.log('Service worker ready, showing install prompt')
        setShowInstallPrompt(true)
      }
    }
  }, [isServiceWorkerReady, deferredPrompt, showInstallPrompt])

  const handleInstallClick = async () => {
    if (!deferredPrompt) {
      console.error('No deferred prompt available')
      return
    }

    try {
      // Show the install prompt
      await deferredPrompt.prompt()

      // Wait for the user to respond to the prompt
      const { outcome } = await deferredPrompt.userChoice

      if (outcome === 'accepted') {
        console.log('User accepted the install prompt')
        // Track successful installation
        localStorage.setItem('pwa-installed', 'true')
      } else {
        console.log('User dismissed the install prompt')
      }
    } catch (error) {
      console.error('Error showing install prompt:', error)
    }

    // Clear the deferredPrompt so it can only be used once
    setDeferredPrompt(null)
    setShowInstallPrompt(false)
  }

  const handleDismiss = () => {
    setShowInstallPrompt(false)
    // Remember dismissal for this session
    sessionStorage.setItem('pwa-install-dismissed', 'true')
  }

  // Don't show if already dismissed this session
  if (sessionStorage.getItem('pwa-install-dismissed')) {
    return null
  }

  // Don't show if app is already installed
  if (localStorage.getItem('pwa-installed')) {
    return null
  }

  // Only show if we have the prompt, it's ready to show, and SW is ready
  if (!showInstallPrompt || !deferredPrompt || !isServiceWorkerReady) {
    return null
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 bg-white border border-gray-200 rounded-lg shadow-lg p-4 z-50 md:max-w-sm md:left-auto">
      <div className="flex items-start gap-3">
        <div className="text-2xl">📱</div>
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 text-sm">
            Install Doux
          </h3>
          <p className="text-gray-600 text-xs mt-1">
            Add to your home screen for quick access
          </p>
        </div>
        <button
          onClick={handleDismiss}
          className="text-gray-400 hover:text-gray-600 text-lg leading-none"
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
      <div className="flex gap-2 mt-3">
        <Button
          onClick={handleInstallClick}
          size="sm"
          className="flex-1 text-xs"
        >
          Install
        </Button>
        <Button
          onClick={handleDismiss}
          variant="outline"
          size="sm"
          className="text-xs"
        >
          Not now
        </Button>
      </div>
    </div>
  )
}