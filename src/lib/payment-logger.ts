/**
 * Payment system logging utility
 * Provides structured logging for critical payment operations
 */

import { supabaseAdmin } from './supabase';

export type LogLevel = 'info' | 'warning' | 'error' | 'critical';

export type LogCategory =
  | 'credit_usage'
  | 'subscription_change'
  | 'webhook_processing'
  | 'payment_failure'
  | 'system_error'
  | 'order_verification';

interface PaymentLog {
  level: LogLevel;
  category: LogCategory;
  message: string;
  metadata?: Record<string, any>;
  user_id?: string | null;
  error?: Error | unknown;
}

class PaymentLogger {
  private isDevelopment = process.env.NODE_ENV === 'development';

  /**
   * Log a payment-related event
   */
  async log(params: PaymentLog): Promise<void> {
    const { level, category, message, metadata, user_id, error } = params;

    // Console logging
    const logMessage = `[PAYMENT-${level.toUpperCase()}] [${category}] ${message}`;
    const logData: any = {
      timestamp: new Date().toISOString(),
      user_id,
      metadata,
    };

    if (error) {
      logData.error = error instanceof Error ? error.message : String(error);
    }

    // Use appropriate console method based on level
    switch (level) {
      case 'error':
      case 'critical':
        console.error(logMessage, logData);
        break;
      case 'warning':
        console.warn(logMessage, logData);
        break;
      default:
        console.log(logMessage, logData);
    }

    // In production, also log to database for persistence
    if (!this.isDevelopment || level === 'critical') {
      try {
        await this.logToDatabase(params);
      } catch (dbError) {
        console.error('[PAYMENT-LOGGER] Failed to log to database:', dbError);
      }
    }

    // For critical errors, could also send alerts (email, Slack, etc.)
    if (level === 'critical') {
      await this.sendAlert(params);
    }
  }

  /**
   * Log to database for persistence and analytics
   */
  private async logToDatabase(params: PaymentLog): Promise<void> {
    const { level, category, message, metadata, user_id, error } = params;

    // Create a payment_logs table if needed, or use existing logging infrastructure
    const logEntry: any = {
      level,
      category,
      message,
      metadata: metadata || {},
      user_id,
      created_at: new Date().toISOString(),
    };

    if (error) {
      logEntry.metadata.error =
        error instanceof Error
          ? {
              message: error.message,
              stack: error.stack,
              name: error.name,
            }
          : { message: String(error) };
    }

    // For now, we'll store logs in the subscription_events table with a special event_type
    await supabaseAdmin.from('subscription_events').insert({
      user_id,
      event_type: `log_${category}`,
      event_data: logEntry,
      processed_at: new Date().toISOString(),
    });
  }

  /**
   * Send alerts for critical issues
   */
  private async sendAlert(params: PaymentLog): Promise<void> {
    // In a real implementation, this would send to:
    // - Email alerts
    // - Slack notifications
    // - PagerDuty
    // - etc.

    console.error('[CRITICAL ALERT]', {
      message: params.message,
      category: params.category,
      metadata: params.metadata,
    });
  }

  // Convenience methods for common logging scenarios

  logCreditUsage(user_id: string | null, credits_used: number, remaining: number): void {
    this.log({
      level: 'info',
      category: 'credit_usage',
      message: `Credit used: ${credits_used} used, ${remaining} remaining`,
      user_id,
      metadata: { credits_used, remaining },
    });
  }

  logCreditExhausted(user_id: string | null, daily_limit: number): void {
    this.log({
      level: 'warning',
      category: 'credit_usage',
      message: `Daily credit limit exhausted (${daily_limit})`,
      user_id,
      metadata: { daily_limit },
    });
  }

  logSubscriptionChange(
    user_id: string | null,
    from_tier: string,
    to_tier: string,
    event_type: string
  ): void {
    this.log({
      level: 'info',
      category: 'subscription_change',
      message: `Subscription changed from ${from_tier} to ${to_tier}`,
      user_id,
      metadata: { from_tier, to_tier, event_type },
    });
  }

  logWebhookReceived(event_type: string, subscription_id: string): void {
    this.log({
      level: 'info',
      category: 'webhook_processing',
      message: `Webhook received: ${event_type}`,
      metadata: { event_type, subscription_id },
    });
  }

  logWebhookError(event_type: string, error: Error | unknown): void {
    this.log({
      level: 'error',
      category: 'webhook_processing',
      message: `Webhook processing failed: ${event_type}`,
      error,
      metadata: { event_type },
    });
  }

  logWebhookProcessed(event_type: string, event_id: string, duration: number): void {
    this.log({
      level: 'info',
      category: 'webhook_processing',
      message: `Webhook processed successfully: ${event_type}`,
      metadata: { event_type, event_id, duration_ms: duration },
    });
  }

  logPaymentFailure(user_id: string | null, reason: string, metadata?: Record<string, any>): void {
    this.log({
      level: 'critical',
      category: 'payment_failure',
      message: `Payment failed: ${reason}`,
      user_id,
      metadata,
    });
  }

  logOrderVerification(order_id: string, metadata?: Record<string, any>): void {
    this.log({
      level: 'info',
      category: 'order_verification',
      message: `Order verification attempted: ${order_id}`,
      metadata: { order_id, ...metadata },
    });
  }

  logSystemError(error: Error | unknown, context: string): void {
    this.log({
      level: 'critical',
      category: 'system_error',
      message: `System error in ${context}`,
      error,
      metadata: { context },
    });
  }

  logSubscriptionEvent(params: {
    type: string;
    userId: string | null;
    email?: string;
    tier?: string;
    subscriptionId?: string;
    source?: string;
    timestamp?: string;
  }): void {
    this.log({
      level: 'info',
      category: 'subscription_change',
      message: `Subscription event: ${params.type}`,
      user_id: params.userId,
      metadata: params,
    });
  }
}

// Export singleton instance
export const paymentLogger = new PaymentLogger();
