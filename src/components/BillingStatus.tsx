'use client';

import { useState, useEffect } from 'react';
import { BillingStatusResponse } from '@/types';
import { Loader2, CreditCard, AlertCircle } from 'lucide-react';

export function BillingStatus() {
  const [status, setStatus] = useState<BillingStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    fetchBillingStatus();
  }, []);

  const fetchBillingStatus = async () => {
    try {
      const response = await fetch('/api/billing/status');
      if (!response.ok) {
        const errorData = await response
          .json()
          .catch(() => ({ error: 'Failed to fetch billing status' }));
        throw new Error(errorData.error || 'Failed to fetch billing status');
      }
      const data = await response.json();

      // Debug logging
      console.log('BillingStatus API Response:', data);
      console.log('status:', data.status);
      console.log('canCancel:', data.canCancel);
      console.log('customerPortalUrl:', data.customerPortalUrl);
      console.log('subscriptionId:', data.subscriptionId);
      console.log('Full response object:', JSON.stringify(data, null, 2));

      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleUpgrade = async () => {
    setIsUpgrading(true);
    setError(null);

    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create checkout session');
      }

      const { checkoutUrl } = await response.json();
      window.location.href = checkoutUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start checkout');
      setIsUpgrading(false);
    }
  };

  const handleCancel = async () => {
    if (
      !confirm(
        'Are you sure you want to cancel your subscription? You will retain access until the end of your current billing period.'
      )
    ) {
      return;
    }

    setIsCancelling(true);
    setError(null);

    try {
      const response = await fetch('/api/billing/cancel', {
        method: 'POST',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to cancel subscription');
      }

      // Refresh status
      await fetchBillingStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel subscription');
    } finally {
      setIsCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (error && !status) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4">
        <div className="flex items-center gap-2 text-red-800">
          <AlertCircle className="h-5 w-5" />
          <p className="text-sm">{error}</p>
        </div>
      </div>
    );
  }

  const statusConfig = {
    free: {
      label: 'Free Plan',
      description: 'Basic features with limited AI usage',
      color: 'text-gray-600',
      bgColor: 'bg-gray-100',
    },
    active: {
      label: 'Pro Plan',
      description: 'Unlimited AI features and priority support',
      color: 'text-green-600',
      bgColor: 'bg-green-100',
    },
    cancelled: {
      label: 'Cancelled',
      description: 'Access until end of billing period',
      color: 'text-orange-600',
      bgColor: 'bg-orange-100',
    },
    expired: {
      label: 'Expired',
      description: 'Please renew to continue Pro features',
      color: 'text-red-600',
      bgColor: 'bg-red-100',
    },
    past_due: {
      label: 'Past Due',
      description: 'Please update payment method',
      color: 'text-red-600',
      bgColor: 'bg-red-100',
    },
  };

  const config = statusConfig[status?.status || 'free'];

  return (
    <div className="space-y-4">
      {/* Status Display */}
      <div className="rounded-lg border bg-white p-6">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <h3 className="text-lg font-semibold">Billing Status</h3>
            <div className="mt-2 flex items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${config.bgColor} ${config.color}`}
              >
                {config.label}
              </span>
            </div>
            <p className="mt-2 text-sm text-gray-600">{config.description}</p>

            {/* Credit Usage Display */}
            {status?.dailyLimit !== undefined && (
              <div className="mt-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Daily AI Operations</span>
                  <span className="font-medium text-gray-900">
                    {status.creditsUsed || 0} / {status.dailyLimit} used today
                  </span>
                </div>
                <div className="mt-2 h-2 w-full rounded-full bg-gray-200">
                  <div
                    className="h-2 rounded-full bg-blue-600 transition-all duration-300"
                    style={{
                      width: `${Math.min(100, ((status.creditsUsed || 0) / status.dailyLimit) * 100)}%`,
                    }}
                  />
                </div>
                {status.resetAt && (
                  <p className="mt-1 text-xs text-gray-500">
                    Resets at {new Date(status.resetAt).toLocaleTimeString()}
                  </p>
                )}
              </div>
            )}
          </div>
          <CreditCard className="h-8 w-8 text-gray-400 ml-4" />
        </div>

        {/* Error Message */}
        {error && (
          <div className="mt-4 rounded-md bg-red-50 p-3">
            <p className="text-sm text-red-800">{error}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex gap-3">
          {status?.status === 'free' && (
            <button
              onClick={handleUpgrade}
              disabled={isUpgrading}
              className="inline-flex items-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUpgrading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading...
                </>
              ) : (
                'Upgrade to Pro'
              )}
            </button>
          )}

          {status?.canCancel && (
            <button
              onClick={handleCancel}
              disabled={isCancelling}
              className="inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCancelling ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Cancelling...
                </>
              ) : (
                'Cancel Subscription'
              )}
            </button>
          )}

          {status?.customerPortalUrl && (
            <a
              href={status.customerPortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Manage in Lemon Squeezy
            </a>
          )}
        </div>
      </div>

      {/* Subscription Details */}
      {status?.subscriptionId && (
        <div className="rounded-lg border bg-gray-50 p-4">
          <h4 className="text-sm font-medium text-gray-700">Subscription Details</h4>
          <p className="mt-1 text-xs text-gray-500">ID: {status.subscriptionId}</p>
        </div>
      )}
    </div>
  );
}
