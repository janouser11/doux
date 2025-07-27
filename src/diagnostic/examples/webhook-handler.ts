/**
 * Example webhook handler for subscription.deleted events
 * This prevents orphaned records by keeping local database in sync
 */

import { createClient } from '@supabase/supabase-js';

// Example webhook handler for your API route
export async function handleSubscriptionDeleted(webhookData: any) {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  const subscriptionId = webhookData.data?.id;
  
  if (!subscriptionId) {
    console.error('No subscription ID in webhook data');
    return;
  }

  console.log(`📨 Webhook: subscription.deleted for ${subscriptionId}`);

  try {
    // Remove from local database
    const { error } = await supabase
      .from('user_credits')
      .delete()
      .eq('subscription_id', subscriptionId);

    if (error) {
      console.error('Failed to delete subscription from local database:', error);
    } else {
      console.log(`✅ Removed subscription ${subscriptionId} from local database`);
    }
  } catch (error) {
    console.error('Error handling subscription.deleted webhook:', error);
  }
}

/**
 * Add this to your existing webhook handler:
 * 
 * app.post('/api/webhooks/lemonsqueezy', async (req, res) => {
 *   const event = req.body;
 *   
 *   switch (event.meta.event_name) {
 *     case 'subscription_deleted':
 *       await handleSubscriptionDeleted(event);
 *       break;
 *     // ... other cases
 *   }
 *   
 *   res.status(200).send('OK');
 * });
 */