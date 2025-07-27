'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { BillingStatus } from '@/components/BillingStatus';
import { useCreditStore } from '@/stores/creditStore';

export default function BillingPage() {
  const router = useRouter();
  const { creditStatus } = useCreditStore();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header - matching upgrade page style */}
      <header className="bg-white dark:bg-gray-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>Back</span>
            </button>
            <div className="text-sm text-gray-500 dark:text-gray-400">
              Currently: {creditStatus?.subscription_tier === 'pro' ? 'Pro' : 'Free'} Plan
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Billing & Subscription
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Manage your Doux Pro subscription and billing information.
          </p>
        </div>

        <BillingStatus />
      </div>
    </div>
  );
}
