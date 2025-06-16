'use client'

import { signIn, getSession } from 'next-auth/react'
import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

// Motivational quotes with Yoda always first for new visitors
const motivationalQuotes = [
  {
    text: "Do, or do not. There is no try.",
    author: "Yoda",
    short: "Do, or do not."
  },
  {
    text: "The future depends on what you do today.",
    author: "Mahatma Gandhi", 
    short: "The future depends on today."
  },
  {
    text: "Action is the foundational key to all success.",
    author: "Pablo Picasso",
    short: "Action is the key to success."
  },
  {
    text: "You don't have to be great to get started, but you have to get started to be great.",
    author: "Les Brown",
    short: "Get started to be great."
  },
  {
    text: "The way to get started is to quit talking and begin doing.",
    author: "Walt Disney",
    short: "Quit talking, begin doing."
  }
]

function getMotivationalQuote() {
  // Check if this is the first visit
  const hasVisited = localStorage.getItem('doux-has-visited')
  
  if (!hasVisited) {
    localStorage.setItem('doux-has-visited', 'true')
    return motivationalQuotes[0] // Always Yoda for first visit
  }
  
  // Random quote for return visits
  const randomIndex = Math.floor(Math.random() * motivationalQuotes.length)
  return motivationalQuotes[randomIndex]
}

function SignInForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [quote, setQuote] = useState<typeof motivationalQuotes[0] | null>(null)
  
  const callbackUrl = searchParams?.get('callbackUrl') || '/'
  const errorParam = searchParams?.get('error')

  useEffect(() => {
    // Set the motivational quote
    setQuote(getMotivationalQuote())
    
    // Check if user is already signed in
    getSession().then((session) => {
      if (session?.user?.tenant_id) {
        router.push(callbackUrl)
      }
    })

    // Handle error messages with friendly messaging
    if (errorParam) {
      switch (errorParam) {
        case 'no-tenant':
          setError('Account setup failed. Please try again.')
          break
        case 'Callback':
          setError('Connection issue. Please try again.')
          break
        case 'OAuthCallback':
          setError('Google sign-in unavailable. Check connection.')
          break
        default:
          setError('Sign-in cancelled. Ready when you are.')
      }
    }
  }, [router, callbackUrl, errorParam])

  const handleGoogleSignIn = async () => {
    try {
      setIsLoading(true)
      setError(null)
      
      const result = await signIn('google', {
        callbackUrl,
        redirect: false
      })

      if (result?.error) {
        setError('Try again')
      } else if (result?.ok) {
        // Check if session was created successfully
        const session = await getSession()
        if (session?.user?.tenant_id) {
          router.push(callbackUrl)
        } else {
          setError('Try again')
        }
      }
    } catch (error) {
      console.error('Sign in error:', error)
      setError('Try again')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8 max-w-screen-xl mx-auto">
      <div className="w-full max-w-md mx-auto">
        {/* Motivational Quote */}
        {quote && (
          <div className="text-center mb-8 opacity-60">
            <p className="text-sm italic hidden md:block">
              &ldquo;{quote.text}&rdquo; — {quote.author}
            </p>
            <p className="text-sm italic md:hidden">
              &ldquo;{quote.short}&rdquo;
            </p>
          </div>
        )}

        {/* Hero Section */}
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-5xl font-bold text-gray-900 mb-4 leading-tight">
            Task management that speaks your language
          </h1>
          <h2 className="text-xl md:text-2xl text-gray-700 mb-4">
            Just type what you need to do. We&apos;ll handle the rest.
          </h2>
          <p className="text-lg text-gray-600 hidden md:block">
            Stop fighting with forms and checkboxes. Start managing tasks the way you think.
          </p>
        </div>

        {/* Key Benefits */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:justify-center md:space-x-8 space-y-4 md:space-y-0">
            <div className="flex items-center text-gray-700 min-h-[48px]">
              <span className="text-lg mr-2">✨</span>
              <span className="text-base">Type naturally, organize instantly</span>
            </div>
            <div className="flex items-center text-gray-700 min-h-[48px]">
              <span className="text-lg mr-2">🎯</span>
              <span className="text-base">Smart scheduling without decisions</span>
            </div>
            <div className="flex items-center text-gray-700 min-h-[48px]">
              <span className="text-lg mr-2">🚀</span>
              <span className="text-base">From thought to task in seconds</span>
            </div>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 rounded-md bg-red-50 p-4">
            <div className="text-sm text-red-700 text-center">{error}</div>
          </div>
        )}

        {/* Call to Action Block */}
        <div className="space-y-4">
          <button
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="group relative w-full flex justify-center py-4 px-6 border border-transparent text-base font-medium rounded-lg text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 hover:scale-105 min-h-[48px]"
          >
            {isLoading ? (
              <div className="flex items-center">
                <div className="animate-spin -ml-1 mr-3 h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
                Signing in...
              </div>
            ) : (
              <div className="flex items-center">
                <div className="w-5 h-5 mr-3 bg-white rounded flex items-center justify-center">
                  <svg className="w-4 h-4" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                </div>
                Sign in with Google to start
              </div>
            )}
          </button>

          <div className="text-center">
            <p className="text-sm text-gray-600 mb-1">
              Free today • No credit card • 50 AI tasks daily
            </p>
            <p className="text-xs text-gray-500 hidden md:block">
              Your tasks stay private. We never share your data.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function LoadingFallback() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="animate-spin h-8 w-8 border-2 border-gray-300 border-t-blue-600 rounded-full"></div>
        </div>
        <p className="mt-4 text-center text-sm text-gray-600">Loading...</p>
      </div>
    </div>
  )
}

export default function SignInPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <SignInForm />
    </Suspense>
  )
}