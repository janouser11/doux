'use client';

import { useState } from 'react';
import { X, Zap, Check, TrendingUp, Clock } from 'lucide-react';

interface UpgradePromptProps {
  variant: 'modal' | 'banner';
  creditsUsed: number;
  dailyLimit: number;
  resetTime: string;
  onClose?: () => void;
  onUpgrade?: () => void;
}

export function UpgradePrompt({
  variant,
  creditsUsed,
  dailyLimit,
  resetTime,
  onClose,
  onUpgrade,
}: UpgradePromptProps) {
  const [loading, setLoading] = useState(false);

  const handleUpgrade = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/subscription/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          returnUrl: window.location.origin + '/billing?upgraded=true',
        }),
      });

      if (response.ok) {
        const { checkoutUrl } = await response.json();
        // Open checkout in new tab to preserve conversation
        window.open(checkoutUrl, '_blank');
        // Close the modal after opening checkout
        setTimeout(() => {
          onClose?.();
        }, 1000);
      } else {
        console.error('Failed to create checkout session');
      }
    } catch (error) {
      console.error('Upgrade error:', error);
    } finally {
      setLoading(false);
    }

    onUpgrade?.();
  };

  const formatTimeUntilReset = () => {
    const reset = new Date(resetTime);
    const now = new Date();
    const hours = Math.ceil((reset.getTime() - now.getTime()) / (1000 * 60 * 60));
    return hours <= 1 ? 'in less than an hour' : `in ${hours} hours`;
  };

  const benefits = [
    { icon: Zap, text: '100 AI operations per day (10x more!)' },
    { icon: TrendingUp, text: 'Priority processing for all requests' },
    { icon: Clock, text: 'Unlimited conversation history' },
  ];

  if (variant === 'banner') {
    return (
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 border-y border-blue-200 dark:border-blue-800">
        <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0">
                <Zap className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
                You&apos;ve used all {dailyLimit} free operations today. Upgrade to Pro for 100
                daily operations!
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500 dark:text-gray-400">
                Resets {formatTimeUntilReset()}
              </span>
              <button
                onClick={handleUpgrade}
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-1.5 rounded-md transition-colors disabled:opacity-50"
              >
                {loading ? 'Loading...' : 'Upgrade to Pro'}
              </button>
              {onClose && (
                <button
                  onClick={onClose}
                  className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Modal variant
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-md w-full animate-in fade-in zoom-in duration-200">
        <div className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
              Daily Limit Reached
            </h3>
            {onClose && (
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="h-5 w-5" />
              </button>
            )}
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-center mb-4">
              <div className="relative">
                <div className="w-24 h-24 rounded-full bg-red-100 dark:bg-red-900/20 flex items-center justify-center">
                  <Zap className="w-12 h-12 text-red-600 dark:text-red-400" />
                </div>
                <div className="absolute -bottom-1 -right-1 bg-white dark:bg-gray-800 rounded-full p-1">
                  <div className="bg-red-600 text-white text-xs font-bold rounded-full w-8 h-8 flex items-center justify-center">
                    0
                  </div>
                </div>
              </div>
            </div>

            <p className="text-center text-gray-600 dark:text-gray-400 mb-2">
              You&apos;ve used all <span className="font-semibold">{dailyLimit}</span> free AI
              operations today.
            </p>
            <p className="text-center text-sm text-gray-500 dark:text-gray-500">
              Your limit resets {formatTimeUntilReset()}.
            </p>
          </div>

          <div className="bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-lg p-4 mb-6">
            <h4 className="font-medium text-gray-900 dark:text-gray-100 mb-3">
              Upgrade to Doux Pro
            </h4>
            <ul className="space-y-2">
              {benefits.map((benefit, index) => (
                <li key={index} className="flex items-start gap-2">
                  <benefit.icon className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">{benefit.text}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-baseline gap-1">
              <span className="text-2xl font-bold text-gray-900 dark:text-gray-100">$10</span>
              <span className="text-gray-500 dark:text-gray-400">/month</span>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleUpgrade}
              disabled={loading}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-4 rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                'Loading...'
              ) : (
                <>
                  <TrendingUp className="w-4 h-4" />
                  Upgrade Now
                </>
              )}
            </button>
            {onClose && (
              <button
                onClick={onClose}
                className="px-4 py-2.5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                Maybe Later
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
