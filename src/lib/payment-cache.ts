/**
 * Payment system caching layer
 * Implements in-memory caching with stale-while-revalidate pattern
 */

import { CreditStatus } from './payment-credits';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  stale: boolean;
}

interface CacheOptions {
  ttl: number; // Time to live in milliseconds
  staleTtl: number; // Time to serve stale data while revalidating
}

class PaymentCache {
  private cache = new Map<string, CacheEntry<any>>();
  private pendingRequests = new Map<string, Promise<any>>();

  // Default cache times
  private readonly CREDIT_STATUS_TTL = 30 * 1000; // 30 seconds
  private readonly CREDIT_STATUS_STALE_TTL = 60 * 1000; // 60 seconds
  private readonly SUBSCRIPTION_STATUS_TTL = 5 * 60 * 1000; // 5 minutes

  /**
   * Get cached credit status with stale-while-revalidate
   */
  async getCreditStatus(
    userId: string | null,
    fetcher: () => Promise<CreditStatus>
  ): Promise<CreditStatus> {
    const key = `credit_status:${userId || 'null'}`;
    const options: CacheOptions = {
      ttl: this.CREDIT_STATUS_TTL,
      staleTtl: this.CREDIT_STATUS_STALE_TTL,
    };

    return this.getWithCache(key, fetcher, options);
  }

  /**
   * Get cached subscription status
   */
  async getSubscriptionStatus<T>(userId: string | null, fetcher: () => Promise<T>): Promise<T> {
    const key = `subscription_status:${userId || 'null'}`;
    const options: CacheOptions = {
      ttl: this.SUBSCRIPTION_STATUS_TTL,
      staleTtl: this.SUBSCRIPTION_STATUS_TTL * 2,
    };

    return this.getWithCache(key, fetcher, options);
  }

  /**
   * Clear credit-related cache for a user
   */
  clearCreditCache(userId: string | null): void {
    const creditKey = `credit_status:${userId || 'null'}`;
    const subKey = `subscription_status:${userId || 'null'}`;

    this.cache.delete(creditKey);
    this.cache.delete(subKey);
  }

  /**
   * Clear all cache entries
   */
  clearAll(): void {
    this.cache.clear();
    this.pendingRequests.clear();
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    hits: number;
    misses: number;
    staleHits: number;
  } {
    const stats = {
      size: this.cache.size,
      hits: 0,
      misses: 0,
      staleHits: 0,
    };

    // In production, you'd track these metrics
    return stats;
  }

  /**
   * Generic cache getter with request deduplication
   */
  private async getWithCache<T>(
    key: string,
    fetcher: () => Promise<T>,
    options: CacheOptions
  ): Promise<T> {
    // Check if we have a pending request for this key
    const pending = this.pendingRequests.get(key);
    if (pending) {
      return pending;
    }

    const now = Date.now();
    const cached = this.cache.get(key);

    // If we have fresh data, return it immediately
    if (cached && now - cached.timestamp < options.ttl) {
      return cached.data;
    }

    // If we have stale data and it's within stale TTL
    if (cached && now - cached.timestamp < options.staleTtl) {
      // Return stale data immediately
      if (!cached.stale) {
        // Mark as stale and trigger background refresh
        cached.stale = true;
        this.refreshInBackground(key, fetcher, options);
      }
      return cached.data;
    }

    // No cache or too old - fetch new data
    return this.fetchAndCache(key, fetcher, options);
  }

  /**
   * Fetch data and cache it, with request deduplication
   */
  private async fetchAndCache<T>(
    key: string,
    fetcher: () => Promise<T>,
    options: CacheOptions
  ): Promise<T> {
    try {
      // Create promise and store it to deduplicate requests
      const promise = fetcher();
      this.pendingRequests.set(key, promise);

      const data = await promise;

      // Cache the result
      this.cache.set(key, {
        data,
        timestamp: Date.now(),
        stale: false,
      });

      return data;
    } finally {
      // Always clean up pending request
      this.pendingRequests.delete(key);
    }
  }

  /**
   * Refresh cache in background without blocking
   */
  private async refreshInBackground<T>(
    key: string,
    fetcher: () => Promise<T>,
    options: CacheOptions
  ): Promise<void> {
    // Don't wait for this to complete
    this.fetchAndCache(key, fetcher, options).catch((error) => {
      console.error(`Background refresh failed for ${key}:`, error);
      // On error, mark cache entry as fresh again to prevent repeated failures
      const cached = this.cache.get(key);
      if (cached) {
        cached.stale = false;
      }
    });
  }
}

// Export singleton instance
export const paymentCache = new PaymentCache();

// Export cache warming utilities
export async function warmCreditCache(
  userId: string | null,
  fetcher: () => Promise<CreditStatus>
): Promise<void> {
  await paymentCache.getCreditStatus(userId, fetcher);
}

export function invalidateCreditCache(userId: string | null): void {
  paymentCache.clearCreditCache(userId);
}
