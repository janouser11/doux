/**
 * DateBoundaryWatcher - Service for detecting midnight crossings
 * and broadcasting date change events
 */

export type DateChangeCallback = () => void;

export class DateBoundaryWatcher {
  private static instance: DateBoundaryWatcher;
  private callbacks: Set<DateChangeCallback> = new Set();
  private checkInterval: NodeJS.Timeout | null = null;
  private lastCheckedDate: string;
  private isNearMidnight = false;
  private readonly NEAR_MIDNIGHT_THRESHOLD = 5 * 60 * 1000; // 5 minutes
  private readonly CHECK_INTERVAL_NEAR = 10 * 1000; // 10 seconds when near midnight
  private readonly CHECK_INTERVAL_FAR = 60 * 1000; // 60 seconds otherwise

  private constructor() {
    this.lastCheckedDate = this.getCurrentDateString();
    this.startWatching();
    this.setupVisibilityListener();
  }

  public static getInstance(): DateBoundaryWatcher {
    if (!DateBoundaryWatcher.instance) {
      DateBoundaryWatcher.instance = new DateBoundaryWatcher();
    }
    return DateBoundaryWatcher.instance;
  }

  /**
   * Subscribe to date change events
   */
  public subscribe(callback: DateChangeCallback): () => void {
    this.callbacks.add(callback);
    return () => {
      this.callbacks.delete(callback);
    };
  }

  /**
   * Get current date string in user's timezone
   */
  private getCurrentDateString(): string {
    return new Date().toLocaleDateString();
  }

  /**
   * Get milliseconds until next midnight in user's timezone
   */
  private getMillisecondsUntilMidnight(): number {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    return tomorrow.getTime() - now.getTime();
  }

  /**
   * Check if we're near midnight (within threshold)
   */
  private checkIfNearMidnight(): boolean {
    const msUntilMidnight = this.getMillisecondsUntilMidnight();
    return msUntilMidnight <= this.NEAR_MIDNIGHT_THRESHOLD;
  }

  /**
   * Check for date boundary crossing
   */
  private checkDateBoundary = () => {
    const currentDate = this.getCurrentDateString();

    if (currentDate !== this.lastCheckedDate) {
      console.log(`Date boundary crossed: ${this.lastCheckedDate} → ${currentDate}`);
      this.lastCheckedDate = currentDate;
      this.notifyCallbacks();
    }

    // Adjust check frequency based on proximity to midnight
    const wasNearMidnight = this.isNearMidnight;
    this.isNearMidnight = this.checkIfNearMidnight();

    if (this.isNearMidnight !== wasNearMidnight) {
      this.restartWatching();
    }
  };

  /**
   * Notify all subscribers of date change
   */
  private notifyCallbacks(): void {
    if ('requestIdleCallback' in window) {
      requestIdleCallback(() => {
        this.callbacks.forEach((callback) => {
          try {
            callback();
          } catch (error) {
            console.error('Error in date change callback:', error);
          }
        });
      });
    } else {
      // Fallback for browsers without requestIdleCallback
      setTimeout(() => {
        this.callbacks.forEach((callback) => {
          try {
            callback();
          } catch (error) {
            console.error('Error in date change callback:', error);
          }
        });
      }, 0);
    }
  }

  /**
   * Start watching for date changes
   */
  private startWatching(): void {
    const interval = this.isNearMidnight ? this.CHECK_INTERVAL_NEAR : this.CHECK_INTERVAL_FAR;

    this.checkInterval = setInterval(this.checkDateBoundary, interval);

    // Schedule exact midnight check
    if (this.isNearMidnight) {
      const msUntilMidnight = this.getMillisecondsUntilMidnight();
      setTimeout(() => {
        this.checkDateBoundary();
      }, msUntilMidnight + 1000); // Add 1 second buffer
    }
  }

  /**
   * Stop watching for date changes
   */
  private stopWatching(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
  }

  /**
   * Restart watching with new interval
   */
  private restartWatching(): void {
    this.stopWatching();
    this.startWatching();
  }

  /**
   * Setup visibility change listener to check when tab becomes active
   */
  private setupVisibilityListener(): void {
    if (typeof document === 'undefined') return;

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        // Check immediately when tab becomes visible
        this.checkDateBoundary();
      }
    });

    // Also check on focus for extra reliability
    window.addEventListener('focus', () => {
      this.checkDateBoundary();
    });
  }

  /**
   * Cleanup method
   */
  public destroy(): void {
    this.stopWatching();
    this.callbacks.clear();
  }
}

// Export singleton instance getter
export const getDateBoundaryWatcher = () => DateBoundaryWatcher.getInstance();
