import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getLemonSqueezyConfig } from '@/lib/lemonsqueezy-config';
import { paymentLogger } from '@/lib/payment-logger';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export async function POST(request: NextRequest) {
  try {
    // For single-user mode
    const userId = null;
    
    // Get the stored checkout ID and session ID from the database
    const { data: userCredit } = await supabase
      .from('user_credits')
      .select('checkout_id, subscription_status, metadata')
      .is('user_id', null)
      .single();
    
    // If already has active subscription, return success
    if (userCredit?.subscription_status === 'active') {
      return NextResponse.json({
        success: true,
        message: 'Subscription already active',
        already_active: true
      });
    }
    
    const checkoutSessionId = userCredit?.metadata?.checkout_session_id;
    
    if (!userCredit?.checkout_id || !checkoutSessionId) {
      return NextResponse.json({
        success: false,
        message: 'No checkout session found. Please start a new checkout.'
      });
    }
    
    const config = getLemonSqueezyConfig();
    
    // Query Lemon Squeezy API for recent orders
    console.log('Checking for orders with session ID:', checkoutSessionId);
    
    // Get recent paid orders (last 50)
    const ordersResponse = await fetch(
      `${config.apiUrl}/orders?filter[status]=paid&page[size]=50&sort=-created_at`,
      {
        headers: {
          Accept: 'application/vnd.api+json',
          Authorization: `Bearer ${config.apiKey}`,
        },
      }
    );
    
    if (!ordersResponse.ok) {
      console.error('Failed to fetch orders:', ordersResponse.status);
      return NextResponse.json({
        success: false,
        message: 'Failed to verify orders'
      });
    }
    
    const ordersData = await ordersResponse.json();
    const orders = ordersData.data || [];
    
    // Find order with matching checkout_session_id in custom data
    const matchingOrder = orders.find((order: any) => {
      const customData = order.attributes.meta?.custom_data || {};
      console.log('Checking order', order.id, 'custom data:', customData);
      
      // Match on checkout_session_id AND tenant_id for security
      return customData.checkout_session_id === checkoutSessionId &&
             customData.tenant_id === (userId || 'single-user');
    });
    
    if (!matchingOrder) {
      console.log('No matching order found for session:', checkoutSessionId);
      return NextResponse.json({
        success: false,
        message: 'Payment not yet processed. Please wait a moment and try again.',
        pending: true
      });
    }
    
    console.log('Found matching order:', matchingOrder.id);
    
    // Extract subscription information
    const subscriptionId = matchingOrder.attributes.first_order_item?.subscription_id;
    const customerId = matchingOrder.attributes.customer_id;
    const orderId = matchingOrder.id;
    const paymentEmail = matchingOrder.attributes.user_email;
    
    // Log the verification
    paymentLogger.logOrderVerification(orderId, {
      checkoutId: userCredit.checkout_id,
      checkoutSessionId,
      paymentEmail,
      subscriptionId,
      customerId,
      customData: matchingOrder.attributes.meta?.custom_data
    });
    
    // Get customer portal URL if we have a subscription
    let customerPortalUrl = null;
    if (subscriptionId) {
      try {
        const subscriptionResponse = await fetch(
          `${config.apiUrl}/subscriptions/${subscriptionId}`,
          {
            headers: {
              Accept: 'application/vnd.api+json',
              Authorization: `Bearer ${config.apiKey}`,
            },
          }
        );
        
        if (subscriptionResponse.ok) {
          const subscriptionData = await subscriptionResponse.json();
          customerPortalUrl = subscriptionData.data.attributes.urls?.customer_portal;
        }
      } catch (error) {
        console.error('Failed to fetch subscription details:', error);
      }
    }
    
    // Update user to Pro status
    const { error: updateError } = await supabase
      .from('user_credits')
      .update({
        subscription_tier: 'pro',
        subscription_status: 'active',
        daily_limit: 100,
        subscription_id: subscriptionId,
        customer_id: customerId?.toString(),
        customer_portal_url: customerPortalUrl,
        checkout_id: null, // Clear the checkout ID after successful verification
        subscription_renewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .is('user_id', null);
    
    if (updateError) {
      console.error('Failed to update subscription:', updateError);
      return NextResponse.json({
        success: false,
        message: 'Failed to activate subscription'
      });
    }
    
    return NextResponse.json({
      success: true,
      message: 'Payment verified! Your Pro subscription is now active.',
      subscription_id: subscriptionId,
      order_id: orderId,
      daily_limit: 100
    });
    
  } catch (error) {
    console.error('Order verification error:', error);
    return NextResponse.json({
      success: false,
      message: 'Internal server error'
    }, { status: 500 });
  }
}