import { createClient } from '@supabase/supabase-js';
import {
  HealthCheckResult,
  SubscriptionLookupResult,
  LocalDatabaseRecord,
  DiagnosticReport,
} from '../types';

const LEMON_SQUEEZY_API_BASE = 'https://api.lemonsqueezy.com/v1';

// Initialize Supabase client lazily to avoid initialization errors
function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;

  if (!url || !key) {
    console.warn('Supabase credentials not configured, local database checks will be skipped');
    return null;
  }

  return createClient(url, key);
}

/**
 * Verify API access and get accessible stores
 */
export async function verifyAPIAccess(): Promise<HealthCheckResult> {
  const apiKey = process.env.LEMONSQUEEZY_API_KEY;

  if (!apiKey) {
    return {
      apiKeyValid: false,
      storeAccess: [],
      environment: 'test',
    };
  }

  try {
    const response = await fetch(`${LEMON_SQUEEZY_API_BASE}/stores`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/vnd.api+json',
        'Content-Type': 'application/vnd.api+json',
      },
    });

    if (!response.ok) {
      return {
        apiKeyValid: false,
        storeAccess: [],
        environment: apiKey.includes('test') ? 'test' : 'production',
      };
    }

    const data = await response.json();
    const storeIds = data.data?.map((store: any) => store.id) || [];

    return {
      apiKeyValid: true,
      storeAccess: storeIds,
      environment: apiKey.includes('test') ? 'test' : 'production',
    };
  } catch (error) {
    console.error('Error verifying API access:', error);
    return {
      apiKeyValid: false,
      storeAccess: [],
      environment: 'test',
    };
  }
}

/**
 * Find a specific subscription
 */
export async function findSubscription(subscriptionId: string): Promise<SubscriptionLookupResult> {
  const apiKey = process.env.LEMONSQUEEZY_API_KEY;
  const storeId = process.env.LEMONSQUEEZY_STORE_ID || '195464';

  if (!apiKey) {
    return {
      found: false,
      searchedStores: [],
    };
  }

  const searchedStores: string[] = [];

  try {
    // First try direct lookup
    const response = await fetch(`${LEMON_SQUEEZY_API_BASE}/subscriptions/${subscriptionId}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/vnd.api+json',
        'Content-Type': 'application/vnd.api+json',
      },
    });

    searchedStores.push(storeId);

    if (response.ok) {
      const data = await response.json();
      return {
        found: true,
        store: data.data?.relationships?.store?.data?.id || storeId,
        details: data.data,
        searchedStores,
      };
    }

    // If 404, subscription doesn't exist
    if (response.status === 404) {
      return {
        found: false,
        searchedStores,
      };
    }

    // For other errors, log but continue
    console.error(`Error fetching subscription: ${response.status} ${response.statusText}`);
  } catch (error) {
    console.error('Error finding subscription:', error);
  }

  return {
    found: false,
    searchedStores,
  };
}

/**
 * Check local database for subscription record
 */
export async function checkLocalDatabase(subscriptionId: string): Promise<LocalDatabaseRecord> {
  const supabase = getSupabaseClient();

  if (!supabase) {
    // If no database configured, return not found
    return { exists: false };
  }

  try {
    // Try to find in user_credits table
    const { data, error } = await supabase
      .from('user_credits')
      .select('subscription_id, customer_id, subscription_status, updated_at')
      .eq('subscription_id', subscriptionId)
      .single();

    if (error || !data) {
      return { exists: false };
    }

    return {
      exists: true,
      storeId: process.env.LEMONSQUEEZY_STORE_ID || '195464',
      lastSync: data.updated_at,
      customerId: data.customer_id,
      status: data.subscription_status,
    };
  } catch (error) {
    console.error('Error checking local database:', error);
    return { exists: false };
  }
}

/**
 * Generate comprehensive diagnostic report
 */
export async function generateDiagnosticReport(subscriptionId: string): Promise<DiagnosticReport> {
  const timestamp = new Date().toISOString();

  try {
    // Run all diagnostics in parallel for speed
    const [healthCheck, subscriptionLookup, localRecord] = await Promise.all([
      verifyAPIAccess(),
      findSubscription(subscriptionId),
      checkLocalDatabase(subscriptionId),
    ]);

    // Determine status and diagnosis
    let status: DiagnosticReport['status'] = 'NOT_FOUND';
    let diagnosis = '';
    let recommendedActions: string[] = [];

    if (!healthCheck.apiKeyValid) {
      status = 'ERROR';
      diagnosis = 'API key is invalid or not configured properly.';
      recommendedActions = [
        'Verify LEMONSQUEEZY_API_KEY environment variable is set',
        'Ensure API key has proper permissions',
        'Check if using test API key for test subscriptions',
      ];
    } else if (subscriptionLookup.found) {
      status = 'FOUND';
      diagnosis = `Subscription found in store ${subscriptionLookup.store}.`;
      if (!localRecord.exists) {
        recommendedActions.push('Sync subscription to local database');
      }
    } else {
      // Subscription not found in Lemon Squeezy
      if (localRecord.exists) {
        diagnosis =
          'Subscription exists locally but not in Lemon Squeezy. Likely deleted from dashboard.';
        recommendedActions = [
          'Remove orphaned local record',
          'Check Lemon Squeezy audit logs for deletion',
          'Verify webhook configuration for subscription.deleted events',
        ];
      } else {
        diagnosis = 'Subscription not found in Lemon Squeezy or local database.';
        recommendedActions = [
          'Verify subscription ID is correct',
          'Check if subscription was created in a different store',
          'Review subscription creation logs',
        ];
      }
    }

    return {
      timestamp,
      subscriptionId,
      status,
      searchResults: {
        storesChecked: subscriptionLookup.searchedStores,
        apiKeyValid: healthCheck.apiKeyValid,
        apiKeyStoreAccess: healthCheck.storeAccess,
        localDatabaseRecord: localRecord,
      },
      diagnosis,
      recommendedActions,
    };
  } catch (error) {
    return {
      timestamp,
      subscriptionId,
      status: 'ERROR',
      searchResults: {
        storesChecked: [],
        apiKeyValid: false,
        apiKeyStoreAccess: [],
        localDatabaseRecord: { exists: false },
      },
      diagnosis: 'An error occurred during diagnostic.',
      recommendedActions: ['Check logs for detailed error information'],
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
