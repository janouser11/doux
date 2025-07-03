'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CreditCard,
  Calendar,
  TrendingUp,
  AlertCircle,
  Check,
  ArrowLeft,
  Receipt,
  RefreshCw,
  X,
} from 'lucide-react';
import { useCreditStore } from '@/stores/creditStore';

interface SubscriptionInfo {
  subscription: {
    tier: 'free' | 'pro';
    status: string | null;
    dailyLimit: number;
    creditsUsed: number;
    creditsRemaining: number;
    resetAt: string | null;
    renewsAt: string | null;
    expiresAt: string | null;
    subscriptionId: string | null;
    customerId: string | null;
  };
  paymentMethod: {
    cardBrand: string;
    cardLastFour: string;
  } | null;
  canUseAI: boolean;
}

interface Invoice {
  id: string;
  amount: number;
  currency: string;
  status: string;
  created_at: string;
  invoice_url: string;
}

function BillingPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [subscriptionInfo, setSubscriptionInfo] = useState<SubscriptionInfo | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { fetchCreditStatus } = useCreditStore();

  useEffect(() => {
    fetchSubscriptionInfo();
    fetchInvoices();

    // Check if user just upgraded
    if (searchParams.get('upgraded') === 'true') {
      // Show success message and refresh immediately
      fetchCreditStatus();
      // Also refresh after a delay to catch any webhook updates
      setTimeout(() => {
        fetchCreditStatus();
        fetchSubscriptionInfo();
      }, 3000);
    }
  }, [searchParams, fetchCreditStatus]);

  const fetchSubscriptionInfo = async () => {
    try {
      const response = await fetch('/api/subscription/status');
      if (response.ok) {
        const data = await response.json();
        console.log('Subscription info:', data);
        setSubscriptionInfo(data);
      }
    } catch (error) {
      console.error('Failed to fetch subscription info:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchInvoices = async () => {
    try {
      const response = await fetch('/api/subscription/invoices');
      if (response.ok) {
        const data = await response.json();
        setInvoices(data.invoices || []);
      }
    } catch (error) {
      console.error('Failed to fetch invoices:', error);
    }
  };

  const handleCancelSubscription = async () => {
    setCancelling(true);
    try {
      const response = await fetch('/api/subscription/cancel', {
        method: 'POST',
      });

      if (response.ok) {
        // Refresh subscription info
        await fetchSubscriptionInfo();
        await fetchCreditStatus();
        setShowCancelModal(false);
      } else {
        console.error('Failed to cancel subscription');
      }
    } catch (error) {
      console.error('Error cancelling subscription:', error);
    } finally {
      setCancelling(false);
    }
  };

  const handleUpdatePaymentMethod = async () => {
    try {
      const response = await fetch('/api/subscription/update-payment', {
        method: 'POST',
      });

      if (response.ok) {
        const { updateUrl } = await response.json();
        window.location.href = updateUrl;
      }
    } catch (error) {
      console.error('Failed to get payment update URL:', error);
    }
  };

  const handleRefreshSubscription = async () => {
    setRefreshing(true);
    try {
      await fetchSubscriptionInfo();
      await fetchCreditStatus();
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const isPro = subscriptionInfo?.subscription.tier === 'pro';
  const isActive = subscriptionInfo?.subscription.status === 'active';
  const willCancel = subscriptionInfo?.subscription.status === 'cancelled';

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.push('/')}
            className="mb-4 flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Tasks
          </button>

          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
              Billing & Subscription
            </h1>
            <button
              onClick={handleRefreshSubscription}
              disabled={refreshing}
              className="p-2 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
            >
              <RefreshCw className={`w-5 h-5 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Success Message */}
        {searchParams.get('upgraded') === 'true' && (
          <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg flex items-center gap-3">
            <Check className="w-5 h-5 text-green-600 dark:text-green-400" />
            <p className="text-green-800 dark:text-green-200">
              Successfully upgraded to Doux Pro! Your new limits are now active.
            </p>
          </div>
        )}

        {/* Current Plan */}
        <div className="mb-8 p-6 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">Current Plan</h2>
            {isPro && (
              <span className="px-3 py-1 bg-gradient-to-r from-purple-600 to-blue-600 text-white text-sm font-medium rounded-full">
                PRO
              </span>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Plan Type</p>
              <p className="text-lg font-medium text-gray-900 dark:text-gray-100">
                Doux {isPro ? 'Pro' : 'Free'}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Daily AI Operations</p>
              <p className="text-lg font-medium text-gray-900 dark:text-gray-100">
                {subscriptionInfo?.subscription.creditsUsed || 0} /{' '}
                {subscriptionInfo?.subscription.dailyLimit || 10} used
              </p>
            </div>

            {isPro &&
              (subscriptionInfo?.subscription.expiresAt ||
                subscriptionInfo?.subscription.renewsAt) && (
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                    {willCancel ? 'Access Until' : 'Next Billing Date'}
                  </p>
                  <p className="text-lg font-medium text-gray-900 dark:text-gray-100">
                    {new Date(
                      subscriptionInfo.subscription.expiresAt ||
                        subscriptionInfo.subscription.renewsAt ||
                        ''
                    ).toLocaleDateString()}
                  </p>
                </div>
              )}

            {isPro && (
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-1">Status</p>
                <p
                  className={`text-lg font-medium ${
                    isActive
                      ? 'text-green-600 dark:text-green-400'
                      : willCancel
                        ? 'text-yellow-600 dark:text-yellow-400'
                        : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {isActive
                    ? 'Active'
                    : willCancel
                      ? 'Cancelling at period end'
                      : subscriptionInfo?.subscription.status || 'Unknown'}
                </p>
              </div>
            )}
          </div>

          {/* Plan Actions */}
          <div className="mt-6 flex flex-wrap gap-3">
            {!isPro && (
              <button
                onClick={() => router.push('/upgrade')}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors flex items-center gap-2"
              >
                <TrendingUp className="w-4 h-4" />
                Upgrade to Pro
              </button>
            )}

            {isPro && isActive && !willCancel && (
              <>
                <button
                  onClick={handleUpdatePaymentMethod}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-colors flex items-center gap-2"
                >
                  <CreditCard className="w-4 h-4" />
                  Update Payment Method
                </button>
                <button
                  onClick={() => setShowCancelModal(true)}
                  className="px-4 py-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 font-medium rounded-lg transition-colors"
                >
                  Cancel Subscription
                </button>
              </>
            )}

            {willCancel && (
              <div className="flex items-center gap-2 text-yellow-600 dark:text-yellow-400">
                <AlertCircle className="w-4 h-4" />
                <span className="text-sm">
                  Your subscription will end on{' '}
                  {new Date(subscriptionInfo?.subscription.expiresAt || '').toLocaleDateString()}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Pro Benefits */}
        {!isPro && (
          <div className="mb-8 p-6 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">
              Unlock More with Doux Pro
            </h3>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <div className="mt-1">
                  <div className="w-5 h-5 rounded-full bg-blue-600 dark:bg-blue-500 flex items-center justify-center">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                </div>
                <div>
                  <p className="font-medium text-gray-900 dark:text-gray-100">
                    100 AI operations daily
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    10x more than the free plan
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-1">
                  <div className="w-5 h-5 rounded-full bg-blue-600 dark:bg-blue-500 flex items-center justify-center">
                    <Check className="w-3 h-3 text-white" />
                  </div>
                </div>
                <div>
                  <p className="font-medium text-gray-900 dark:text-gray-100">
                    Priority processing
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Faster response times</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Invoice History */}
        {isPro && invoices.length > 0 && (
          <div className="p-6 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
              Invoice History
            </h2>

            <div className="space-y-3">
              {invoices.map((invoice) => (
                <div
                  key={invoice.id}
                  className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                >
                  <div className="flex items-center gap-4">
                    <Receipt className="w-5 h-5 text-gray-400" />
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        ${(invoice.amount / 100).toFixed(2)} {invoice.currency.toUpperCase()}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {new Date(invoice.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-sm font-medium ${
                        invoice.status === 'paid'
                          ? 'text-green-600 dark:text-green-400'
                          : 'text-gray-600 dark:text-gray-400'
                      }`}
                    >
                      {invoice.status === 'paid' ? 'Paid' : invoice.status}
                    </span>
                    <a
                      href={invoice.invoice_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm font-medium"
                    >
                      View
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cancel Subscription Modal */}
        {showCancelModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                  Cancel Subscription?
                </h3>
                <button
                  onClick={() => setShowCancelModal(false)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mb-6">
                <p className="text-gray-600 dark:text-gray-400 mb-4">
                  Are you sure you want to cancel your Pro subscription?
                </p>

                <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                  <div className="flex gap-3">
                    <AlertCircle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-yellow-800 dark:text-yellow-200">
                      <p className="font-medium mb-1">You&apos;ll keep Pro benefits until:</p>
                      <p>
                        {new Date(
                          subscriptionInfo?.subscription.expiresAt || ''
                        ).toLocaleDateString()}
                      </p>
                      <p className="mt-2">
                        After that, you&apos;ll return to the free plan with 10 daily operations.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowCancelModal(false)}
                  className="flex-1 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-colors"
                >
                  Keep Subscription
                </button>
                <button
                  onClick={handleCancelSubscription}
                  disabled={cancelling}
                  className="flex-1 px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors disabled:opacity-50"
                >
                  {cancelling ? 'Cancelling...' : 'Yes, Cancel'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      }
    >
      <BillingPageContent />
    </Suspense>
  );
}
