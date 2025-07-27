'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle, ArrowRight, Loader2, AlertCircle, RefreshCw } from 'lucide-react';
import { VerifyCheckoutResponse } from '@/types';

type VerificationStatus = 'verifying' | 'success' | 'error' | 'pending';

function BillingSuccessContent() {
  const [status, setStatus] = useState<VerificationStatus>('verifying');
  const [message, setMessage] = useState<string>('Verifying your payment...');
  const [subscriptionId, setSubscriptionId] = useState<string | null>(null);
  const searchParams = useSearchParams();

  useEffect(() => {
    // Check subscription status after checkout
    checkSubscriptionStatus();
  }, []);

  const checkSubscriptionStatus = async () => {
    try {
      // First check if we have a stored checkout ID
      const statusResponse = await fetch('/api/billing/status');
      const statusData = await statusResponse.json();

      // If already has active subscription, show success
      if (statusData.status === 'active') {
        setStatus('success');
        setMessage('Your subscription is now active! You have access to all Pro features.');
        setSubscriptionId(statusData.subscriptionId);
        return;
      }

      // Give Lemon Squeezy a moment to process the payment
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Check a few times for the subscription to be activated
      let attempts = 0;
      const maxAttempts = 5;

      const checkInterval = setInterval(async () => {
        attempts++;

        const retryResponse = await fetch('/api/billing/status');
        const retryData = await retryResponse.json();

        if (retryData.status === 'active') {
          clearInterval(checkInterval);
          setStatus('success');
          setMessage('Your subscription is now active! You have access to all Pro features.');
          setSubscriptionId(retryData.subscriptionId);
        } else if (attempts >= maxAttempts) {
          clearInterval(checkInterval);
          setStatus('pending');
          setMessage(
            'Your payment is being processed. This may take a few minutes. Please check back later or contact support if the issue persists.'
          );
        }
      }, 3000); // Check every 3 seconds
    } catch (error) {
      console.error('Error checking subscription status:', error);
      setStatus('error');
      setMessage('Unable to verify payment. Please try again or contact support.');
    }
  };

  const handleRetry = () => {
    setStatus('verifying');
    setMessage('Checking your subscription status...');
    checkSubscriptionStatus();
  };

  if (status === 'verifying') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md space-y-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-100">
            <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-gray-900">Verifying Payment</h2>
            <p className="mt-2 text-sm text-gray-600">
              Please wait while we confirm your subscription...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
              <CheckCircle className="h-10 w-10 text-green-600" />
            </div>

            <h2 className="mt-6 text-3xl font-bold tracking-tight text-gray-900">
              Welcome to Doux Pro!
            </h2>

            <p className="mt-2 text-sm text-gray-600">{message}</p>
          </div>

          <div className="rounded-lg bg-white p-6 shadow">
            <h3 className="text-lg font-medium text-gray-900">What&apos;s next?</h3>

            <ul className="mt-4 space-y-3 text-sm text-gray-600">
              <li className="flex items-start">
                <CheckCircle className="mr-2 h-5 w-5 flex-shrink-0 text-green-500" />
                <span>Unlimited AI-powered task management</span>
              </li>
              <li className="flex items-start">
                <CheckCircle className="mr-2 h-5 w-5 flex-shrink-0 text-green-500" />
                <span>Priority support for all your questions</span>
              </li>
              <li className="flex items-start">
                <CheckCircle className="mr-2 h-5 w-5 flex-shrink-0 text-green-500" />
                <span>Advanced productivity analytics</span>
              </li>
            </ul>

            <div className="mt-6">
              <Link
                href="/"
                className="inline-flex w-full items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                Go to Dashboard
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </div>
          </div>

          {subscriptionId && (
            <div className="rounded-lg bg-gray-50 p-4">
              <h4 className="text-sm font-medium text-gray-700">Subscription Details</h4>
              <p className="mt-1 text-xs text-gray-500">ID: {subscriptionId}</p>
            </div>
          )}

          <p className="text-center text-xs text-gray-500">
            You can manage your subscription anytime from your account settings.
          </p>
        </div>
      </div>
    );
  }

  if (status === 'pending') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8">
        <div className="w-full max-w-md space-y-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-yellow-100">
            <RefreshCw className="h-10 w-10 text-yellow-600" />
          </div>

          <div>
            <h2 className="text-2xl font-bold tracking-tight text-gray-900">Payment Pending</h2>
            <p className="mt-2 text-sm text-gray-600">{message}</p>
          </div>

          <div className="space-y-4">
            <button
              onClick={handleRetry}
              className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Check Again
            </button>

            <div className="text-center">
              <Link href="/" className="text-sm text-gray-500 hover:text-gray-700">
                Return to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
          <AlertCircle className="h-10 w-10 text-red-600" />
        </div>

        <div>
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">
            Payment Verification Failed
          </h2>
          <p className="mt-2 text-sm text-gray-600">{message}</p>
        </div>

        <div className="space-y-4">
          <button
            onClick={handleRetry}
            className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </button>

          <div className="text-center">
            <Link href="/billing" className="text-sm text-blue-600 hover:text-blue-500">
              Back to Billing
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BillingSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12 sm:px-6 lg:px-8">
          <div className="w-full max-w-md space-y-8 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-100">
              <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
            </div>
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-gray-900">Loading...</h2>
              <p className="mt-2 text-sm text-gray-600">Please wait while we load the page...</p>
            </div>
          </div>
        </div>
      }
    >
      <BillingSuccessContent />
    </Suspense>
  );
}
