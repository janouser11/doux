import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth';
import { getPerformanceMetrics } from '@/lib/payment-credits-optimized';
import { webhookQueue } from '@/lib/webhook-queue';
import { paymentCache } from '@/lib/payment-cache';
import { createClient } from '@supabase/supabase-js';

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

export async function GET(req: NextRequest) {
  // Check authentication
  const authError = await requireAuth(req);
  if (authError) return authError;

  try {
    // Get performance metrics from various sources
    const [appMetrics, queueStats, dbMetrics] = await Promise.all([
      // Application-level metrics
      getPerformanceMetrics(),

      // Webhook queue statistics
      webhookQueue.getStats(),

      // Database performance metrics
      supabase.rpc('get_payment_health_metrics', { p_days: 1 }),
    ]);

    // Get database query performance
    const { data: queryPerf } = await supabase
      .from('payment_performance_summary')
      .select('*')
      .limit(10);

    // Get recent critical events
    const { data: criticalEvents } = await supabase
      .from('critical_payment_events')
      .select('*')
      .limit(5);

    return NextResponse.json({
      timestamp: new Date().toISOString(),
      application: {
        ...appMetrics,
        uptime: process.uptime(),
        memoryUsage: process.memoryUsage(),
      },
      webhooks: queueStats,
      database: {
        health: dbMetrics.data,
        queryPerformance: queryPerf || [],
        criticalEvents: criticalEvents || [],
      },
      recommendations: generateRecommendations(appMetrics, queueStats, dbMetrics.data),
    });
  } catch (error) {
    console.error('Performance metrics error:', error);
    return NextResponse.json({ error: 'Failed to fetch performance metrics' }, { status: 500 });
  }
}

function generateRecommendations(appMetrics: any, queueStats: any, dbMetrics: any): string[] {
  const recommendations: string[] = [];

  // Check cache performance
  if (appMetrics.cacheStats && appMetrics.metrics.checkCredits) {
    const cacheHitRate = appMetrics.metrics.checkCredits.cacheHitRate || 0;
    if (cacheHitRate < 80) {
      recommendations.push(
        `Low cache hit rate (${cacheHitRate.toFixed(1)}%). Consider increasing cache TTL.`
      );
    }
  }

  // Check response times
  if (appMetrics.metrics.checkCredits?.p95Duration > 100) {
    recommendations.push('Credit check P95 latency is high. Review database indexes.');
  }

  // Check webhook queue
  if (queueStats.pending > 100) {
    recommendations.push(
      `High webhook queue depth (${queueStats.pending}). Consider scaling webhook processing.`
    );
  }

  if (queueStats.failed > 10) {
    recommendations.push(
      `Multiple failed webhooks (${queueStats.failed}). Check webhook error logs.`
    );
  }

  // Check database metrics
  if (dbMetrics?.errors?.total_errors > 50) {
    recommendations.push('High error rate detected. Review payment_logs for details.');
  }

  if (dbMetrics?.credit_usage?.users_at_limit > 10) {
    recommendations.push('Many users hitting daily limits. Consider promotional messaging.');
  }

  if (recommendations.length === 0) {
    recommendations.push('All systems operating within normal parameters.');
  }

  return recommendations;
}
