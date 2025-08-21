/**
 * Payment system credit management
 * Works with both single-user and multi-tenant modes
 */

import { supabaseAdmin as supabase } from './supabase';
import { paymentLogger } from './payment-logger';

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
}

/**
 * Check if user can perform AI operation (without deducting credit)
 */
export async function checkCredits(userId?: string | null): Promise<CreditCheckResult> {
  // Check if credits are disabled via environment variable
  if (process.env.DISABLE_CREDIT_LIMITS === 'true') {
    return {
      can_use_ai: true,
      credits_used: 0,
      daily_limit: 999999,
      subscription_tier: 'free',
      reset_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      remaining: 999999,
    };
  }

  try {
    const { data, error } = await supabase.rpc('can_use_ai_operation', {
      p_user_id: userId || null,
    });

    if (error) {
      console.error('Credit check error:', error);
      throw new Error(`Failed to check credits: ${error.message}`);
    }

    const result = data as CreditStatus;

    // Add helpful message based on status
    if (!result.can_use_ai) {
      paymentLogger.logCreditExhausted(userId || null, result.daily_limit);
      return {
        ...result,
        message: `Daily limit reached. You've used ${result.credits_used} of ${result.daily_limit} AI operations today. Resets at ${new Date(result.reset_at).toLocaleTimeString()}.`,
        upgrade_url: '/upgrade',
      };
    }

    return result;
  } catch (error) {
    console.error('Credit check failed:', error);
    // Return a safe default that allows operation but logs the error
    return {
      can_use_ai: true,
      credits_used: 0,
      daily_limit: 10,
      subscription_tier: 'free',
      reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      remaining: 10,
    };
  }
}

/**
 * Use an AI credit
 */
export async function useCredit(userId?: string | null): Promise<CreditCheckResult> {
  // Check if credits are disabled via environment variable
  if (process.env.DISABLE_CREDIT_LIMITS === 'true') {
    return {
      can_use_ai: true,
      credits_used: 0,
      daily_limit: 999999,
      subscription_tier: 'free',
      reset_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      remaining: 999999,
    };
  }

  try {
    const { data, error } = await supabase.rpc('use_ai_credit', {
      p_user_id: userId || null,
    });

    if (error) {
      console.error('Credit deduction error:', error);
      throw new Error(`Failed to use credit: ${error.message}`);
    }

    const result = data as CreditStatus;

    // Log credit usage
    paymentLogger.logCreditUsage(userId || null, result.credits_used, result.remaining);

    // Add warning messages at different thresholds
    if (result.remaining <= 2 && result.remaining > 0) {
      return {
        ...result,
        message: `⚠️ Only ${result.remaining} AI operations remaining today.`,
      };
    }

    return result;
  } catch (error) {
    console.error('Credit deduction failed:', error);
    throw error;
  }
}

/**
 * Get current subscription status
 */
export async function getSubscriptionStatus(userId?: string | null) {
  // Check if credits are disabled via environment variable
  if (process.env.DISABLE_CREDIT_LIMITS === 'true') {
    return {
      tenant_id: userId,
      subscription_tier: 'free',
      status: 'active',
      daily_limit: 999999,
      credits_used: 0,
      credits_reset_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
    };
  }

  try {
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('tenant_id', userId || null)
      .single();

    if (error && error.code !== 'PGRST116') {
      // Not found is ok
      console.error('Error fetching subscription:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Subscription fetch failed:', error);
    return null;
  }
}

/**
 * Initialize credits for a new user
 */
export async function initializeUserCredits(userId?: string | null) {
  try {
    const { error } = await supabase.rpc('initialize_user_credits', {
      p_user_id: userId || null,
    });

    if (error) {
      console.error('Error initializing credits:', error);
      throw error;
    }

    return true;
  } catch (error) {
    console.error('Credit initialization failed:', error);
    return false;
  }
}
