import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-nextauth';
import { supabaseAdmin } from '@/lib/supabase';

// Admin authentication check
async function isAdmin(session: any): Promise<boolean> {
  if (!session?.user?.email) return false;

  // Define admin emails (you can also store this in env vars)
  const adminEmails = process.env.ADMIN_EMAILS?.split(',') || [];
  return adminEmails.includes(session.user.email);
}

export async function GET(req: NextRequest) {
  try {
    // Check authentication
    const session = await getServerSession(authOptions);
    if (!session || !(await isAdmin(session))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get date range from query params (default to last 30 days)
    const searchParams = req.nextUrl.searchParams;
    const days = parseInt(searchParams.get('days') || '30');
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Fetch user metrics by tier
    const { data: usersByTier, error: tierError } = await supabaseAdmin
      .from('user_credits')
      .select('subscription_tier, subscription_status, user_id')
      .order('created_at', { ascending: false });

    if (tierError) {
      console.error('Error fetching users by tier:', tierError);
      throw tierError;
    }

    // Calculate tier distribution
    const tierDistribution = {
      free: usersByTier?.filter((u) => u.subscription_tier === 'free').length || 0,
      pro: usersByTier?.filter((u) => u.subscription_tier === 'pro').length || 0,
      total: usersByTier?.length || 0,
    };

    // Calculate subscription status distribution
    const statusDistribution = {
      active: usersByTier?.filter((u) => u.subscription_status === 'active').length || 0,
      past_due: usersByTier?.filter((u) => u.subscription_status === 'past_due').length || 0,
      cancelled: usersByTier?.filter((u) => u.subscription_status === 'cancelled').length || 0,
      expired: usersByTier?.filter((u) => u.subscription_status === 'expired').length || 0,
    };

    // Fetch daily credit usage patterns
    const { data: creditUsage, error: creditError } = await supabaseAdmin
      .from('user_credits')
      .select('credits_used, daily_limit, subscription_tier, updated_at')
      .gte('updated_at', startDate.toISOString())
      .order('updated_at', { ascending: false });

    if (creditError) {
      console.error('Error fetching credit usage:', creditError);
    }

    // Calculate average credit usage
    const avgCreditUsage = {
      free: 0,
      pro: 0,
    };

    if (creditUsage) {
      const freeUsers = creditUsage.filter((u) => u.subscription_tier === 'free');
      const proUsers = creditUsage.filter((u) => u.subscription_tier === 'pro');

      avgCreditUsage.free =
        freeUsers.length > 0
          ? freeUsers.reduce((sum, u) => sum + u.credits_used, 0) / freeUsers.length
          : 0;

      avgCreditUsage.pro =
        proUsers.length > 0
          ? proUsers.reduce((sum, u) => sum + u.credits_used, 0) / proUsers.length
          : 0;
    }

    // Fetch recent subscription events
    const { data: recentEvents, error: eventsError } = await supabaseAdmin
      .from('subscription_events')
      .select('*')
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: false })
      .limit(100);

    if (eventsError) {
      console.error('Error fetching subscription events:', eventsError);
    }

    // Calculate conversion metrics
    const conversionMetrics = {
      total_conversions:
        recentEvents?.filter((e) => e.event_type === 'subscription_created').length || 0,
      total_cancellations:
        recentEvents?.filter((e) => e.event_type === 'subscription_cancelled').length || 0,
      total_resumptions:
        recentEvents?.filter((e) => e.event_type === 'subscription_resumed').length || 0,
      failed_payments:
        recentEvents?.filter((e) => e.event_type === 'subscription_payment_failed').length || 0,
    };

    // Fetch webhook processing stats
    const webhookStats = {
      total_events: recentEvents?.length || 0,
      successful_events: recentEvents?.filter((e) => e.processed_at).length || 0,
      pending_events: recentEvents?.filter((e) => !e.processed_at).length || 0,
    };

    // Calculate daily revenue (simplified - you'd integrate with LemonSqueezy API for real data)
    const monthlyPrice = 10; // $10/month
    const estimatedMRR = tierDistribution.pro * monthlyPrice;

    // Compile all metrics
    const metrics = {
      overview: {
        total_users: tierDistribution.total,
        pro_users: tierDistribution.pro,
        free_users: tierDistribution.free,
        conversion_rate:
          tierDistribution.total > 0
            ? ((tierDistribution.pro / tierDistribution.total) * 100).toFixed(2) + '%'
            : '0%',
        estimated_mrr: estimatedMRR,
      },
      tier_distribution: tierDistribution,
      subscription_status: statusDistribution,
      credit_usage: {
        average_daily_usage: avgCreditUsage,
        total_credits_used_period: creditUsage?.reduce((sum, u) => sum + u.credits_used, 0) || 0,
      },
      conversion_metrics: conversionMetrics,
      webhook_stats: webhookStats,
      recent_events:
        recentEvents?.slice(0, 10).map((event) => ({
          id: event.id,
          type: event.event_type,
          user_id: event.user_id,
          created_at: event.created_at,
          processed: !!event.processed_at,
        })) || [],
      period: {
        days: days,
        start_date: startDate.toISOString(),
        end_date: new Date().toISOString(),
      },
    };

    return NextResponse.json(metrics);
  } catch (error) {
    console.error('Payment metrics error:', error);
    return NextResponse.json({ error: 'Failed to fetch payment metrics' }, { status: 500 });
  }
}
