/**
 * Optimized payment system credit management
 * Includes caching, request deduplication, and performance monitoring
 */

import { createClient } from '@supabase/supabase-js';
import { paymentLogger } from './payment-logger';
import { paymentCache, invalidateCreditCache } from './payment-cache';

// Connection pooling configuration
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    db: {
      schema: 'public',
    },
    global: {
      headers: {
        'x-connection-pool': 'payment-system',
      },
    },
  }
);

export interface CreditStatus {
  can_use_ai: boolean;
  credits_used: number;
  daily_limit: number;
  subscription_tier: 'free' | 'pro';
  reset_at: string;
  remaining: number;
}

export interface CreditCheckResult extends CreditStatus {
  message?: string;
  upgrade_url?: string;
  cached?: boolean;
}

// Performance tracking
interface PerformanceMetrics {
  operation: string;
  duration: number;
  cached: boolean;
  timestamp: number;
}

const performanceMetrics: PerformanceMetrics[] = [];
const MAX_METRICS = 1000;

function trackPerformance(operation: string, duration: number, cached = false) {
  performanceMetrics.push({
    operation,
    duration,
    cached,
    timestamp: Date.now(),
  });

  // Keep only recent metrics
  if (performanceMetrics.length > MAX_METRICS) {
    performanceMetrics.splice(0, performanceMetrics.length - MAX_METRICS);
  }

  // Log slow operations
  if (duration > 100 && !cached) {
    paymentLogger.logSystemError(
      new Error(`Slow operation: ${operation} took ${duration}ms`),
      'performance'
    );
  }
}

/**
 * Check if user can perform AI operation (without deducting credit)
 * Uses caching and request deduplication
 */
export async function checkCredits(userId?: string | null): Promise<CreditCheckResult> {
  const startTime = Date.now();

  try {
    // Use cached version with stale-while-revalidate
    const result = await paymentCache.getCreditStatus(userId || null, async () => {
      const { data, error } = await supabase.rpc('can_use_ai_operation', {
        p_user_id: userId || null,
      });

      if (error) {
        console.error('Credit check error:', error);
        throw new Error(`Failed to check credits: ${error.message}`);
      }

      return data as CreditStatus;
    });

    const duration = Date.now() - startTime;
    trackPerformance('checkCredits', duration, true);

    // Add helpful message based on status
    if (!result.can_use_ai) {
      paymentLogger.logCreditExhausted(userId || null, result.daily_limit);
      return {
        ...result,
        message: `Daily limit reached. You've used ${result.credits_used} of ${result.daily_limit} AI operations today. Resets at ${new Date(result.reset_at).toLocaleTimeString()}.`,
        upgrade_url: '/upgrade',
        cached: true,
      };
    }

    return { ...result, cached: true };
  } catch (error) {
    const duration = Date.now() - startTime;
    trackPerformance('checkCredits', duration, false);

    console.error('Credit check failed:', error);
    // Return a safe default that allows operation but logs the error
    return {
      can_use_ai: true,
      credits_used: 0,
      daily_limit: 10,
      subscription_tier: 'free',
      reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      remaining: 10,
      cached: false,
    };
  }
}

/**
 * Use an AI credit (with cache invalidation)
 */
export async function useCredit(userId?: string | null): Promise<CreditCheckResult> {
  const startTime = Date.now();

  try {
    // Invalidate cache before using credit
    invalidateCreditCache(userId || null);

    const { data, error } = await supabase.rpc('use_ai_credit', {
      p_user_id: userId || null,
    });

    if (error) {
      console.error('Credit deduction error:', error);
      throw new Error(`Failed to use credit: ${error.message}`);
    }

    const result = data as CreditStatus;
    const duration = Date.now() - startTime;
    trackPerformance('useCredit', duration, false);

    // Log credit usage
    paymentLogger.logCreditUsage(userId || null, result.credits_used, result.remaining);

    // Warm the cache with new data
    paymentCache.clearCreditCache(userId || null);

    // Add warning messages at different thresholds
    if (result.remaining <= 2 && result.remaining > 0) {
      return {
        ...result,
        message: `⚠️ Only ${result.remaining} AI operations remaining today.`,
        cached: false,
      };
    }

    return { ...result, cached: false };
  } catch (error) {
    const duration = Date.now() - startTime;
    trackPerformance('useCredit', duration, false);

    console.error('Credit deduction failed:', error);
    throw error;
  }
}

/**
 * Get current subscription status (with caching)
 */
export async function getSubscriptionStatus(userId?: string | null) {
  const startTime = Date.now();

  try {
    const result = await paymentCache.getSubscriptionStatus(userId || null, async () => {
      const { data, error } = await supabase
        .from('user_credits')
        .select('*')
        .eq('user_id', userId || null)
        .single();

      if (error && error.code !== 'PGRST116') {
        // Not found is ok
        console.error('Error fetching subscription:', error);
        return null;
      }

      return data;
    });

    const duration = Date.now() - startTime;
    trackPerformance('getSubscriptionStatus', duration, true);

    return result;
  } catch (error) {
    const duration = Date.now() - startTime;
    trackPerformance('getSubscriptionStatus', duration, false);

    console.error('Subscription fetch failed:', error);
    return null;
  }
}

/**
 * Initialize credits for a new user
 */
export async function initializeUserCredits(userId?: string | null) {
  const startTime = Date.now();

  try {
    const { error } = await supabase.rpc('initialize_user_credits', {
      p_user_id: userId || null,
    });

    if (error) {
      console.error('Error initializing credits:', error);
      throw error;
    }

    const duration = Date.now() - startTime;
    trackPerformance('initializeUserCredits', duration, false);

    // Clear cache for this user
    invalidateCreditCache(userId || null);

    return true;
  } catch (error) {
    const duration = Date.now() - startTime;
    trackPerformance('initializeUserCredits', duration, false);

    console.error('Credit initialization failed:', error);
    return false;
  }
}

/**
 * Get performance metrics
 */
export function getPerformanceMetrics() {
  const now = Date.now();
  const recentMetrics = performanceMetrics.filter(
    (m) => now - m.timestamp < 5 * 60 * 1000 // Last 5 minutes
  );

  const grouped = recentMetrics.reduce(
    (acc, metric) => {
      if (!acc[metric.operation]) {
        acc[metric.operation] = {
          count: 0,
          totalDuration: 0,
          cachedCount: 0,
          avgDuration: 0,
          p95Duration: 0,
          p99Duration: 0,
        };
      }

      acc[metric.operation].count++;
      acc[metric.operation].totalDuration += metric.duration;
      if (metric.cached) {
        acc[metric.operation].cachedCount++;
      }

      return acc;
    },
    {} as Record<string, any>
  );

  // Calculate averages and percentiles
  Object.keys(grouped).forEach((op) => {
    const metrics = recentMetrics
      .filter((m) => m.operation === op)
      .map((m) => m.duration)
      .sort((a, b) => a - b);

    grouped[op].avgDuration = grouped[op].totalDuration / grouped[op].count;
    grouped[op].p95Duration = metrics[Math.floor(metrics.length * 0.95)] || 0;
    grouped[op].p99Duration = metrics[Math.floor(metrics.length * 0.99)] || 0;
    grouped[op].cacheHitRate = (grouped[op].cachedCount / grouped[op].count) * 100;
  });

  return {
    metrics: grouped,
    cacheStats: paymentCache.getStats(),
  };
}

/**
 * Clear all performance metrics
 */
export function clearPerformanceMetrics() {
  performanceMetrics.length = 0;
}

// Export optimized functions
const paymentCreditsOptimized = {
  checkCredits,
  useCredit,
  getSubscriptionStatus,
  initializeUserCredits,
  getPerformanceMetrics,
  clearPerformanceMetrics,
};

export default paymentCreditsOptimized;
