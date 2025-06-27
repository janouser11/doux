'use client';

import { useEffect, useState } from 'react';
import { Zap, TrendingUp } from 'lucide-react';

interface CreditStatus {
  credits_used: number;
  daily_limit: number;
  subscription_tier: 'free' | 'pro';
  reset_at: string;
  can_use_ai: boolean;
  remaining: number;
}

export function CreditIndicator() {
  const [creditStatus, setCreditStatus] = useState<CreditStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [hovering, setHovering] = useState(false);

  useEffect(() => {
    fetchCreditStatus();

    // Refresh credit status every 30 seconds when near limit
    const interval = setInterval(() => {
      if (creditStatus && creditStatus.remaining <= 3) {
        fetchCreditStatus();
      }
    }, 30000);

    return () => clearInterval(interval);
  }, [creditStatus, creditStatus?.remaining]);

  const fetchCreditStatus = async () => {
    try {
      const response = await fetch('/api/user/credits');
      if (response.ok) {
        const data = await response.json();
        setCreditStatus(data);
      }
    } catch (error) {
      console.error('Failed to fetch credit status:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !creditStatus) {
    return (
      <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-gray-800 animate-pulse">
        <div className="w-4 h-4 bg-gray-300 dark:bg-gray-600 rounded" />
        <div className="w-12 h-4 bg-gray-300 dark:bg-gray-600 rounded" />
      </div>
    );
  }

  const percentage = (creditStatus.credits_used / creditStatus.daily_limit) * 100;
  const isNearLimit = percentage >= 75;
  const isAtLimit = percentage >= 100;

  // Determine color based on usage
  const getColor = () => {
    if (isAtLimit) return 'text-red-600 dark:text-red-400';
    if (percentage >= 90) return 'text-orange-600 dark:text-orange-400';
    if (percentage >= 75) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-green-600 dark:text-green-400';
  };

  const getBgColor = () => {
    if (isAtLimit) return 'bg-red-50 dark:bg-red-900/20';
    if (percentage >= 90) return 'bg-orange-50 dark:bg-orange-900/20';
    if (percentage >= 75) return 'bg-yellow-50 dark:bg-yellow-900/20';
    return 'bg-green-50 dark:bg-green-900/20';
  };

  const getProgressColor = () => {
    if (isAtLimit) return 'bg-red-500';
    if (percentage >= 90) return 'bg-orange-500';
    if (percentage >= 75) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const formatResetTime = () => {
    const resetDate = new Date(creditStatus.reset_at);
    const now = new Date();
    const hoursUntilReset = Math.ceil((resetDate.getTime() - now.getTime()) / (1000 * 60 * 60));

    if (hoursUntilReset <= 1) {
      const minutesUntilReset = Math.ceil((resetDate.getTime() - now.getTime()) / (1000 * 60));
      return `Resets in ${minutesUntilReset} minutes`;
    }

    return `Resets in ${hoursUntilReset} hours`;
  };

  return (
    <div className="relative">
      <button
        onMouseEnter={() => setHovering(true)}
        onMouseLeave={() => setHovering(false)}
        onClick={() => {
          if (creditStatus.subscription_tier === 'free') {
            window.location.href = '/upgrade';
          }
        }}
        className={`
          flex items-center gap-2 px-3 py-1.5 rounded-lg transition-all
          ${getBgColor()} ${getColor()}
          ${creditStatus.subscription_tier === 'free' ? 'hover:scale-105 cursor-pointer' : ''}
          ${isNearLimit ? 'animate-pulse' : ''}
        `}
      >
        <Zap className="w-4 h-4" />
        <span className="text-sm font-medium">
          {creditStatus.remaining}/{creditStatus.daily_limit}
        </span>
        {creditStatus.subscription_tier === 'pro' && (
          <span className="text-xs font-medium bg-gradient-to-r from-purple-600 to-blue-600 text-white px-1.5 py-0.5 rounded">
            PRO
          </span>
        )}
      </button>

      {/* Tooltip */}
      {hovering && (
        <div className="absolute top-full right-0 mt-2 w-64 p-3 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 z-50">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600 dark:text-gray-400">AI Operations</span>
              <span className={`text-sm font-medium ${getColor()}`}>
                {creditStatus.credits_used}/{creditStatus.daily_limit}
              </span>
            </div>

            {/* Progress bar */}
            <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${getProgressColor()}`}
                style={{ width: `${Math.min(percentage, 100)}%` }}
              />
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400">
              {isAtLimit ? 'Daily limit reached' : `${creditStatus.remaining} operations remaining`}
            </p>

            <p className="text-xs text-gray-500 dark:text-gray-400">{formatResetTime()}</p>

            {creditStatus.subscription_tier === 'free' && (
              <button className="w-full mt-2 flex items-center justify-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300">
                <TrendingUp className="w-3 h-3" />
                Upgrade to Pro for 100 daily operations
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
