'use client';

import React from 'react';
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { useApiCount } from '@/contexts/ApiCountContext';

interface DailyRequestDisplayProps {
  tenantId: string;
}

export const DailyRequestDisplay = React.memo(function DailyRequestDisplay({
  tenantId,
}: DailyRequestDisplayProps) {
  const { dailyRequests, isLoading, error } = useApiCount();

  if (isLoading) {
    return (
      <div className="flex items-center space-x-2">
        <div className="w-4 h-4 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin"></div>
        <span className="text-sm text-gray-500">Loading...</span>
      </div>
    );
  }

  if (error || !dailyRequests) {
    return (
      <div className="flex items-center space-x-2">
        <AlertTriangle className="w-4 h-4 text-red-500" />
        <span className="text-sm text-red-500">Daily credits unavailable</span>
      </div>
    );
  }

  const getStatusColor = () => {
    if (dailyRequests.limit_reached) return 'text-red-600 dark:text-red-400';
    if (dailyRequests.warning_threshold) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-green-600 dark:text-green-400';
  };

  const getStatusIcon = () => {
    if (dailyRequests.limit_reached) return <XCircle className="w-4 h-4" />;
    if (dailyRequests.warning_threshold) return <AlertTriangle className="w-4 h-4" />;
    return <CheckCircle className="w-4 h-4" />;
  };

  return (
    <span className="bg-gray-700 px-3 py-1 rounded-full text-xs font-medium text-green-400 transition-all duration-300">
      {dailyRequests.remaining}/{dailyRequests.limit} daily credits
    </span>
  );
});
