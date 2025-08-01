import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { supabaseAdmin } from '@/lib/supabase';
import { getCustomerPortalUrl } from '@/lib/lemonsqueezy';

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
    test_mode?: boolean;
    custom_data?: {
      user_id?: string;
    } | null;
  };
  data: {
    type: string;
    id: string;
    attributes: {
      store_id?: number;
      customer_id?: number;
      order_id?: number;
      order_item_id?: number;
      product_id?: number;
      variant_id?: number;
      product_name?: string;
      variant_name?: string;
      user_name?: string;
      user_email?: string;
      status?: string;
      status_formatted?: string;
      card_brand?: string;
      card_last_four?: string;
      identifier?: string;
      subscription_id?: string;
      urls?: {
        update_payment_method?: string;
        customer_portal?: string;
      };
    };
  };
}

export async function POST(request: NextRequest) {
  console.log('🪝 WEBHOOK RECEIVED!');
  console.log('Headers:', Object.fromEntries(request.headers.entries()));
  console.log('URL:', request.url);
  console.log('Method:', request.method);
  console.log('Time:', new Date().toISOString());

  try {
    // Get raw body text for signature verification
    const rawBody = await request.text();
    console.log('Raw body length:', rawBody.length);
    console.log('Raw body preview:', rawBody.substring(0, 200));

    // Verify webhook signature - try both lowercase and uppercase
    let signature = request.headers.get('x-signature') || request.headers.get('X-Signature');
    const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET?.trim(); // Trim any whitespace

    console.log('All headers:', Array.from(request.headers.keys()));
    console.log('Signature present:', !!signature);
    console.log('Secret configured:', !!secret);
    console.log('Secret length:', secret?.length); // Debug log without exposing secret
    console.log('Signature from header:', signature?.substring(0, 20) + '...');

    if (!signature || !secret) {
      console.error('Missing signature or webhook secret');
      console.error('Looked for: x-signature and X-Signature');
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Create HMAC with hex encoding
    const hmac = createHmac('sha256', secret);
    hmac.update(rawBody);
    const digest = hmac.digest('hex');

    console.log('Signature verification debug:');
    console.log('Expected signature (computed):', digest);
    console.log('Received signature:', signature);
    console.log('Signatures match:', digest === signature);

    // Use timing-safe comparison
    const digestBuffer = Buffer.from(digest, 'hex');
    const signatureBuffer = Buffer.from(signature, 'hex');

    if (digestBuffer.length !== signatureBuffer.length) {
      console.error('Invalid webhook signature - length mismatch');
      console.error('Digest length:', digestBuffer.length);
      console.error('Signature length:', signatureBuffer.length);
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    if (!timingSafeEqual(digestBuffer, signatureBuffer)) {
      console.error('Invalid webhook signature - comparison failed');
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

    // Extract user_id from custom data - LemonSqueezy sends custom checkout data in meta.custom_data
    let userId = customData?.user_id;

    console.log('🔍 WEBHOOK TENANT LOOKUP DEBUG:');
    console.log('Extracted user_id/tenant_id:', userId);
    console.log('This ID should exist in the tenants table, not auth.users');

    // Subscriptions table requires a valid user_id (UUID)
    if (!userId) {
      console.error('No user_id in custom data');
      console.error('Custom data:', customData);
      console.error('Full payload:', JSON.stringify(payload, null, 2));
      // Can't process without user_id for subscriptions table
      return NextResponse.json(
        {
          success: false,
          error: 'Missing user_id in webhook data',
          message: 'Webhook received but user_id is required for subscriptions table',
        },
        { status: 200 }
      ); // Return 200 to prevent webhook retries
    }

    // Log webhook event
    console.log('Logging webhook event to subscription_events table...');
    const { data: eventLog, error: logError } = await supabaseAdmin
      .from('subscription_events')
      .insert({
        tenant_id: userId || null,
        event_type: eventType,
        event_data: payload,
        processed_at: new Date().toISOString(),
        success: true,
      })
      .select();

    if (logError) {
      console.error('Error logging webhook event:', {
        code: logError.code,
        message: logError.message,
        details: logError.details,
        hint: logError.hint,
      });
      console.log('Event logging failed but continuing with webhook processing');
    } else {
      console.log('Webhook event logged successfully:', eventLog?.[0]?.id);
    }

    // Process event based on type
    switch (eventType) {
      case 'order_created':
      case 'subscription_created':
        await handleNewPurchase(payload, userId);
        break;

      case 'subscription_payment_success':
        await handleRenewal(payload, userId);
        break;

      case 'subscription_updated':
        await handleSubscriptionUpdate(payload, userId);
        break;

      case 'subscription_cancelled':
        await handleCancellation(payload, userId);
        break;

      case 'subscription_expired':
        await handleExpiration(payload, userId);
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

async function handleNewPurchase(payload: WebhookPayload, userId: string) {
  const { data } = payload;
  const attributes = data.attributes;

  console.log(`Processing ${payload.meta.event_name} for user ${userId}`);
  console.log('Subscription/Order details:', {
    subscription_id: attributes.subscription_id || data.id,
    order_id: attributes.order_id,
    customer_id: attributes.customer_id,
    status: attributes.status,
    user_email: attributes.user_email,
  });

  // Use customer portal URL from webhook if available
  let customerPortalUrl = attributes.urls?.customer_portal || null;

  // Temporarily disable fetching customer portal URL to isolate issues
  /*
  if (!customerPortalUrl && attributes.customer_id) {
    customerPortalUrl = await getCustomerPortalUrl(attributes.customer_id.toString());
    console.log('Fetched customer portal URL:', customerPortalUrl);
  } else if (customerPortalUrl) {
    console.log('Using customer portal URL from webhook:', customerPortalUrl);
  }
  */
  console.log('Customer portal URL:', customerPortalUrl);

  // First verify the tenant exists in tenants table
  console.log('Looking up tenant with ID:', userId);
  const { data: tenant, error: tenantError } = await supabaseAdmin
    .from('tenants')
    .select('id, email, name')
    .eq('id', userId)
    .single();

  if (tenantError || !tenant) {
    console.error('Tenant not found in tenants table:', userId);
    console.error('Tenant lookup error:', tenantError);
    // Don't throw - just log and return success to prevent webhook retries
    console.log('Skipping subscription update for non-existent tenant');
    return;
  }

  console.log('✅ Tenant found successfully:', {
    id: tenant.id,
    email: tenant.email,
    name: tenant.name,
  });

  // Check if subscription exists
  console.log('=== SUBSCRIPTION DATABASE OPERATION ===');
  console.log('Checking for existing subscription for tenant:', userId);

  const { data: existingSub, error: selectError } = await supabaseAdmin
    .from('subscriptions')
    .select('id')
    .eq('tenant_id', userId)
    .single();

  if (selectError && selectError.code !== 'PGRST116') {
    // PGRST116 = no rows found
    console.error('Error checking existing subscription:', {
      code: selectError.code,
      message: selectError.message,
      details: selectError.details,
      hint: selectError.hint,
    });
  }

  console.log('Existing subscription found:', !!existingSub);

  const subscriptionData = {
    tenant_id: userId,
    lemon_squeezy_subscription_id: attributes.subscription_id || data.id,
    lemon_squeezy_customer_id: attributes.customer_id?.toString() || null,
    status: 'active',
    plan_name: attributes.variant_name || attributes.product_name || 'Pro',
    customer_portal_url: customerPortalUrl,
    updated_at: new Date().toISOString(),
  };

  console.log('Subscription data to save:', subscriptionData);

  let error;
  if (existingSub) {
    // Update existing subscription
    console.log('Updating existing subscription...');
    const { data: updateResult, error: updateError } = await supabaseAdmin
      .from('subscriptions')
      .update(subscriptionData)
      .eq('tenant_id', userId)
      .select();

    error = updateError;
    if (!error) {
      console.log('Update successful:', updateResult);
    }
  } else {
    // Insert new subscription
    console.log('Creating new subscription...');
    const { data: insertResult, error: insertError } = await supabaseAdmin
      .from('subscriptions')
      .insert(subscriptionData)
      .select();

    error = insertError;
    if (!error) {
      console.log('Insert successful:', insertResult);
    }
  }

  if (error) {
    console.error('❌ SUBSCRIPTION DATABASE ERROR:');
    console.error('Error type:', error.constructor.name);
    console.error('Error code:', error.code);
    console.error('Error message:', error.message);
    console.error('Error details:', error.details);
    console.error('Error hint:', error.hint);
    console.error('Full error object:', JSON.stringify(error, null, 2));

    // Don't throw - return success to prevent webhook retries
    console.log('Returning success to prevent webhook retries despite database error');
    return;
  }

  // Now sync user_credits table (app reads from this table)
  console.log('=== SYNCING USER_CREDITS TABLE ===');
  await syncUserCredits(
    userId,
    'active',
    attributes.subscription_id || data.id,
    attributes.customer_id?.toString() || null
  );

  console.log(`Successfully processed ${payload.meta.event_name} for user ${userId}`);
}

async function handleRenewal(payload: WebhookPayload, userId: string) {
  // Similar to new purchase, ensures subscription stays active
  await handleNewPurchase(payload, userId);
}

async function handleSubscriptionUpdate(payload: WebhookPayload, userId: string) {
  const { data } = payload;
  const status = data.attributes.status;

  // First check if tenant exists
  console.log('Looking up tenant for subscription update:', userId);
  const { data: tenant, error: tenantError } = await supabaseAdmin
    .from('tenants')
    .select('id')
    .eq('id', userId)
    .single();

  if (tenantError || !tenant) {
    console.log('Tenant not found, skipping subscription update');
    console.log('Tenant error:', tenantError);
    return;
  }

  console.log('✅ Tenant found for subscription update');

  const updateData = {
    status: status || 'active',
    updated_at: new Date().toISOString(),
  };

  console.log('Updating subscription status to:', updateData.status);

  const { data: updateResult, error } = await supabaseAdmin
    .from('subscriptions')
    .update(updateData)
    .eq('tenant_id', userId)
    .select();

  if (error) {
    console.error('❌ Error updating subscription status:', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    // Don't throw - just log
  } else {
    console.log('✅ Subscription status updated:', updateResult);
  }

  // Sync user_credits table
  await syncUserCredits(userId, status || 'active');
}

async function handleCancellation(payload: WebhookPayload, userId: string) {
  // First check if tenant exists
  console.log('Looking up tenant for cancellation:', userId);
  const { data: tenant, error: tenantError } = await supabaseAdmin
    .from('tenants')
    .select('id')
    .eq('id', userId)
    .single();

  if (tenantError || !tenant) {
    console.log('Tenant not found, skipping cancellation');
    console.log('Tenant error:', tenantError);
    return;
  }

  console.log('✅ Tenant found for cancellation');

  const updateData = {
    status: 'cancelled',
    updated_at: new Date().toISOString(),
  };

  console.log('Cancelling subscription for tenant:', userId);

  const { data: updateResult, error } = await supabaseAdmin
    .from('subscriptions')
    .update(updateData)
    .eq('tenant_id', userId)
    .select();

  if (error) {
    console.error('❌ Error updating cancelled subscription:', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    // Don't throw - just log
  } else {
    console.log('✅ Subscription cancelled successfully:', updateResult);
  }

  // Sync user_credits table to free tier
  await syncUserCredits(userId, 'cancelled');
}

async function handleExpiration(payload: WebhookPayload, userId: string) {
  // First check if tenant exists
  console.log('Looking up tenant for expiration:', userId);
  const { data: tenant, error: tenantError } = await supabaseAdmin
    .from('tenants')
    .select('id')
    .eq('id', userId)
    .single();

  if (tenantError || !tenant) {
    console.log('Tenant not found, skipping expiration');
    console.log('Tenant error:', tenantError);
    return;
  }

  console.log('✅ Tenant found for expiration');

  const updateData = {
    status: 'expired',
    updated_at: new Date().toISOString(),
  };

  console.log('Expiring subscription for tenant:', userId);

  const { data: updateResult, error } = await supabaseAdmin
    .from('subscriptions')
    .update(updateData)
    .eq('tenant_id', userId)
    .select();

  if (error) {
    console.error('❌ Error expiring subscription:', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
    });
    // Don't throw - just log
  } else {
    console.log('✅ Subscription expired successfully:', updateResult);
  }

  // Sync user_credits table to free tier
  await syncUserCredits(userId, 'expired');
}

// Helper function to sync user_credits table
async function syncUserCredits(
  userId: string,
  status: string,
  subscriptionId?: string,
  customerId?: string | null
) {
  console.log('Syncing user_credits for user:', userId);

  // Determine tier and limit based on status
  const isActive = status === 'active';
  const tier = isActive ? 'pro' : 'free';
  const dailyLimit = isActive ? 100 : 10;

  // Check if user_credits record exists
  const { data: existingCredit, error: selectError } = await supabaseAdmin
    .from('user_credits')
    .select('id')
    .eq('user_id', userId)
    .single();

  const creditData = {
    user_id: userId,
    subscription_tier: tier,
    subscription_status: status === 'active' ? 'active' : null,
    daily_limit: dailyLimit,
    subscription_id: subscriptionId || null,
    customer_id: customerId || null,
    updated_at: new Date().toISOString(),
  };

  let error;
  if (existingCredit && selectError?.code !== 'PGRST116') {
    // Update existing record
    console.log('Updating user_credits...');
    const { error: updateError } = await supabaseAdmin
      .from('user_credits')
      .update(creditData)
      .eq('user_id', userId);
    error = updateError;
  } else {
    // Insert new record
    console.log('Creating user_credits...');
    const { error: insertError } = await supabaseAdmin.from('user_credits').insert({
      ...creditData,
      credits_used: 0,
      credits_reset_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });
    error = insertError;
  }

  if (error) {
    console.error('Error syncing user_credits:', error);
  } else {
    console.log(`✅ User credits synced: tier=${tier}, limit=${dailyLimit}`);
  }
}

export async function GET() {
  return NextResponse.json({ message: 'Lemon Squeezy webhook endpoint' }, { status: 200 });
}
