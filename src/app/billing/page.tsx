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
  X,
  RefreshCw,
  Stethoscope,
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
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [isProcessingUpgrade, setIsProcessingUpgrade] = useState(false);
  const [upgradeCompleted, setUpgradeCompleted] = useState(false);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [showErrorModal, setShowErrorModal] = useState<{
    show: boolean;
    title: string;
    message: string;
    action: { label: string; onClick: () => void } | null;
  }>({ show: false, title: '', message: '', action: null });

  const { fetchCreditStatus } = useCreditStore();

  // Initial data fetch
  useEffect(() => {
    fetchSubscriptionInfo();
    fetchInvoices();
  }, []);

  // Payment detection - runs only once on mount
  useEffect(() => {
    const upgraded = searchParams.get('upgraded');
    const token = searchParams.get('token');

    if (upgraded === 'true' && !isProcessingUpgrade && !upgradeCompleted && retryCount === 0) {
      if (!token) {
        console.error('[Payment Detection] No verification token found in URL');
        setUpgradeError(
          'Invalid payment verification. Please complete payment through the proper checkout flow.'
        );
        return;
      }

      console.log('[Payment Detection] Initial trigger - starting upgrade process with token');
      handlePaymentDetection(token);
    }
  }, []); // Empty dependency array - runs only once on mount

  const handlePaymentDetection = async (token: string) => {
    // Prevent multiple simultaneous attempts
    if (isProcessingUpgrade || upgradeCompleted) {
      console.log('[Payment Detection] Already processing or completed, skipping...');
      return;
    }

    const MAX_RETRIES = 3;

    console.log(
      `[Payment Detection] Starting upgrade sync (attempt ${retryCount + 1}/${MAX_RETRIES})`
    );
    console.log('[Payment Detection] Using token:', token.substring(0, 8) + '...');
    setIsProcessingUpgrade(true);
    setUpgradeError(null);

    try {
      // Call the verify-upgrade endpoint with token
      const response = await fetch('/api/subscription/verify-upgrade', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      });

      const data = await response.json();
      console.log(`[Payment Detection] API Response - Status: ${response.status}, Data:`, data);

      if (response.ok && data.success) {
        console.log('[Payment Detection] ✅ Upgrade verified successfully:', data);
        setUpgradeCompleted(true);

        // Refresh all subscription data
        await Promise.all([fetchCreditStatus(), fetchSubscriptionInfo(), fetchInvoices()]);

        // Clean URL to prevent re-processing on refresh
        setTimeout(() => {
          const newUrl = new URL(window.location.href);
          newUrl.searchParams.delete('upgraded');
          newUrl.searchParams.delete('token');
          router.replace(newUrl.pathname + newUrl.search);
        }, 1000);
      } else {
        const errorMsg = data.error || data.message || 'Unknown error';
        console.error('[Payment Detection] ❌ Upgrade verification failed:', errorMsg, data);

        // Retry if under limit
        if (retryCount < MAX_RETRIES - 1) {
          setRetryCount((prev) => prev + 1);
          console.log(`[Payment Detection] Will retry in 2 seconds...`);
          setTimeout(() => {
            handlePaymentDetection(token);
          }, 2000);
        } else {
          setUpgradeError(`Failed to verify upgrade: ${errorMsg}`);
          console.error('[Payment Detection] Max retries reached. Stopping.');
        }
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Network error';
      console.error('[Payment Detection] ❌ Exception during upgrade:', errorMsg, error);

      // Retry if under limit
      if (retryCount < MAX_RETRIES - 1) {
        setRetryCount((prev) => prev + 1);
        console.log(`[Payment Detection] Will retry in 2 seconds...`);
        setTimeout(() => {
          handlePaymentDetection(token);
        }, 2000);
      } else {
        setUpgradeError(`Network error: ${errorMsg}`);
        console.error('[Payment Detection] Max retries reached. Stopping.');
      }
    } finally {
      setIsProcessingUpgrade(false);
    }
  };

  const fetchSubscriptionInfo = async () => {
    try {
      const response = await fetch('/api/subscription/status');
      if (response.ok) {
        const data = await response.json();
        console.log('Subscription info fetched:', {
          tier: data.subscription?.tier,
          status: data.subscription?.status,
          dailyLimit: data.subscription?.dailyLimit,
          creditsUsed: data.subscription?.creditsUsed,
          subscriptionId: data.subscription?.subscriptionId,
          customerId: data.subscription?.customerId,
        });
        setSubscriptionInfo(data);
      } else {
        console.error('Failed to fetch subscription info, status:', response.status);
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

  const handleDiagnoseSubscription = async () => {
    try {
      const response = await fetch('/api/subscription/diagnose');
      const data = await response.json();

      if (response.ok) {
        console.log('Subscription diagnosis:', data);

        // Show detailed diagnostic info
        let message = 'Subscription Diagnosis:\n\n';

        if (data.localSubscription.subscription_id) {
          message += `Local Subscription ID: ${data.localSubscription.subscription_id}\n`;
          message += `Status: ${data.localSubscription.subscription_status || 'unknown'}\n`;
          message += `Type: ${data.localSubscription.subscription_id?.includes('test') ? 'TEST' : 'LIVE'}\n\n`;
        } else {
          message += 'No subscription found in database.\n\n';
        }

        message += `API Key Type: ${data.apiKey.type}\n`;
        message += `Store ID: ${data.environment.storeId}\n`;

        if (data.remoteSubscription?.found) {
          message += `\nRemote Status: ${data.remoteSubscription.status}\n`;
        } else if (data.remoteSubscription?.apiKeyMismatch) {
          message += '\n⚠️  API KEY MISMATCH DETECTED!\n';
          message += data.diagnosis.recommendations.join('\n');
        }

        // Show all subscriptions if found
        if (data.allSubscriptions?.found) {
          message += `\n\nAll Subscriptions (${data.allSubscriptions.count} found):\n`;
          data.allSubscriptions.subscriptions.forEach((sub, idx) => {
            message += `${idx + 1}. ID: ${sub.id}\n`;
            message += `   Status: ${sub.status}\n`;
            message += `   Product: ${sub.product_name}\n`;
            message += `   Created: ${new Date(sub.created_at).toLocaleDateString()}\n`;
            message += `   Test Mode: ${sub.test_mode ? 'Yes' : 'No'}\n\n`;
          });
        }

        if (data.diagnosis.issues.length > 0) {
          message += '\nIssues Found:\n';
          message += data.diagnosis.issues.map((issue) => `• ${issue}`).join('\n');
        }

        if (data.diagnosis.recommendations.length > 0) {
          message += '\n\nRecommendations:\n';
          message += data.diagnosis.recommendations.map((rec) => `• ${rec}`).join('\n');
        }

        message += '\n\n' + data.diagnosis.multipleSubscriptionWarning;

        setShowErrorModal({
          show: true,
          title: 'Subscription Diagnosis',
          message,
          action: null,
        });
      }
    } catch (error) {
      console.error('Diagnosis error:', error);
    }
  };

  const handleSyncSubscription = async () => {
    try {
      const response = await fetch('/api/subscription/sync', {
        method: 'POST',
      });

      const data = await response.json();

      if (response.ok && data.success) {
        // Show success message
        setShowErrorModal({
          show: true,
          title: 'Subscription Status Synced',
          message: data.message || 'Your subscription status has been synchronized.',
          action: null,
        });

        // Refresh the page data after sync
        fetchSubscriptionInfo();

        // If status changed, refresh credit status too
        if (data.statusChanged) {
          const creditStore = useCreditStore.getState();
          creditStore.fetchCreditStatus();
        }
      } else {
        // Show error
        setShowErrorModal({
          show: true,
          title: 'Sync Failed',
          message: data.message || 'Unable to sync subscription status. Please try again later.',
          action: null,
        });
      }
    } catch (error) {
      console.error('Sync error:', error);
      setShowErrorModal({
        show: true,
        title: 'Sync Error',
        message: 'An error occurred while syncing. Please try again.',
        action: null,
      });
    }
  };

  const handleCancelSubscription = async () => {
    setCancelling(true);
    try {
      // Try direct cancellation first
      const response = await fetch('/api/subscription/cancel-direct', {
        method: 'POST',
      });

      const data = await response.json();

      if (response.ok && data.success) {
        // Cancellation succeeded
        setShowCancelModal(false);

        // Show success message with end date
        const endDate = data.endsAt || subscriptionInfo?.subscription.expiresAt;
        let endDateFormatted = 'the end of your billing period';

        if (endDate) {
          try {
            const date = new Date(endDate);
            if (!isNaN(date.getTime())) {
              endDateFormatted = date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              });
            }
          } catch {}
        }

        setShowErrorModal({
          show: true,
          title: 'Subscription Cancelled',
          message: `Your Pro subscription has been cancelled successfully. You'll keep Pro access until ${endDateFormatted}, after which you'll return to the free plan.`,
          action: null,
        });

        // Refresh subscription info
        await fetchSubscriptionInfo();
        await fetchCreditStatus();
      } else if (data.portalUrl) {
        // Show error in modal - user can click to go to portal
        setShowCancelModal(false);
        setShowErrorModal({
          show: true,
          title: 'Unable to Cancel Directly',
          message:
            data.message ||
            'Unable to cancel directly. You can manage your subscription at Lemon Squeezy.',
          action: {
            label: 'Go to Lemon Squeezy',
            onClick: () => (window.location.href = data.portalUrl),
          },
        });
      } else {
        // Show error in modal
        setShowCancelModal(false);
        setShowErrorModal({
          show: true,
          title: 'Cancellation Failed',
          message: data.message || 'Failed to cancel subscription. Please try again later.',
          action: null,
        });
      }
    } catch (error) {
      console.error('Error cancelling subscription:', error);
      // Fallback to portal
      window.location.href = '/api/subscription/portal';
    } finally {
      setCancelling(false);
    }
  };

  const handleUpdatePaymentMethod = () => {
    // Simple redirect to Lemon Squeezy customer portal
    window.location.href = '/api/subscription/portal';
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

          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Billing & Subscription
          </h1>
        </div>

        {/* Success Message */}
        {upgradeCompleted && isPro && (
          <div className="mb-6 p-4 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg flex items-center gap-3">
            <Check className="w-5 h-5 text-green-600 dark:text-green-400" />
            <p className="text-green-800 dark:text-green-200">
              Successfully upgraded to Doux Pro! Your new limits are now active.
            </p>
          </div>
        )}

        {/* Upgrade Processing */}
        {isProcessingUpgrade && !upgradeError && (
          <div className="mb-6 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center gap-3">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
            <p className="text-blue-800 dark:text-blue-200">
              Processing your upgrade to Doux Pro... (Attempt {retryCount + 1}/3)
            </p>
          </div>
        )}

        {/* Error Message */}
        {upgradeError && (
          <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-red-800 dark:text-red-200 font-medium">
                  Upgrade verification failed
                </p>
                <p className="text-red-700 dark:text-red-300 text-sm mt-1">{upgradeError}</p>
                <p className="text-red-600 dark:text-red-400 text-sm mt-2">
                  Please try refreshing the page or contact support if the issue persists.
                </p>
              </div>
            </div>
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
                    {(() => {
                      const dateStr =
                        subscriptionInfo.subscription.expiresAt ||
                        subscriptionInfo.subscription.renewsAt;
                      if (!dateStr) return 'End of billing period';

                      try {
                        const date = new Date(dateStr);
                        if (isNaN(date.getTime())) return 'End of billing period';

                        return date.toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        });
                      } catch {
                        return 'End of billing period';
                      }
                    })()}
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
                  title="Manage your subscription at Lemon Squeezy"
                >
                  <CreditCard className="w-4 h-4" />
                  Manage Subscription
                </button>
                <button
                  onClick={handleSyncSubscription}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-colors flex items-center gap-2"
                  title="Sync subscription status with payment provider"
                >
                  <RefreshCw className="w-4 h-4" />
                  Sync Status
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
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-yellow-600 dark:text-yellow-400">
                  <AlertCircle className="w-4 h-4" />
                  <span className="text-sm">
                    Your subscription will end on{' '}
                    {(() => {
                      const dateStr = subscriptionInfo?.subscription.expiresAt;
                      if (!dateStr) return 'the end of your billing period';

                      try {
                        const date = new Date(dateStr);
                        if (isNaN(date.getTime())) return 'the end of your billing period';

                        return date.toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        });
                      } catch {
                        return 'the end of your billing period';
                      }
                    })()}
                  </span>
                </div>
                <button
                  onClick={handleSyncSubscription}
                  className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-colors flex items-center gap-2 text-sm"
                  title="Check if subscription is still cancelled at payment provider"
                >
                  <RefreshCw className="w-4 h-4" />
                  Verify Cancellation Status
                </button>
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

        {/* Troubleshooting Section */}
        <div className="mb-8 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
                Subscription Troubleshooting
              </h3>
            </div>
            <button
              onClick={handleDiagnoseSubscription}
              className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-colors flex items-center gap-2"
              title="Diagnose subscription issues"
            >
              <Stethoscope className="w-4 h-4" />
              Run Diagnosis
            </button>
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Having issues with your subscription? Run diagnosis to check for API key mismatches or
            multiple subscriptions.
          </p>
        </div>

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

                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                  <div className="flex gap-3">
                    <AlertCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-blue-800 dark:text-blue-200">
                      <p className="font-medium mb-1">What happens when you cancel:</p>
                      <ul className="list-disc list-inside space-y-1 mt-2">
                        <li>
                          You&apos;ll keep Pro access until{' '}
                          {(() => {
                            const dateStr =
                              subscriptionInfo?.subscription.expiresAt ||
                              subscriptionInfo?.subscription.renewsAt;
                            if (!dateStr) return 'the end of your billing period';

                            try {
                              const date = new Date(dateStr);
                              if (isNaN(date.getTime())) return 'the end of your billing period';

                              return date.toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                              });
                            } catch {
                              return 'the end of your billing period';
                            }
                          })()}
                        </li>
                        <li>No more charges after your current period ends</li>
                        <li>You&apos;ll return to the free plan (10 daily operations)</li>
                        <li>You can resubscribe anytime</li>
                      </ul>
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
                  {cancelling ? 'Processing...' : 'Cancel Subscription'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Error/Success Modal */}
        {showErrorModal.show && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                  {showErrorModal.title}
                </h3>
                <button
                  onClick={() =>
                    setShowErrorModal({ show: false, title: '', message: '', action: null })
                  }
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mb-6">
                <p className="text-gray-600 dark:text-gray-400">{showErrorModal.message}</p>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() =>
                    setShowErrorModal({ show: false, title: '', message: '', action: null })
                  }
                  className="flex-1 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-colors"
                >
                  Close
                </button>
                {showErrorModal.action && (
                  <button
                    onClick={() => {
                      showErrorModal.action?.onClick();
                      setShowErrorModal({ show: false, title: '', message: '', action: null });
                    }}
                    className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
                  >
                    {showErrorModal.action.label}
                  </button>
                )}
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
