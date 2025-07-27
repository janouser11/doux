import { findSubscription } from './diagnostic';

/**
 * Validate subscription ID format
 * Lemon Squeezy uses numeric IDs
 */
export function validateSubscriptionIdFormat(subscriptionId: string): {
  valid: boolean;
  error?: string;
} {
  if (!subscriptionId) {
    return { valid: false, error: 'Subscription ID is required' };
  }

  // Check if it's numeric (Lemon Squeezy format)
  if (!/^\d+$/.test(subscriptionId)) {
    return { 
      valid: false, 
      error: `Invalid subscription ID format. Expected numeric ID but got: ${subscriptionId}` 
    };
  }

  return { valid: true };
}

/**
 * Verify subscription exists in Lemon Squeezy before storing
 */
export async function verifySubscriptionExists(subscriptionId: string): Promise<{
  exists: boolean;
  error?: string;
}> {
  try {
    // Validate format first
    const formatValidation = validateSubscriptionIdFormat(subscriptionId);
    if (!formatValidation.valid) {
      return { exists: false, error: formatValidation.error };
    }

    // Check if exists in Lemon Squeezy
    const result = await findSubscription(subscriptionId);
    
    if (!result.found) {
      return { 
        exists: false, 
        error: `Subscription ${subscriptionId} not found in Lemon Squeezy` 
      };
    }

    return { exists: true };
  } catch (error) {
    return { 
      exists: false, 
      error: `Failed to verify subscription: ${error instanceof Error ? error.message : 'Unknown error'}` 
    };
  }
}

/**
 * Subscription creation guard
 * Use this before storing any new subscription in the database
 */
export async function guardSubscriptionCreation(subscriptionId: string): Promise<void> {
  const verification = await verifySubscriptionExists(subscriptionId);
  
  if (!verification.exists) {
    throw new Error(`Cannot store subscription: ${verification.error}`);
  }
}

/**
 * Example usage in your subscription creation flow:
 * 
 * try {
 *   await guardSubscriptionCreation(subscriptionId);
 *   // Safe to store in database now
 *   await supabase.from('user_credits').insert({ subscription_id: subscriptionId, ... });
 * } catch (error) {
 *   console.error('Invalid subscription:', error);
 * }
 */