import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { supabaseAdmin } from '@/lib/supabase';

// Event types we handle
type WebhookEventType =
  | 'order_created'
  | 'subscription_created'
  | 'subscription_payment_success'
  | 'subscription_updated'
  | 'subscription_cancelled'
  | 'subscription_expired';

interface WebhookPayload {
  meta: {
    event_name: WebhookEventType;
    custom_data?: {
      user_id?: string;
    };
  };
  data: {
    id: string;
    attributes: {
      status?: string;
      customer_id?: number;
      identifier?: string;
      user_email?: string;
      variant_id?: number;
      order_id?: number;
      subscription_id?: string;
    };
  };
}

export async function POST(request: NextRequest) {
  console.log('🪝 WEBHOOK RECEIVED!');
  console.log('Headers:', Object.fromEntries(request.headers.entries()));
  console.log('URL:', request.url);

  try {
    // Get raw body text for signature verification
    const rawBody = await request.text();
    console.log('Raw body length:', rawBody.length);
    console.log('Raw body preview:', rawBody.substring(0, 200));

    // Verify webhook signature
    const signature = request.headers.get('X-Signature');
    const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
    console.log('Signature present:', !!signature);
    console.log('Secret configured:', !!secret);

    if (!signature || !secret) {
      console.error('Missing signature or webhook secret');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Create HMAC with hex encoding
    const hmac = createHmac('sha256', secret);
    hmac.update(rawBody);
    const digest = Buffer.from(hmac.digest('hex'), 'utf8');

    // Convert signature to buffer
    const signatureBuffer = Buffer.from(signature, 'utf8');

    console.log('Signature verification debug:');
    console.log('Digest length:', digest.length);
    console.log('Signature length:', signatureBuffer.length);
    console.log('Digest (first 20 chars):', digest.toString('utf8').substring(0, 20));
    console.log('Signature (first 20 chars):', signature.substring(0, 20));

    // Check if buffers are same length before comparison
    if (digest.length !== signatureBuffer.length) {
      console.error('Invalid webhook signature - length mismatch');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    // Use timing-safe comparison
    if (!timingSafeEqual(digest, signatureBuffer)) {
      console.error('Invalid webhook signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    // Parse JSON payload after signature verification
    const payload: WebhookPayload = JSON.parse(rawBody);
    const eventType = payload.meta.event_name;
    const customData = payload.meta.custom_data;

    console.log('✅ SIGNATURE VERIFIED!');
    console.log('Event type:', eventType);
    console.log('Custom data:', customData);
    console.log('Full payload:', JSON.stringify(payload, null, 2));

    // Extract user_id from custom data
    let userId = customData?.user_id;

    // Handle single-user mode
    if (!userId || userId === 'single-user') {
      // For single-user mode, we'll need to get the single user
      // This is a simplified approach - you may want to adjust based on your needs
      userId = undefined;
    }

    // Log webhook event
    const { error: logError } = await supabaseAdmin.from('subscription_events').insert({
      event_type: eventType,
      event_data: payload,
      processed_at: new Date().toISOString(),
    });

    if (logError) {
      console.error('Error logging webhook event:', logError);
    }

    // Process event based on type
    switch (eventType) {
      case 'order_created':
      case 'subscription_created':
        await handleNewPurchase(payload, userId || null);
        break;

      case 'subscription_payment_success':
        await handleRenewal(payload, userId || null);
        break;

      case 'subscription_updated':
        await handleSubscriptionUpdate(payload, userId || null);
        break;

      case 'subscription_cancelled':
      case 'subscription_expired':
        await handleCancellation(payload, userId || null);
        break;

      default:
        console.log(`Unhandled event type: ${eventType}`);
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('❌ WEBHOOK ERROR:', error);
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function handleNewPurchase(payload: WebhookPayload, userId: string | null) {
  const { data } = payload;
  const attributes = data.attributes;

  const updateData = {
    subscription_tier: 'pro',
    daily_limit: 100,
    subscription_status: 'active',
    subscription_id: attributes.subscription_id || data.id,
    customer_id: attributes.customer_id?.toString() || null,
    last_webhook_event: payload.meta.event_name,
    updated_at: new Date().toISOString(),
  };

  // Update user_credits table
  if (userId) {
    const { error } = await supabaseAdmin
      .from('user_credits')
      .update(updateData)
      .eq('user_id', userId);

    if (error) {
      console.error('Error updating user credits:', error);
      throw error;
    }
  } else {
    // Single-user mode - update the single record
    const { error } = await supabaseAdmin
      .from('user_credits')
      .update(updateData)
      .is('user_id', null);

    if (error) {
      console.error('Error updating single user credits:', error);
      throw error;
    }
  }

  console.log(
    `Successfully processed ${payload.meta.event_name} for user ${userId || 'single-user'}`
  );
}

async function handleRenewal(payload: WebhookPayload, userId: string | null) {
  // Similar to new purchase, ensures subscription stays active
  await handleNewPurchase(payload, userId);
}

async function handleSubscriptionUpdate(payload: WebhookPayload, userId: string | null) {
  const { data } = payload;
  const status = data.attributes.status;

  const updateData = {
    subscription_status: status || 'active',
    last_webhook_event: payload.meta.event_name,
    updated_at: new Date().toISOString(),
  };

  if (userId) {
    const { error } = await supabaseAdmin
      .from('user_credits')
      .update(updateData)
      .eq('user_id', userId);

    if (error) {
      console.error('Error updating subscription status:', error);
      throw error;
    }
  } else {
    const { error } = await supabaseAdmin
      .from('user_credits')
      .update(updateData)
      .is('user_id', null);

    if (error) {
      console.error('Error updating single user subscription status:', error);
      throw error;
    }
  }
}

async function handleCancellation(payload: WebhookPayload, userId: string | null) {
  const updateData = {
    subscription_tier: 'free',
    daily_limit: 10,
    subscription_status: 'cancelled',
    last_webhook_event: payload.meta.event_name,
    updated_at: new Date().toISOString(),
  };

  if (userId) {
    const { error } = await supabaseAdmin
      .from('user_credits')
      .update(updateData)
      .eq('user_id', userId);

    if (error) {
      console.error('Error cancelling subscription:', error);
      throw error;
    }
  } else {
    const { error } = await supabaseAdmin
      .from('user_credits')
      .update(updateData)
      .is('user_id', null);

    if (error) {
      console.error('Error cancelling single user subscription:', error);
      throw error;
    }
  }

  console.log(`Subscription cancelled for user ${userId || 'single-user'}`);
}
