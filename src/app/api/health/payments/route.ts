import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-nextauth';
import { supabaseAdmin } from '@/lib/supabase';

// Check if user is admin
async function isAdmin(session: any): Promise<boolean> {
  if (!session?.user?.email) return false;
  const adminEmails = process.env.ADMIN_EMAILS?.split(',') || [];
  return adminEmails.includes(session.user.email);
}

export async function GET(req: NextRequest) {
  try {
    // Check authentication for admin access
    const session = await getServerSession(authOptions);
    if (!session || !(await isAdmin(session))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const healthStatus = {
      database: false,
      lemonsqueezy: false,
      credits: false,
      webhooks: false,
      lastChecked: new Date().toISOString(),
    };

    // 1. Check database connectivity
    try {
      const { error } = await supabaseAdmin.from('user_credits').select('id').limit(1);

      healthStatus.database = !error;
    } catch (error) {
      console.error('Database health check failed:', error);
    }

    // 2. Check LemonSqueezy API availability
    try {
      if (process.env.LEMONSQUEEZY_API_KEY && process.env.LEMONSQUEEZY_STORE_ID) {
        const response = await fetch(
          `https://api.lemonsqueezy.com/v1/stores/${process.env.LEMONSQUEEZY_STORE_ID}`,
          {
            headers: {
              Accept: 'application/vnd.api+json',
              'Content-Type': 'application/vnd.api+json',
              Authorization: `Bearer ${process.env.LEMONSQUEEZY_API_KEY}`,
            },
          }
        );

        healthStatus.lemonsqueezy = response.ok;
      } else {
        // If not configured, consider it "healthy" but log warning
        console.warn('LemonSqueezy API credentials not configured');
        healthStatus.lemonsqueezy = true;
      }
    } catch (error) {
      console.error('LemonSqueezy health check failed:', error);
    }

    // 3. Check credit system functioning
    try {
      // Test the credit check function with admin's tenant_id
      const { data, error } = await supabaseAdmin.rpc('can_use_ai_operation', {
        p_user_id: session.user.tenant_id,
      });

      healthStatus.credits = !error && data !== null;
    } catch (error) {
      console.error('Credit system health check failed:', error);
    }

    // 4. Check recent webhook activity
    try {
      // Check if we've received any webhooks in the last 24 hours
      const oneDayAgo = new Date();
      oneDayAgo.setDate(oneDayAgo.getDate() - 1);

      const { data: recentWebhooks, error } = await supabaseAdmin
        .from('subscription_events')
        .select('id')
        .gte('created_at', oneDayAgo.toISOString())
        .limit(1);

      // If we have the webhook secret configured and no recent webhooks, it might be an issue
      if (process.env.LEMONSQUEEZY_WEBHOOK_SECRET) {
        healthStatus.webhooks = !error && (recentWebhooks?.length || 0) > 0;
      } else {
        // If webhooks aren't configured, consider it "healthy"
        healthStatus.webhooks = true;
      }
    } catch (error) {
      console.error('Webhook health check failed:', error);
    }

    // Determine overall health
    const allHealthy = Object.entries(healthStatus)
      .filter(([key]) => key !== 'lastChecked')
      .every(([_, value]) => value === true);

    // Return appropriate status code
    const statusCode = allHealthy ? 200 : 503;

    return NextResponse.json(healthStatus, { status: statusCode });
  } catch (error) {
    console.error('Health check error:', error);
    return NextResponse.json(
      {
        error: 'Health check failed',
        database: false,
        lemonsqueezy: false,
        credits: false,
        webhooks: false,
        lastChecked: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
