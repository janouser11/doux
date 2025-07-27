/**
 * API safety mechanisms for testing
 * Prevents excessive API calls during test runs
 */

export class APICallTracker {
  private static instance: APICallTracker;
  private callCount = 0;
  private maxCalls: number;

  private constructor() {
    this.maxCalls = parseInt(process.env.MAX_TEST_API_CALLS || '10', 10);
  }

  static getInstance(): APICallTracker {
    if (!APICallTracker.instance) {
      APICallTracker.instance = new APICallTracker();
    }
    return APICallTracker.instance;
  }

  /**
   * Record an API call and check if limit is exceeded
   */
  recordCall(apiName: string): void {
    this.callCount++;
    console.log(`API Call ${this.callCount}/${this.maxCalls}: ${apiName}`);

    if (this.callCount > this.maxCalls) {
      throw new Error(
        `API call limit exceeded! Made ${this.callCount} calls, limit is ${this.maxCalls}. ` +
          `This prevents daily request exhaustion during testing.`
      );
    }
  }

  /**
   * Get current call count
   */
  getCallCount(): number {
    return this.callCount;
  }

  /**
   * Get remaining calls
   */
  getRemainingCalls(): number {
    return Math.max(0, this.maxCalls - this.callCount);
  }

  /**
   * Reset counter (use with caution)
   */
  reset(): void {
    this.callCount = 0;
  }

  /**
   * Check if we can make another call
   */
  canMakeCall(): boolean {
    return this.callCount < this.maxCalls;
  }
}

/**
 * Decorator to track API calls in tests
 */
export function trackAPICall(apiName: string) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = function (...args: any[]) {
      if (process.env.NODE_ENV === 'test' || process.env.TEST_MODE === 'true') {
        APICallTracker.getInstance().recordCall(apiName);
      }
      return method.apply(this, args);
    };
  };
}

/**
 * Manual API call tracking for test functions
 */
export function recordTestAPICall(apiName: string): void {
  if (process.env.NODE_ENV === 'test' || process.env.TEST_MODE === 'true') {
    APICallTracker.getInstance().recordCall(apiName);
  }
}
