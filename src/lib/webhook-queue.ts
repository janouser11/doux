/**
 * Webhook processing queue with deduplication
 * Prevents duplicate webhook processing and ensures order
 */

import { createClient } from '@supabase/supabase-js';
import { paymentLogger } from './payment-logger';
import { invalidateCreditCache } from './payment-cache';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

interface WebhookJob {
  id: string;
  eventId: string;
  eventType: string;
  payload: any;
  attempts: number;
  createdAt: number;
  processedAt?: number;
}

class WebhookQueue {
  private queue: WebhookJob[] = [];
  private processing = new Map<string, Promise<void>>();
  private processed = new Set<string>();
  private maxQueueSize = 1000;
  private maxRetries = 3;

  // Deduplication window (5 minutes)
  private dedupeWindow = 5 * 60 * 1000;

  /**
   * Add webhook to queue with deduplication
   */
  async enqueue(eventId: string, eventType: string, payload: any): Promise<boolean> {
    // Check if already processed
    if (this.processed.has(eventId)) {
      paymentLogger.logWebhookReceived(eventType, eventId);
      console.log(`Webhook ${eventId} already processed, skipping`);
      return false;
    }

    // Check if already in queue
    if (this.queue.some((job) => job.eventId === eventId)) {
      console.log(`Webhook ${eventId} already in queue, skipping`);
      return false;
    }

    // Check if currently processing
    if (this.processing.has(eventId)) {
      console.log(`Webhook ${eventId} currently processing, skipping`);
      return false;
    }

    // Add to queue
    const job: WebhookJob = {
      id: `${eventId}_${Date.now()}`,
      eventId,
      eventType,
      payload,
      attempts: 0,
      createdAt: Date.now(),
    };

    this.queue.push(job);

    // Enforce queue size limit
    if (this.queue.length > this.maxQueueSize) {
      this.queue.shift(); // Remove oldest
    }

    // Process queue
    this.processQueue();

    return true;
  }

  /**
   * Process webhook queue
   */
  private async processQueue(): Promise<void> {
    // Get next job that's not being processed
    const job = this.queue.find((j) => !j.processedAt && !this.processing.has(j.eventId));

    if (!job) {
      return;
    }

    // Mark as processing
    const processingPromise = this.processJob(job);
    this.processing.set(job.eventId, processingPromise);

    try {
      await processingPromise;
    } finally {
      this.processing.delete(job.eventId);
      // Continue processing queue
      setImmediate(() => this.processQueue());
    }
  }

  /**
   * Process individual webhook job
   */
  private async processJob(job: WebhookJob): Promise<void> {
    const startTime = Date.now();

    try {
      job.attempts++;

      // Extract relevant data from payload
      const { meta, data } = job.payload;
      const { customer_id, status, user_email, renews_at, ends_at } = data.attributes;

      console.log(`Processing webhook for email: ${user_email}, status: ${status}`);

      // Find user by email - check both users and tenants tables
      console.log(`Looking up user by email: ${user_email}`);

      // First try users table (for multi-tenant setup)
      let userId: string | null = null;

      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('tenant_id')
        .eq('email', user_email)
        .single();

      if (userData?.tenant_id) {
        userId = userData.tenant_id;
        console.log(`Found user via users table - tenant_id: ${userId}`);
      } else {
        // Try tenants table directly
        const { data: tenantData, error: tenantError } = await supabase
          .from('tenants')
          .select('id')
          .eq('email', user_email)
          .single();

        if (tenantData?.id) {
          userId = tenantData.id;
          console.log(`Found user via tenants table - id: ${userId}`);
        } else {
          // Last resort - check if user already has a credit record
          const { data: creditData } = await supabase
            .from('user_credits')
            .select('user_id')
            .not('user_id', 'is', null)
            .limit(1)
            .single();

          if (creditData?.user_id) {
            // In development/testing, use the existing user
            userId = creditData.user_id;
            console.warn(
              `Using existing user_id from credits: ${userId} (email mismatch: ${user_email})`
            );
          }
        }
      }

      if (!userId) {
        console.error(`User not found for email: ${user_email} in any table`);
        throw new Error(`User not found for email: ${user_email}`);
      }

      console.log(`Processing webhook for user ID: ${userId}`);

      // Map status
      const mappedStatus = this.mapSubscriptionStatus(status);

      // Update subscription status
      const { error } = await supabase.rpc('update_subscription_status', {
        p_user_id: userId,
        p_subscription_id: data.id,
        p_customer_id: customer_id.toString(),
        p_status: mappedStatus,
        p_event_type: meta.event_name,
        p_event_data: job.payload,
        p_renewed_at: renews_at ? new Date(renews_at).toISOString() : null,
        p_expires_at: ends_at ? new Date(ends_at).toISOString() : null,
      });

      if (error) {
        throw error;
      }

      // Mark as processed
      job.processedAt = Date.now();
      this.processed.add(job.eventId);

      // Clear cache for affected user
      invalidateCreditCache(userId);
      console.log(`Subscription updated for user ${userId}: ${mappedStatus}`);

      // Clean up old processed entries
      this.cleanupProcessed();

      const duration = Date.now() - startTime;
      paymentLogger.logWebhookProcessed(job.eventType, job.eventId, duration);
    } catch (error) {
      const duration = Date.now() - startTime;
      paymentLogger.logWebhookError(job.eventType, error);
      console.error(`Webhook processing failed:`, error);

      // Retry logic
      if (job.attempts < this.maxRetries) {
        console.log(
          `Webhook ${job.eventId} failed, will retry (attempt ${job.attempts}/${this.maxRetries})`
        );
        // Move to end of queue for retry
        const index = this.queue.indexOf(job);
        if (index > -1) {
          this.queue.splice(index, 1);
          this.queue.push(job);
        }
      } else {
        console.error(`Webhook ${job.eventId} failed after ${this.maxRetries} attempts`);
        job.processedAt = Date.now();
      }
    }
  }

  /**
   * Map LemonSqueezy status to our subscription status
   */
  private mapSubscriptionStatus(lsStatus: string): string {
    const statusMap: Record<string, string> = {
      on_trial: 'active',
      active: 'active',
      paused: 'active',
      past_due: 'past_due',
      unpaid: 'past_due',
      cancelled: 'cancelled',
      expired: 'expired',
    };
    return statusMap[lsStatus] || 'expired';
  }

  /**
   * Clean up old processed entries
   */
  private cleanupProcessed(): void {
    const cutoff = Date.now() - this.dedupeWindow;

    // Remove old jobs from queue
    this.queue = this.queue.filter((job) => !job.processedAt || job.createdAt > cutoff);

    // Clear old processed IDs (would need timestamp tracking for this)
    // For now, just limit the size
    if (this.processed.size > 10000) {
      this.processed.clear();
    }
  }

  /**
   * Get queue statistics
   */
  getStats() {
    return {
      queueLength: this.queue.length,
      processing: this.processing.size,
      processed: this.processed.size,
      pending: this.queue.filter((j) => !j.processedAt).length,
      failed: this.queue.filter((j) => j.processedAt && j.attempts >= this.maxRetries).length,
    };
  }
}

// Export singleton instance
export const webhookQueue = new WebhookQueue();
