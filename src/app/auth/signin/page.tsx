'use client'

import { signIn, getSession } from 'next-auth/react'
import { useEffect, useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Sparkles, Target, Rocket, Quote } from 'lucide-react'
import Image from 'next/image'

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
    <main className="min-h-screen bg-gradient-to-b from-white to-gray-50 text-gray-900">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-20 sm:py-24 text-center">
        {/* Motivational Quote */}
        <div className="text-center text-gray-400 italic text-sm mb-6 flex flex-col items-center gap-2">
          <Quote className="w-5 h-5 text-indigo-400" />
          <p>
            &ldquo;The future depends on what you do today.&rdquo;
            <span className="block text-xs mt-1 text-gray-500">— Mahatma Gandhi</span>
          </p>
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight mb-4">
          Task management that <span className="text-indigo-600">speaks your language</span>
        </h1>

        <p className="text-base sm:text-lg text-gray-600 mb-6 sm:mb-8">
          Just type what you need to do. We&apos;ll handle the rest.
        </p>

        <p className="text-sm sm:text-md text-gray-500 max-w-xl mx-auto mb-12 sm:mb-16">
          Stop fighting with forms and checkboxes. Start managing tasks the way you think.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8 mb-16 sm:mb-20">
          <div className="flex flex-col items-center text-center">
            <Sparkles className="w-10 h-10 text-indigo-500 mb-3" />
            <h3 className="font-semibold text-lg">Type naturally, organize instantly</h3>
            <p className="text-sm text-gray-500 mt-2">
              Let your thoughts turn into action with zero friction.
            </p>
          </div>

          <div className="flex flex-col items-center text-center">
            <Target className="w-10 h-10 text-green-500 mb-3" />
            <h3 className="font-semibold text-lg">Smart scheduling without decisions</h3>
            <p className="text-sm text-gray-500 mt-2">
              Let our AI organize your day so you can stay in flow.
            </p>
          </div>

          <div className="flex flex-col items-center text-center">
            <Rocket className="w-10 h-10 text-purple-500 mb-3" />
            <h3 className="font-semibold text-lg">From thought to task in seconds</h3>
            <p className="text-sm text-gray-500 mt-2">
              Capture, schedule, and execute ideas instantly.
            </p>
          </div>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 rounded-md bg-red-50 p-4">
            <div className="text-sm text-red-700 text-center">{error}</div>
          </div>
        )}

        <Button 
          onClick={handleGoogleSignIn}
          disabled={isLoading}
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-base sm:text-lg px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl shadow-lg transition inline-flex items-center"
        >
          {isLoading ? (
            <>
              <div className="animate-spin -ml-1 mr-3 h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
              Signing in...
            </>
          ) : (
            <>
              <Image
                src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                alt="Google logo"
                width={20}
                height={20}
                className="mr-3"
              />
              Sign in with Google to start
            </>
          )}
        </Button>

        <p className="text-xs text-gray-400 mt-4">
          Free today • No credit card • 50 AI tasks daily
          <br />
          Your tasks stay private. We never share your data.
        </p>
      </div>
    </main>
  )
}

function LoadingFallback() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-white to-gray-50 text-gray-900">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-20 sm:py-24 text-center">
        <div className="flex justify-center">
          <div className="animate-spin h-12 w-12 border-4 border-gray-300 border-t-indigo-600 rounded-full"></div>
        </div>
        <p className="mt-6 text-center text-base text-gray-600">Loading...</p>
      </div>
    </main>
  )
}

export default function SignInPage() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <SignInForm />
    </Suspense>
  )
}