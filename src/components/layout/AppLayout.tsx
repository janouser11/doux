'use client'

/**
 * AppLayout - Main application layout component
 * Provides responsive layout with chat-first design and mobile tab navigation
 * Meets WCAG AAA accessibility standards
 */

import { useState, useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Session } from 'next-auth'
import { signOut } from 'next-auth/react'
import { MessageCircle, Quote, User } from 'lucide-react'
import { CreditDisplay } from '@/components/ui/CreditDisplay'
import { FeedbackModal } from '@/components/ui/FeedbackModal'
import { DailyInspiration } from '@/components/ui/DailyInspiration'
import { formatVersionForDisplay } from '@/lib/version-formatter'

interface AppLayoutProps {
  children: React.ReactNode
  session: Session
}

export function AppLayout({ children, session }: AppLayoutProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [currentTab, setCurrentTab] = useState<'chat' | 'tasks'>('chat')
  const [isMobile, setIsMobile] = useState(false)
  const [showFeedbackModal, setShowFeedbackModal] = useState(false)

  // Detect mobile/tablet breakpoint
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024) // lg breakpoint
    }
    
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Set current tab based on pathname
  useEffect(() => {
    if (pathname === '/tasks') {
      setCurrentTab('tasks')
    } else {
      setCurrentTab('chat')
    }
  }, [pathname])

  const handleTabChange = (tab: 'chat' | 'tasks') => {
    setCurrentTab(tab)
    
    // On desktop, stay on same route with split view
    // On mobile/tablet, navigate to dedicated routes
    if (isMobile) {
      if (tab === 'tasks') {
        router.push('/tasks')
      } else {
        router.push('/')
      }
    }
  }

  return (
    <div className="min-h-screen h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 flex flex-col overflow-hidden" style={{ lineHeight: '1.6' }}>
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-none xl:max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-12 xl:px-16">
          <div className="flex justify-between items-center h-16 lg:h-20 xl:h-24">
            <div className="flex items-center space-x-4 lg:space-x-6">
              <h1 className="text-xl lg:text-3xl xl:text-4xl font-bold text-gray-900 dark:text-gray-100">
                Doux
              </h1>
              <div className="flex items-center space-x-3 lg:space-x-4">
                <span className="px-2 py-1 text-xs font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 rounded-full">
                  {(() => {
                    // Get version from env var, or fallback to package.json version
                    let version = process.env.NEXT_PUBLIC_APP_VERSION
                    
                    // In development/test, fallback to package.json if env var not set
                    if (!version && (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test')) {
                      try {
                        // This will be replaced at build time with the actual version
                        version = require('../../../package.json').version
                      } catch {
                        version = '1.0.0'
                      }
                    } else if (!version) {
                      version = '1.0.0' // Final fallback
                    }
                    
                    return formatVersionForDisplay(version || '1.0.0', process.env.NODE_ENV || 'production')
                  })()}
                </span>
                {/* Removed separate DEV badge since version already shows Beta/Dev designation */}
              </div>
              
              {/* Gandhi Quote */}
              <div className="hidden md:block">
                <div className="text-center text-gray-400 italic text-sm ml-6 lg:ml-8 flex items-center gap-2">
                  <Quote className="w-5 h-5 text-indigo-400" />
                  <p>
                    &ldquo;The future depends on what you do today.&rdquo;
                    <span className="block text-xs mt-1 text-gray-500">— Mahatma Gandhi</span>
                  </p>
                </div>
              </div>
              
              {/* Gandhi Quote for Mobile */}
              <div className="md:hidden">
                <div className="text-center text-gray-400 italic text-sm ml-2 flex items-center gap-2">
                  <Quote className="w-4 h-4 text-indigo-400" />
                  <p>&ldquo;The future depends on what you do today.&rdquo;</p>
                </div>
              </div>
            </div>
            
            {/* User Info and Credits */}
            <div className="flex items-center space-x-4 lg:space-x-6">
              <CreditDisplay tenantId={session.user.tenant_id} />
              
              {/* Feedback Button */}
              <button
                onClick={() => setShowFeedbackModal(true)}
                className="p-3 lg:p-2 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
                title="Send Feedback"
                aria-label="Send Feedback"
              >
                <MessageCircle className="w-5 h-5" />
              </button>
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center overflow-hidden relative">
                  {session.user.image ? (
                    <>
                      <img
                        src={session.user.image}
                        alt={session.user.name || 'User'}
                        className="w-8 h-8 rounded-full object-cover"
                        onError={(e) => {
                          console.log('Avatar image failed to load:', session.user.image);
                          const target = e.target as HTMLImageElement;
                          target.style.display = 'none';
                          const fallbackDiv = target.parentElement?.querySelector('.avatar-fallback') as HTMLElement;
                          if (fallbackDiv) {
                            fallbackDiv.style.display = 'flex';
                          }
                        }}
                        onLoad={() => {
                          console.log('Avatar image loaded successfully:', session.user.image);
                        }}
                      />
                      <div 
                        className="avatar-fallback absolute inset-0 w-full h-full flex items-center justify-center"
                        style={{ display: 'none' }}
                      >
                        <User className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                      </div>
                    </>
                  ) : (
                    <User className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                  )}
                </div>
                <div className="hidden sm:flex flex-col">
                  <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                    {session.user.name}
                  </span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">
                    {session.user.email}
                  </span>
                </div>
                <button
                  onClick={() => signOut({ callbackUrl: '/auth/signin' })}
                  className="text-sm text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500 px-3 py-2 rounded"
                >
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile/Tablet Navigation */}
      {isMobile && (
        <nav 
          className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700"
          role="tablist"
          aria-label="Main navigation"
        >
          <div className="flex h-12 md:h-14">
            <button
              className={`flex-1 min-h-[44px] px-4 text-sm font-medium border-b-2 transition-colors focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 ${
                currentTab === 'chat'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700/50'
              }`}
              onClick={() => handleTabChange('chat')}
              role="tab"
              aria-selected={currentTab === 'chat'}
              aria-controls="chat-panel"
              id="chat-tab"
            >
              Chat
            </button>
            <button
              className={`flex-1 min-h-[44px] px-4 text-sm font-medium border-b-2 transition-colors focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-500 ${
                currentTab === 'tasks'
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700/50'
              }`}
              onClick={() => handleTabChange('tasks')}
              role="tab"
              aria-selected={currentTab === 'tasks'}
              aria-controls="tasks-panel"
              id="tasks-tab"
            >
              Tasks
            </button>
          </div>
        </nav>
      )}

      {/* Main Content */}
      <main className={`flex-1 overflow-hidden bg-gray-50 dark:bg-gray-900 ${
        isMobile 
          ? 'h-[calc(100vh-7rem)] md:h-[calc(100vh-7.5rem)]' 
          : 'h-[calc(100vh-4rem)] lg:h-[calc(100vh-5rem)] xl:h-[calc(100vh-6rem)]'
      }`}>
        <div className="h-full">
          {children}
          
          {/* Hidden Yoda Wisdom for Task Completion States */}
          <div className="hidden">
            <DailyInspiration type="completion" />
          </div>
        </div>
      </main>

      {/* Feedback Modal */}
      <FeedbackModal 
        isOpen={showFeedbackModal} 
        onClose={() => setShowFeedbackModal(false)} 
      />
    </div>
  )
}

// Export for backward compatibility
export default AppLayout