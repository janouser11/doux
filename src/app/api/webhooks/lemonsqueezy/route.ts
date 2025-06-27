import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase admin client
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

// Webhook event types we handle
const HANDLED_EVENTS = [
  'subscription_created',
  'subscription_updated',
  'subscription_cancelled',
  'subscription_resumed',
  'subscription_expired',
  'subscription_payment_success',
  'subscription_payment_failed',
] as const;

type WebhookEvent = (typeof HANDLED_EVENTS)[number];

interface LemonSqueezyWebhookPayload {
  meta: {
    event_name: WebhookEvent;
    webhook_id: string;
    test_mode: boolean;
  };
  data: {
    type: string;
    id: string;
    attributes: {
      store_id: number;
      customer_id: number;
      order_id: number;
      product_id: number;
      variant_id: number;
      product_name: string;
      variant_name: string;
      user_email: string;
      user_name: string;
      status: 'on_trial' | 'active' | 'paused' | 'past_due' | 'unpaid' | 'cancelled' | 'expired';
      status_formatted: string;
      card_brand: string;
      card_last_four: string;
      pause: null | any;
      cancelled: boolean;
      trial_ends_at: string | null;
      billing_anchor: number;
      first_subscription_item: {
        id: number;
        subscription_id: number;
        price_id: number;
        quantity: number;
        created_at: string;
        updated_at: string;
      };
      urls: {
        update_payment_method: string;
        customer_portal: string;
      };
      renews_at: string | null;
      ends_at: string | null;
      created_at: string;
      updated_at: string;
      test_mode: boolean;
    };
  };
}

// Verify webhook signature
function verifyWebhookSignature(payload: string, signature: string, secret: string): boolean {
  const hmac = crypto.createHmac('sha256', secret);
  const digest = hmac.update(payload).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(digest));
}

// Map LemonSqueezy status to our subscription status
function mapSubscriptionStatus(lsStatus: string): string {
  const statusMap: Record<string, string> = {
    on_trial: 'active',
    active: 'active',
    paused: 'active',
    past_due: 'past_due',
    unpaid: 'past_due',
    cancelled: 'cancelled',
    expired: 'expired',
  };
  return statusMap[lsStatus] || 'expired';
}

export async function POST(req: NextRequest) {
  try {
    // Get the raw body for signature verification
    const rawBody = await req.text();

    // Get signature from headers
    const signature = req.headers.get('x-signature');
    if (!signature) {
      console.error('Webhook error: No signature provided');
      return NextResponse.json({ error: 'No signature provided' }, { status: 401 });
    }

    // Verify webhook signature
    const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
    if (!secret) {
      console.error('Webhook error: No webhook secret configured');
      return NextResponse.json({ error: 'Webhook secret not configured' }, { status: 500 });
    }

    const isValid = verifyWebhookSignature(rawBody, signature, secret);
    if (!isValid) {
      console.error('Webhook error: Invalid signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    // Parse the webhook payload
    const payload = JSON.parse(rawBody) as LemonSqueezyWebhookPayload;
    const { meta, data } = payload;

    // Check if this is a handled event
    if (!HANDLED_EVENTS.includes(meta.event_name)) {
      console.log(`Unhandled webhook event: ${meta.event_name}`);
      return NextResponse.json({ message: 'Event not handled' });
    }

    // Log webhook for debugging
    console.log(`Processing webhook: ${meta.event_name} for subscription ${data.id}`);

    // Extract relevant data
    const {
      customer_id,
      status,
      user_email,
      card_brand,
      card_last_four,
      renews_at,
      ends_at,
      cancelled,
    } = data.attributes;

    // Find user by email (in single-user mode, we'll use NULL user_id)
    // In multi-tenant mode, you'd look up the user by email
    let userId = null;

    // For multi-tenant mode (future):
    // const { data: user } = await supabase
    //   .from('tenants')
    //   .select('id')
    //   .eq('email', user_email)
    //   .single();
    // userId = user?.id || null;

    // Map status
    const mappedStatus = mapSubscriptionStatus(status);

    // Update user subscription status
    const { error: updateError } = await supabase.rpc('update_subscription_status', {
      p_user_id: userId,
      p_subscription_id: data.id,
      p_customer_id: customer_id.toString(),
      p_status: mappedStatus,
      p_event_type: meta.event_name,
      p_event_data: payload,
      p_renewed_at: renews_at ? new Date(renews_at).toISOString() : null,
      p_expires_at: ends_at ? new Date(ends_at).toISOString() : null,
    });

    if (updateError) {
      console.error('Error updating subscription status:', updateError);
      return NextResponse.json({ error: 'Failed to update subscription status' }, { status: 500 });
    }

    // Update payment method if provided
    if (card_brand && card_last_four) {
      const { error: paymentError } = await supabase.from('payment_methods').upsert(
        {
          user_id: userId,
          card_brand: card_brand,
          card_last_four: card_last_four,
          is_default: true,
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: 'user_id',
        }
      );

      if (paymentError) {
        console.error('Error updating payment method:', paymentError);
      }
    }

    // Send email notifications for important events
    switch (meta.event_name) {
      case 'subscription_created':
        console.log(`New subscription created for ${user_email}`);
        // TODO: Send welcome email
        break;
      case 'subscription_cancelled':
        console.log(`Subscription cancelled for ${user_email}`);
        // TODO: Send cancellation confirmation
        break;
      case 'subscription_payment_failed':
        console.log(`Payment failed for ${user_email}`);
        // TODO: Send payment failure notification
        break;
    }

    return NextResponse.json({
      message: 'Webhook processed successfully',
      event: meta.event_name,
    });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
