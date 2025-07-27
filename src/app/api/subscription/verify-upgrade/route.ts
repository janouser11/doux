import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions, requireAuthentication } from '@/lib/auth-nextauth';
import { createClient } from '@supabase/supabase-js';
import { paymentLogger } from '@/lib/payment-logger';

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
  console.log('[verify-upgrade] === Starting upgrade verification ===');
  
  try {
    // Get session from NextAuth
    console.log('[verify-upgrade] Step 1: Getting session from NextAuth...');
    const session = await getServerSession(authOptions);
    console.log('[verify-upgrade] Session retrieved:', session ? 'Found' : 'Not found');

    // Check authentication
    let authenticatedSession;
    try {
      console.log('[verify-upgrade] Step 2: Validating authentication...');
      authenticatedSession = requireAuthentication(session);
      console.log('[verify-upgrade] Authentication successful');
    } catch (error) {
      console.error('[verify-upgrade] Authentication failed:', error);
      return NextResponse.json(
        { error: 'unauthorized', message: 'Authentication required' },
        { status: 401 }
      );
    }

    const tenantId = authenticatedSession.user.tenant_id;
    const userEmail = authenticatedSession.user.email;

    console.log('[verify-upgrade] Step 3: User details:', {
      tenantId: tenantId ? `${tenantId.substring(0, 8)}...` : 'null',
      email: userEmail,
    });

    // Get token from request body
    console.log('[verify-upgrade] Step 4: Extracting verification token...');
    const { token } = await req.json();
    
    if (!token) {
      console.error('[verify-upgrade] No token provided in request');
      return NextResponse.json(
        { 
          error: 'missing_token', 
          message: 'Verification token is required. Please complete payment through the proper checkout flow.' 
        },
        { status: 400 }
      );
    }

    console.log('[verify-upgrade] Token received:', token.substring(0, 8) + '...');

    // Verify the token
    console.log('[verify-upgrade] Step 5: Verifying token...');
    const { data: tokenResult, error: tokenError } = await supabase.rpc(
      'verify_upgrade_token',
      { 
        p_token: token,
        p_user_id: tenantId 
      }
    );

    if (tokenError) {
      console.error('[verify-upgrade] Token verification error:', tokenError);
      return NextResponse.json(
        { 
          error: 'token_verification_failed', 
          message: 'Failed to verify token',
          details: tokenError.message 
        },
        { status: 500 }
      );
    }

    console.log('[verify-upgrade] Token verification result:', tokenResult);

    if (!tokenResult.valid) {
      console.error('[verify-upgrade] Invalid token:', tokenResult.error);
      return NextResponse.json(
        { 
          error: tokenResult.error, 
          message: tokenResult.message 
        },
        { status: 403 }
      );
    }

    console.log('[verify-upgrade] Token is valid. Proceeding with upgrade...');

    // Check if user is already Pro before attempting upgrade
    console.log('[verify-upgrade] Step 6: Checking current subscription status...');
    const { data: currentStatus, error: statusError } = await supabase
      .from('user_credits')
      .select('subscription_tier, subscription_status')
      .eq('user_id', tenantId)
      .single();

    if (statusError) {
      console.error('[verify-upgrade] Failed to check current status:', statusError);
    } else if (currentStatus?.subscription_tier === 'pro') {
      console.log('[verify-upgrade] User is already Pro, returning success');
      return NextResponse.json({
        success: true,
        already_upgraded: true,
        subscription: currentStatus,
        message: 'Already upgraded to Pro'
      });
    }

    // Build update query
    const thirtySecondsAgo = new Date(Date.now() - 30000).toISOString();
    console.log('[verify-upgrade] Step 7: Building update query...', {
      targetUser: tenantId,
      thirtySecondsAgo,
    });

    // Perform atomic update to prevent duplicate upgrades
    console.log('[verify-upgrade] Step 8: Executing database update...');
    const { data, error } = await supabase
      .from('user_credits')
      .update({
        subscription_tier: 'pro',
        daily_limit: 100,
        subscription_status: 'active',
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', tenantId)
      .eq('subscription_tier', 'free')
      .select()
      .single();

    console.log('[verify-upgrade] Step 9: Database response:', {
      hasData: !!data,
      hasError: !!error,
      errorCode: error?.code,
      errorMessage: error?.message,
    });

    if (error) {
      // Check if it's a "no rows returned" error (user already upgraded)
      if (error.code === 'PGRST116') {
        console.log('[verify-upgrade] Step 7: No rows updated - checking current status...');
        
        // Fetch current subscription status
        const { data: currentData, error: fetchError } = await supabase
          .from('user_credits')
          .select('*')
          .eq('user_id', tenantId)
          .single();

        console.log('[verify-upgrade] Current status check:', {
          hasData: !!currentData,
          hasError: !!fetchError,
          currentTier: currentData?.subscription_tier,
          currentStatus: currentData?.subscription_status,
        });

        if (currentData && currentData.subscription_tier === 'pro') {
          console.log('[verify-upgrade] User is already Pro - returning success');
          return NextResponse.json({
            success: true,
            already_upgraded: true,
            subscription: currentData,
            message: 'Already upgraded to Pro'
          });
        } else if (currentData) {
          console.log('[verify-upgrade] User still on free tier - may have been updated recently');
          return NextResponse.json({
            error: 'recently_updated',
            message: 'Subscription was recently updated. Please wait 30 seconds before retrying.',
            current_tier: currentData.subscription_tier,
            updated_at: currentData.updated_at,
          }, { status: 409 });
        } else if (fetchError) {
          console.error('[verify-upgrade] Failed to fetch current status:', fetchError);
          return NextResponse.json({
            error: 'database_error',
            message: 'Failed to verify current subscription status',
            details: fetchError.message,
          }, { status: 500 });
        }
      }

      console.error('[verify-upgrade] Database update failed:', {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      
      return NextResponse.json({
        error: 'update_failed',
        message: `Database update failed: ${error.message}`,
        code: error.code,
      }, { status: 500 });
    }

    if (!data) {
      console.log('[verify-upgrade] No data returned from update - unexpected state');
      return NextResponse.json(
        { 
          error: 'no_data',
          message: 'Update succeeded but no data returned',
        },
        { status: 500 }
      );
    }

    // Log successful upgrade
    console.log('[verify-upgrade] Step 8: Logging successful upgrade...');
    try {
      paymentLogger.logSubscriptionEvent({
        type: 'subscription_upgraded',
        userId: tenantId,
        email: userEmail,
        tier: 'pro',
        source: 'client_detection',
        timestamp: new Date().toISOString(),
      });
    } catch (logError) {
      console.error('[verify-upgrade] Failed to log event (non-fatal):', logError);
    }

    console.log('[verify-upgrade] === Upgrade completed successfully ===', {
      newTier: data.subscription_tier,
      newLimit: data.daily_limit,
      newStatus: data.subscription_status,
    });

    return NextResponse.json({
      success: true,
      subscription: data,
      message: 'Successfully upgraded to Pro'
    });

  } catch (error) {
    console.error('[verify-upgrade] === Unexpected error ===', {
      name: error instanceof Error ? error.name : 'Unknown',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    
    try {
      paymentLogger.logSystemError(error as Error, 'verify_upgrade');
    } catch (logError) {
      console.error('[verify-upgrade] Failed to log error (non-fatal):', logError);
    }
    
    return NextResponse.json(
      { 
        error: 'internal_error',
        message: error instanceof Error ? error.message : 'An unexpected error occurred',
      },
      { status: 500 }
    );
  }
}