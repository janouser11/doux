'use client';

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  ReactNode,
  useRef,
} from 'react';
import { getDateBoundaryWatcher } from '@/services/DateBoundaryWatcher';

interface DailyStats {
  completedToday: number;
  lastResetDate: string;
  timezone: string;
}

interface DailyStatsContextType {
  completedToday: number;
  incrementCompleted: () => void;
  decrementCompleted: () => void;
  resetDailyStats: () => void;
  isLoading: boolean;
}

const STORAGE_KEY = 'doux-daily-stats';
const STORAGE_VERSION = '1.0';

// Cross-tab synchronization event
const SYNC_EVENT = 'doux-daily-stats-sync';

const DailyStatsContext = createContext<DailyStatsContextType | undefined>(undefined);

export function DailyStatsProvider({ children }: { children: ReactNode }) {
  const [stats, setStats] = useState<DailyStats>({
    completedToday: 0,
    lastResetDate: new Date().toLocaleDateString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  const [isLoading, setIsLoading] = useState(true);
  const mountedRef = useRef(true);

  /**
   * Get current date string in user's timezone
   */
  const getCurrentDateString = useCallback(() => {
    return new Date().toLocaleDateString();
  }, []);

  /**
   * Load stats from localStorage
   */
  const loadStats = useCallback(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.version === STORAGE_VERSION) {
          const currentDate = getCurrentDateString();

          // Check if we need to reset due to date change
          if (parsed.lastResetDate !== currentDate) {
            return {
              completedToday: 0,
              lastResetDate: currentDate,
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            };
          }

          return parsed.stats;
        }
      }
    } catch (error) {
      console.error('Failed to load daily stats:', error);
    }

    // Return default stats
    return {
      completedToday: 0,
      lastResetDate: getCurrentDateString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  }, [getCurrentDateString]);

  /**
   * Save stats to localStorage
   */
  const saveStats = useCallback((newStats: DailyStats) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          version: STORAGE_VERSION,
          stats: newStats,
          timestamp: Date.now(),
        })
      );

      // Broadcast to other tabs
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const channel = new BroadcastChannel(SYNC_EVENT);
        channel.postMessage({ type: 'stats-update', stats: newStats });
        channel.close();
      } else if (typeof window !== 'undefined') {
        // Fallback to storage events
        const win = window as Window & typeof globalThis;
        if (win.dispatchEvent) {
          win.dispatchEvent(
            new StorageEvent('storage', {
              key: STORAGE_KEY,
              newValue: JSON.stringify({ stats: newStats }),
              storageArea: localStorage,
            })
          );
        }
      }
    } catch (error) {
      console.error('Failed to save daily stats:', error);
    }
  }, []);

  /**
   * Reset daily stats
   */
  const resetDailyStats = useCallback(() => {
    const newStats: DailyStats = {
      completedToday: 0,
      lastResetDate: getCurrentDateString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };

    setStats(newStats);
    saveStats(newStats);
    console.log('Daily stats reset');
  }, [getCurrentDateString, saveStats]);

  /**
   * Check if reset is needed based on date
   */
  const checkAndResetIfNeeded = useCallback(() => {
    const currentDate = getCurrentDateString();
    if (stats.lastResetDate !== currentDate) {
      resetDailyStats();
    }
  }, [stats.lastResetDate, getCurrentDateString, resetDailyStats]);

  /**
   * Increment completed count
   */
  const incrementCompleted = useCallback(() => {
    setStats((prev) => {
      const newStats = {
        ...prev,
        completedToday: prev.completedToday + 1,
      };
      saveStats(newStats);
      return newStats;
    });
  }, [saveStats]);

  /**
   * Decrement completed count (for uncompleting tasks)
   */
  const decrementCompleted = useCallback(() => {
    setStats((prev) => {
      const newStats = {
        ...prev,
        completedToday: Math.max(0, prev.completedToday - 1),
      };
      saveStats(newStats);
      return newStats;
    });
  }, [saveStats]);

  /**
   * Initial load
   */
  useEffect(() => {
    const initialStats = loadStats();
    setStats(initialStats);
    setIsLoading(false);

    // Cleanup on unmount
    return () => {
      mountedRef.current = false;
    };
  }, [loadStats]);

  /**
   * Subscribe to date boundary changes
   */
  useEffect(() => {
    const watcher = getDateBoundaryWatcher();
    const unsubscribe = watcher.subscribe(() => {
      if (mountedRef.current) {
        resetDailyStats();
      }
    });

    return unsubscribe;
  }, [resetDailyStats]);

  /**
   * Cross-tab synchronization
   */
  useEffect(() => {
    // BroadcastChannel sync
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      const channel = new BroadcastChannel(SYNC_EVENT);

      const handleMessage = (event: MessageEvent) => {
        if (event.data.type === 'stats-update' && mountedRef.current) {
          setStats(event.data.stats);
        }
      };

      channel.addEventListener('message', handleMessage);

      return () => {
        channel.removeEventListener('message', handleMessage);
        channel.close();
      };
    } else if (typeof window !== 'undefined') {
      // Fallback to storage events
      const handleStorageChange = (event: StorageEvent) => {
        if (event.key === STORAGE_KEY && event.newValue && mountedRef.current) {
          try {
            const parsed = JSON.parse(event.newValue);
            if (parsed.stats) {
              setStats(parsed.stats);
            }
          } catch (error) {
            console.error('Failed to parse storage event:', error);
          }
        }
      };

      const win = window as Window & typeof globalThis;
      if (win.addEventListener) {
        win.addEventListener('storage', handleStorageChange);

        return () => {
          win.removeEventListener('storage', handleStorageChange);
        };
      }
    }
  }, []);

  /**
   * Check on visibility change
   */
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && mountedRef.current) {
        checkAndResetIfNeeded();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, [checkAndResetIfNeeded]);

  return (
    <DailyStatsContext.Provider
      value={{
        completedToday: stats.completedToday,
        incrementCompleted,
        decrementCompleted,
        resetDailyStats,
        isLoading,
      }}
    >
      {children}
    </DailyStatsContext.Provider>
  );
}

export function useDailyStats() {
  const context = useContext(DailyStatsContext);
  if (context === undefined) {
    throw new Error('useDailyStats must be used within a DailyStatsProvider');
  }
  return context;
}
