import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { paymentLogger } from '@/lib/payment-logger';
import { webhookQueue } from '@/lib/webhook-queue';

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

// Queue statistics endpoint (for monitoring)
export async function GET(req: NextRequest) {
  // This endpoint can be used to monitor webhook queue health
  const stats = webhookQueue.getStats();

  return NextResponse.json({
    queue: stats,
    timestamp: new Date().toISOString(),
  });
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

    // Log webhook receipt
    paymentLogger.logWebhookReceived(meta.event_name, data.id);

    // Queue webhook for processing with deduplication
    const queued = await webhookQueue.enqueue(data.id, meta.event_name, payload);

    if (!queued) {
      // Already processed or in queue
      return NextResponse.json({
        message: 'Webhook already processed or queued',
        event: meta.event_name,
        duplicate: true,
      });
    }

    return NextResponse.json({
      message: 'Webhook processed successfully',
      event: meta.event_name,
    });
  } catch (error) {
    paymentLogger.logSystemError(error, 'webhook_processing');
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
