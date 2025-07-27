import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { createClient } from '@supabase/supabase-js';
import { getLemonSqueezyConfig } from '@/lib/lemonsqueezy-config';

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

/**
 * Diagnostic endpoint to help debug subscription issues
 * Especially useful when user has multiple subscriptions
 */
export async function GET(req: NextRequest) {
  try {
    // Get session from NextAuth
    const session = await getServerSession(authOptions);

    // Check authentication
    let authenticatedSession;
    try {
      authenticatedSession = requireAuthentication(session);
    } catch (error) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = authenticatedSession.user.tenant_id;
    const userEmail = authenticatedSession.user.email;
    const config = getLemonSqueezyConfig();

    console.log('=== SUBSCRIPTION DIAGNOSIS ===');
    console.log('User ID:', userId);
    console.log('User Email:', userEmail);
    console.log('Environment:', process.env.NODE_ENV);

    // 1. Get local subscription data
    const { data: userCredits, error: fetchError } = await supabase
      .from('user_credits')
      .select('*')
      .eq('user_id', userId)
      .single();

    const localData = {
      hasRecord: !!userCredits,
      subscription_id: userCredits?.subscription_id || null,
      customer_id: userCredits?.customer_id || null,
      subscription_status: userCredits?.subscription_status || null,
      subscription_tier: userCredits?.subscription_tier || 'free',
      last_webhook_event: userCredits?.last_webhook_event || null,
      expires_at: userCredits?.subscription_expires_at || null,
    };

    console.log('Local subscription data:', localData);

    // 2. Check if we can fetch from Lemon Squeezy
    let remoteData = null;
    let apiKeyInfo = {
      exists: !!config.apiKey,
      type: 'Cannot determine from key format (check Lemon Squeezy dashboard)',
      preview: config.apiKey ? `${config.apiKey.substring(0, 10)}...` : 'not set',
      note: 'Test/Live mode is determined by which environment the key was created in',
    };

    if (localData.subscription_id && config.apiKey) {
      try {
        const fetchUrl = `${config.apiUrl}/subscriptions/${localData.subscription_id}`;
        const response = await fetch(fetchUrl, {
          method: 'GET',
          headers: {
            Accept: 'application/vnd.api+json',
            Authorization: `Bearer ${config.apiKey}`,
          },
        });

        if (response.ok) {
          const responseData = await response.json();
          const subscription = responseData?.data;

          remoteData = {
            found: true,
            id: subscription?.id,
            status: subscription?.attributes?.status,
            cancelled: subscription?.attributes?.cancelled,
            ends_at: subscription?.attributes?.ends_at,
            renews_at: subscription?.attributes?.renews_at,
            customer_id: subscription?.relationships?.customer?.data?.id,
          };
        } else {
          remoteData = {
            found: false,
            error: `HTTP ${response.status}`,
            isTestSubscription: localData.subscription_id?.includes('test'),
            apiKeyMismatch:
              (localData.subscription_id?.includes('test') &&
                !config.apiKey?.toLowerCase().includes('test')) ||
              (!localData.subscription_id?.includes('test') &&
                config.apiKey?.toLowerCase().includes('test')),
          };
        }
      } catch (error) {
        remoteData = {
          found: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }

    // 3. Try to list all subscriptions for this customer (if we have customer_id)
    let allSubscriptions = null;
    if (localData.customer_id && config.apiKey) {
      try {
        const listUrl = `${config.apiUrl}/subscriptions?filter[customer_id]=${localData.customer_id}`;
        console.log('Listing all subscriptions for customer:', localData.customer_id);

        const listResponse = await fetch(listUrl, {
          method: 'GET',
          headers: {
            Accept: 'application/vnd.api+json',
            Authorization: `Bearer ${config.apiKey}`,
          },
        });

        if (listResponse.ok) {
          const listData = await listResponse.json();
          allSubscriptions = {
            found: true,
            count: listData.data?.length || 0,
            subscriptions:
              listData.data?.map((sub: any) => ({
                id: sub.id,
                status: sub.attributes?.status,
                created_at: sub.attributes?.created_at,
                product_name: sub.attributes?.product_name,
                test_mode: sub.attributes?.test_mode,
              })) || [],
          };
          console.log(`Found ${allSubscriptions.count} subscriptions for customer`);
        } else {
          allSubscriptions = {
            found: false,
            error: `Failed to list subscriptions: HTTP ${listResponse.status}`,
          };
        }
      } catch (error) {
        allSubscriptions = {
          found: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    }

    // 4. Diagnosis and recommendations
    const diagnosis: {
      issues: string[];
      recommendations: string[];
      multipleSubscriptionWarning?: string;
    } = {
      issues: [],
      recommendations: [],
    };

    // Check for common issues
    if (!localData.hasRecord) {
      diagnosis.issues.push('No subscription record found in database');
      diagnosis.recommendations.push('Create a new subscription through the upgrade page');
    }

    if (localData.subscription_id && !remoteData?.found) {
      diagnosis.issues.push('Subscription exists locally but not found at Lemon Squeezy');

      if (remoteData?.apiKeyMismatch) {
        diagnosis.issues.push('API key type mismatch detected');
        diagnosis.recommendations.push(
          localData.subscription_id?.includes('test')
            ? 'Use a TEST API key to access test subscriptions'
            : 'Use a LIVE API key to access live subscriptions'
        );
      } else {
        diagnosis.recommendations.push('Use the Sync Status button to clear invalid subscription');
      }
    }

    if (localData.subscription_status === 'cancelled' && localData.subscription_id) {
      diagnosis.issues.push('Subscription is marked as cancelled locally');
      diagnosis.recommendations.push('Verify cancellation status with Sync Status button');
    }

    // Note about multiple subscriptions
    diagnosis.multipleSubscriptionWarning =
      'IMPORTANT: This system supports only ONE subscription per user. ' +
      'If you have multiple Lemon Squeezy subscriptions with the same email, ' +
      'only the most recently updated one will be active. ' +
      'Cancel any extra subscriptions in Lemon Squeezy dashboard.';

    // Check if there are multiple subscriptions
    if (allSubscriptions?.found && allSubscriptions.count > 1) {
      diagnosis.issues.push(`Found ${allSubscriptions.count} subscriptions for this customer`);
      diagnosis.recommendations.push(
        'You have multiple subscriptions. Consider cancelling old/inactive ones in Lemon Squeezy dashboard.'
      );

      // Check if local subscription ID matches any active subscription
      const activeSubscriptions = allSubscriptions.subscriptions.filter(
        (sub: any) => sub.status === 'active' || sub.status === 'on_trial'
      );

      if (activeSubscriptions.length > 0 && localData.subscription_id) {
        const localIdExists = allSubscriptions.subscriptions.some(
          (sub: any) => sub.id === localData.subscription_id
        );

        if (!localIdExists) {
          diagnosis.issues.push(
            'Local subscription ID does not match any of your Lemon Squeezy subscriptions'
          );
          diagnosis.recommendations.push(
            `Update to use one of your active subscriptions: ${activeSubscriptions.map((s: any) => s.id).join(', ')}`
          );
        }
      }
    }

    return NextResponse.json({
      success: true,
      user: {
        id: userId,
        email: userEmail,
      },
      environment: {
        nodeEnv: process.env.NODE_ENV,
        isTestMode: config.isTestMode,
        storeId: config.storeId,
      },
      apiKey: apiKeyInfo,
      localSubscription: localData,
      remoteSubscription: remoteData,
      allSubscriptions,
      diagnosis,
    });
  } catch (error) {
    console.error('Subscription diagnosis error:', error);
    return NextResponse.json(
      {
        error: 'Failed to diagnose subscription',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
