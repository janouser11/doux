'use client';

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  ReactNode,
} from 'react';

interface DailyRequestStatus {
  current_usage: number;
  limit: number;
  remaining: number;
  percentage_used: number;
  warning_threshold: boolean;
  limit_reached: boolean;
}

interface ApiCountContextType {
  dailyRequests: DailyRequestStatus | null;
  isLoading: boolean;
  error: string | null;
  refreshStatus: () => Promise<void>;
  updateLocalCount: () => void;
}

const ApiCountContext = createContext<ApiCountContextType | undefined>(undefined);

// Event emitter for API calls
export const apiCallEvent = new EventTarget();
export const API_CALL_EVENT = 'api-call-made';

export function ApiCountProvider({ children }: { children: ReactNode }) {
  const [dailyRequests, setDailyRequests] = useState<DailyRequestStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDailyRequests = useCallback(async () => {
    try {
      const response = await fetch('/api/credits');

      if (!response.ok) {
        throw new Error('Failed to fetch daily request status');
      }

      const data = await response.json();
      setDailyRequests(data);
      setError(null);
      return data;
    } catch (err) {
      console.error('Error fetching daily request status:', err);
      setError('Unable to load daily requests');
      setDailyRequests(null);
      throw err;
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      await fetchDailyRequests();
    } finally {
      setIsLoading(false);
    }
  }, [fetchDailyRequests]);

  const updateLocalCount = useCallback(() => {
    // Optimistically update the local count
    setDailyRequests((prev) => {
      if (!prev || prev.remaining <= 0) return prev;
      return {
        ...prev,
        current_usage: prev.current_usage + 1,
        remaining: prev.remaining - 1,
        percentage_used: ((prev.current_usage + 1) / prev.limit) * 100,
        warning_threshold: prev.remaining - 1 <= prev.limit * 0.2,
        limit_reached: prev.remaining - 1 <= 0,
      };
    });

    // Fetch actual status after a short delay to sync with server
    setTimeout(() => {
      fetchDailyRequests().catch(console.error);
    }, 1000);
  }, [fetchDailyRequests]);

  // Initial load
  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  // Listen for API call events
  useEffect(() => {
    const handleApiCall = () => {
      updateLocalCount();
    };

    apiCallEvent.addEventListener(API_CALL_EVENT, handleApiCall);
    return () => {
      apiCallEvent.removeEventListener(API_CALL_EVENT, handleApiCall);
    };
  }, [updateLocalCount]);

  // Refresh at midnight UTC to reset daily limits
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    let intervalId: NodeJS.Timeout;

    const checkMidnight = () => {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      tomorrow.setUTCHours(0, 0, 0, 0);

      const msUntilMidnight = tomorrow.getTime() - now.getTime();

      timeoutId = setTimeout(() => {
        refreshStatus();
        // Set up daily refresh
        intervalId = setInterval(refreshStatus, 24 * 60 * 60 * 1000);
      }, msUntilMidnight);
    };

    checkMidnight();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);
    };
  }, [refreshStatus]);

  return (
    <ApiCountContext.Provider
      value={{ dailyRequests, isLoading, error, refreshStatus, updateLocalCount }}
    >
      {children}
    </ApiCountContext.Provider>
  );
}

export function useApiCount() {
  const context = useContext(ApiCountContext);
  if (context === undefined) {
    throw new Error('useApiCount must be used within an ApiCountProvider');
  }
  return context;
}
