import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { lemonSqueezySetup, getCheckout } from '@lemonsqueezy/lemonsqueezy.js';
import { VerifyCheckoutRequest, VerifyCheckoutResponse } from '@/types';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-nextauth';
import { createBillingError, handleBillingError, BillingErrorCodes } from '@/lib/billing-errors';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

// Initialize Lemon Squeezy SDK
lemonSqueezySetup({
  apiKey: process.env.LEMONSQUEEZY_API_KEY!,
  onError: (error) => console.error('Lemon Squeezy Error:', error)
});

export async function POST(request: NextRequest) {
  try {
    // Get session from NextAuth
    const session = await getServerSession(authOptions);
    
    // Check authentication
    if (!session || !session.user?.tenant_id) {
      return NextResponse.json(
        { success: false, status: 'failed', message: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    const tenantId = session.user.tenant_id;

    // Parse request
    const { checkoutId }: VerifyCheckoutRequest = await request.json();
    if (!checkoutId) {
      return NextResponse.json(
        { success: false, status: 'failed', message: 'Missing checkout ID' },
        { status: 400 }
      );
    }

    // 1. Check if checkout already processed (prevent duplicates)
    const { data: existingSubscription } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('checkout_id', checkoutId)
      .single();

    if (existingSubscription) {
      console.log(`Checkout ${checkoutId} already processed`);
      const response: VerifyCheckoutResponse = {
        success: true,
        subscriptionId: existingSubscription.lemon_squeezy_subscription_id,
        status: existingSubscription.status === 'active' ? 'active' : 'failed',
        message: 'Payment already processed'
      };
      return NextResponse.json(response);
    }

    // 2. Call Lemon Squeezy API to verify checkout
    console.log(`Verifying checkout ${checkoutId} with Lemon Squeezy`);
    const checkoutResult = await getCheckout(checkoutId);

    if (checkoutResult.error) {
      console.error('Failed to fetch checkout from Lemon Squeezy:', checkoutResult.error);
      throw createBillingError('LEMON_SQUEEZY_ERROR', checkoutResult.error.toString());
    }

    const checkout = checkoutResult.data?.data;
    if (!checkout) {
      console.error('No checkout data returned from Lemon Squeezy');
      throw createBillingError('LEMON_SQUEEZY_ERROR', 'No checkout data returned');
    }

    // 3. Verify security conditions
    const checkoutAttributes = checkout.attributes;
    const customData = checkoutAttributes.custom_data as any;

    // Check payment status
    if (checkoutAttributes.status !== 'paid') {
      console.log(`Checkout ${checkoutId} status: ${checkoutAttributes.status}`);
      const response: VerifyCheckoutResponse = {
        success: false,
        status: 'pending',
        message: checkoutAttributes.status === 'open' ? 'Payment not completed yet' : 'Payment failed'
      };
      return NextResponse.json(response);
    }

    // Verify user ownership
    if (customData?.user_id !== tenantId) {
      console.error(`Checkout ${checkoutId} user mismatch: expected ${tenantId}, got ${customData?.user_id}`);
      throw createBillingError('UNAUTHORIZED', 'Checkout does not belong to current user');
    }

    // 4. Extract subscription information
    const subscriptionId = checkoutAttributes.subscription_id;
    const customerPortalUrl = checkoutAttributes.urls?.customer_portal;

    if (!subscriptionId) {
      console.error(`No subscription ID found in checkout ${checkoutId}`);
      throw createBillingError('LEMON_SQUEEZY_ERROR', 'No subscription created');
    }

    // 5. Update database
    console.log(`Creating subscription record for user ${tenantId}`);
    const { error: upsertError } = await supabase
      .from('subscriptions')
      .upsert({
        user_id: tenantId,
        lemon_squeezy_subscription_id: subscriptionId,
        checkout_id: checkoutId,
        status: 'active',
        customer_portal_url: customerPortalUrl,
        updated_at: new Date().toISOString()
      }, {
        onConflict: 'user_id'
      });

    if (upsertError) {
      console.error('Failed to update subscription:', upsertError);
      throw createBillingError('DATABASE_ERROR', upsertError.message);
    }

    console.log(`Successfully processed checkout ${checkoutId} for user ${tenantId}`);

    // 6. Return success response
    const response: VerifyCheckoutResponse = {
      success: true,
      subscriptionId: subscriptionId,
      status: 'active',
      message: 'Payment verified and subscription activated!'
    };

    return NextResponse.json(response);

  } catch (error) {
    const { status, message, code } = handleBillingError(error);
    const response: VerifyCheckoutResponse = {
      success: false,
      status: 'failed',
      message: message
    };
    return NextResponse.json(response, { status });
  }
}