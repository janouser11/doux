import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { createClient } from '@supabase/supabase-js';
import { paymentLogger } from '@/lib/payment-logger';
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

export async function POST(req: NextRequest) {
  console.log('[verify-payment] === Starting payment verification ===');
  
  try {
    // Get session from NextAuth
    const session = await getServerSession(authOptions);
    const authenticatedSession = requireAuthentication(session);
    
    const tenantId = authenticatedSession.user.tenant_id;
    const userEmail = authenticatedSession.user.email;

    console.log('[verify-payment] User details:', {
      tenantId: tenantId ? `${tenantId.substring(0, 8)}...` : 'null',
      email: userEmail,
    });

    // Get optional parameters from request
    const body = await req.json();
    const { checkoutId, orderId, subscriptionId } = body;
    
    console.log('[verify-payment] Request parameters:', {
      checkoutId,
      orderId,
      subscriptionId,
    });

    // If we have a subscription ID, try to verify it with Lemon Squeezy
    if (subscriptionId) {
      try {
        const config = getLemonSqueezyConfig();
        const response = await fetch(
          `${config.apiUrl}/subscriptions/${subscriptionId}`,
          {
            headers: {
              Accept: 'application/vnd.api+json',
              Authorization: `Bearer ${config.apiKey}`,
            },
          }
        );

        if (response.ok) {
          const data = await response.json();
          const subscription = data.data;
          
          console.log('[verify-payment] Found subscription in Lemon Squeezy:', {
            id: subscription.id,
            status: subscription.attributes.status,
            userEmail: subscription.attributes.user_email,
          });

          // Verify email matches
          if (subscription.attributes.user_email === userEmail) {
            // Update local database
            const { error: updateError } = await supabase
              .from('user_credits')
              .update({
                subscription_tier: 'pro',
                daily_limit: 100,
                subscription_status: 'active',
                subscription_id: subscription.id,
                customer_id: subscription.attributes.customer_id.toString(),
                updated_at: new Date().toISOString(),
              })
              .eq('user_id', tenantId);

            if (!updateError) {
              console.log('[verify-payment] Successfully updated subscription');
              
              paymentLogger.logSubscriptionEvent({
                type: 'subscription_verified',
                userId: tenantId,
                email: userEmail,
                subscriptionId: subscription.id,
                source: 'manual_verification',
              });

              return NextResponse.json({
                success: true,
                message: 'Subscription verified and activated',
              });
            }
          }
        }
      } catch (error) {
        console.error('[verify-payment] Error verifying with Lemon Squeezy:', error);
      }
    }

    // Fallback: Check if webhook has already processed the subscription
    const { data: currentStatus } = await supabase
      .from('user_credits')
      .select('subscription_tier, subscription_status, subscription_id')
      .eq('user_id', tenantId)
      .single();

    if (currentStatus?.subscription_tier === 'pro') {
      console.log('[verify-payment] User already has Pro subscription');
      return NextResponse.json({
        success: true,
        message: 'Subscription already active',
        already_upgraded: true,
      });
    }

    // Payment not yet processed
    return NextResponse.json({
      success: false,
      message: 'Payment verification pending. Please wait for confirmation email or try again in a few moments.',
    });

  } catch (error) {
    console.error('[verify-payment] Unexpected error:', error);
    paymentLogger.logSystemError(error as Error, 'verify_payment');
    
    return NextResponse.json(
      { 
        error: 'internal_error',
        message: 'An error occurred during verification',
      },
      { status: 500 }
    );
  }
}