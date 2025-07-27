import { NextRequest, NextResponse } from 'next/server';
import { getSessionFromCookie } from '@/lib/auth';
import { getLemonSqueezyConfig } from '@/lib/lemonsqueezy-config';
import { supabaseAdmin } from '@/lib/supabase';
import { paymentLogger } from '@/lib/payment-logger';

export async function POST(req: NextRequest) {
  try {
    // Verify user is authenticated
    const session = await getSessionFromCookie();
    if (!session || !session.authenticated) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get order_id from request body
    const { order_id } = await req.json();
    if (!order_id) {
      return NextResponse.json({ error: 'Order ID is required' }, { status: 400 });
    }

    const config = getLemonSqueezyConfig();
    
    // Fetch order details from Lemon Squeezy
    console.log('Verifying order:', order_id);
    
    const response = await fetch(`${config.apiUrl}/orders/${order_id}`, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.api+json',
        Authorization: `Bearer ${config.apiKey}`,
      },
    });

    if (!response.ok) {
      console.error('Failed to fetch order:', response.status);
      return NextResponse.json(
        { error: 'Failed to verify order' },
        { status: response.status }
      );
    }

    const orderData = await response.json();
    const order = orderData.data;

    // Verify order status
    if (order.attributes.status !== 'paid') {
      return NextResponse.json(
        { error: 'Order is not paid', status: order.attributes.status },
        { status: 400 }
      );
    }

    // Extract subscription information
    const subscriptionId = order.attributes.first_order_item?.subscription_id || null;
    const customerId = order.attributes.customer_id;
    const userEmail = order.attributes.user_email;
    
    // For single-user mode, we use null as user_id
    const userId = null;

    // Log the verification attempt
    paymentLogger.logOrderVerification(order_id, {
      status: order.attributes.status,
      subscriptionId,
      customerId,
      userEmail,
    });

    // Activate subscription in database
    const { data, error } = await supabaseAdmin.rpc('verify_and_activate_subscription', {
      p_user_id: userId,
      p_order_id: order_id,
      p_subscription_id: subscriptionId,
      p_customer_id: customerId,
    });

    if (error) {
      console.error('Database error:', error);
      return NextResponse.json(
        { error: 'Failed to activate subscription' },
        { status: 500 }
      );
    }

    // If subscription was already active, that's okay
    if (!data.success && data.message.includes('already has an active subscription')) {
      return NextResponse.json({
        success: true,
        message: 'Subscription is already active',
        subscription_id: data.subscription_id,
        daily_limit: 100,
      });
    }

    // Return success response
    return NextResponse.json({
      success: true,
      message: 'Subscription activated successfully',
      subscription_id: subscriptionId,
      daily_limit: 100,
      order_status: order.attributes.status,
    });

  } catch (error) {
    console.error('Order verification error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}