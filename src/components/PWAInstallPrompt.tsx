'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [isClient, setIsClient] = useState(false);

  // Set client flag after hydration
  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    // Listen for service worker ready event
    const handleSwReady = () => {
      console.log('SW ready event received, install prompt can be shown');
      // If we already have a deferred prompt, show it now
      if (deferredPrompt) {
        setShowInstallPrompt(true);
      }
    };

    // Listen for install prompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      console.log('beforeinstallprompt event fired');
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);

      // Show immediately if SW is already ready, otherwise wait for SW ready event
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then((reg) => {
          if (reg?.active) {
            console.log('SW already active, showing install prompt');
            setShowInstallPrompt(true);
          } else {
            console.log('SW not ready, waiting for sw-ready event');
          }
        });
      }
    };

    window.addEventListener('sw-ready', handleSwReady);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('sw-ready', handleSwReady);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, [deferredPrompt]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      console.log(`Install prompt ${outcome}`);

      if (outcome === 'accepted') {
        localStorage.setItem('pwa-installed', 'true');
      }
    } catch (error) {
      console.error('Install prompt failed:', error);
    }

    setDeferredPrompt(null);
    setShowInstallPrompt(false);
  };

  const handleDismiss = () => {
    setShowInstallPrompt(false);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('pwa-install-dismissed', 'true');
    }
  };

  // Only check storage after component has mounted on client
  if (isClient) {
    // Don't show if dismissed or already installed
    if (sessionStorage.getItem('pwa-install-dismissed') || localStorage.getItem('pwa-installed')) {
      return null;
    }
  }

  if (!showInstallPrompt || !deferredPrompt) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 bg-white border border-gray-200 rounded-lg shadow-lg p-4 z-50 md:max-w-sm md:left-auto">
      <div className="flex items-start gap-3">
        <div className="text-2xl">📱</div>
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 text-sm">Install Doux</h3>
          <p className="text-gray-600 text-xs mt-1">Add to your home screen for quick access</p>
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
        <Button onClick={handleInstallClick} size="sm" className="flex-1 text-xs">
          Install
        </Button>
        <Button onClick={handleDismiss} variant="outline" size="sm" className="text-xs">
          Not now
        </Button>
      </div>
    </div>
  );
}
