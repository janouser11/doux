'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  Users,
  TrendingUp,
  AlertCircle,
  DollarSign,
  Activity,
  CheckCircle,
  XCircle,
  Clock,
  RefreshCw,
} from 'lucide-react';

interface PaymentMetrics {
  overview: {
    total_users: number;
    pro_users: number;
    free_users: number;
    conversion_rate: string;
    estimated_mrr: number;
  };
  tier_distribution: {
    free: number;
    pro: number;
    total: number;
  };
  subscription_status: {
    active: number;
    past_due: number;
    cancelled: number;
    expired: number;
  };
  credit_usage: {
    average_daily_usage: {
      free: number;
      pro: number;
    };
    total_credits_used_period: number;
  };
  conversion_metrics: {
    total_conversions: number;
    total_cancellations: number;
    total_resumptions: number;
    failed_payments: number;
  };
  webhook_stats: {
    total_events: number;
    successful_events: number;
    pending_events: number;
  };
  recent_events: Array<{
    id: string;
    type: string;
    user_id: string | null;
    created_at: string;
    processed: boolean;
  }>;
  period: {
    days: number;
    start_date: string;
    end_date: string;
  };
}

interface HealthCheckStatus {
  database: boolean;
  lemonsqueezy: boolean;
  credits: boolean;
  webhooks: boolean;
  lastChecked: string;
}

export default function PaymentAdminDashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [metrics, setMetrics] = useState<PaymentMetrics | null>(null);
  const [healthStatus, setHealthStatus] = useState<HealthCheckStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Check if user is admin
  const isAdmin =
    session?.user?.email &&
    process.env.NEXT_PUBLIC_ADMIN_EMAILS?.split(',').includes(session.user.email);

  useEffect(() => {
    if (status === 'loading') return;
    if (!session || !isAdmin) {
      router.push('/');
      return;
    }
    fetchData();
  }, [session, status, isAdmin, router]);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch payment metrics
      const metricsRes = await fetch('/api/admin/payment-metrics?days=30');
      if (!metricsRes.ok) throw new Error('Failed to fetch metrics');
      const metricsData = await metricsRes.json();
      setMetrics(metricsData);

      // Fetch health check status
      const healthRes = await fetch('/api/health/payments');
      if (!healthRes.ok) throw new Error('Failed to fetch health status');
      const healthData = await healthRes.json();
      setHealthStatus(healthData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4 text-gray-400" />
          <p className="text-gray-500">Loading payment metrics...</p>
        </div>
      </div>
    );
  }

  if (!session || !isAdmin) {
    return null;
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-8 w-8 text-red-500 mx-auto mb-4" />
          <p className="text-red-600">Error: {error}</p>
          <button
            onClick={fetchData}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm mb-8 p-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-gray-900">Payment System Monitoring</h1>
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* Health Check Status */}
        <div className="bg-white rounded-lg shadow-sm mb-8 p-6">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Activity className="h-5 w-5" />
            System Health
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {healthStatus &&
              Object.entries(healthStatus)
                .filter(([key]) => key !== 'lastChecked')
                .map(([key, value]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded"
                  >
                    <span className="capitalize">{key.replace('_', ' ')}</span>
                    {value ? (
                      <CheckCircle className="h-5 w-5 text-green-500" />
                    ) : (
                      <XCircle className="h-5 w-5 text-red-500" />
                    )}
                  </div>
                ))}
          </div>
          {healthStatus && (
            <p className="text-sm text-gray-500 mt-4">
              Last checked: {new Date(healthStatus.lastChecked).toLocaleString()}
            </p>
          )}
        </div>

        {/* Key Metrics Overview */}
        {metrics && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
              <div className="bg-white rounded-lg shadow-sm p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Users</p>
                    <p className="text-2xl font-bold">{metrics.overview.total_users}</p>
                  </div>
                  <Users className="h-8 w-8 text-blue-500" />
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-sm p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Pro Users</p>
                    <p className="text-2xl font-bold">{metrics.overview.pro_users}</p>
                    <p className="text-xs text-gray-500">{metrics.overview.conversion_rate}</p>
                  </div>
                  <CreditCard className="h-8 w-8 text-green-500" />
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-sm p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Estimated MRR</p>
                    <p className="text-2xl font-bold">${metrics.overview.estimated_mrr}</p>
                  </div>
                  <DollarSign className="h-8 w-8 text-green-600" />
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-sm p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Failed Payments</p>
                    <p className="text-2xl font-bold">
                      {metrics.conversion_metrics.failed_payments}
                    </p>
                  </div>
                  <AlertCircle className="h-8 w-8 text-red-500" />
                </div>
              </div>
            </div>

            {/* Detailed Metrics */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              {/* Credit Usage */}
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="text-lg font-semibold mb-4">Daily Credit Usage</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Free Tier Average</span>
                    <span className="font-medium">
                      {metrics.credit_usage.average_daily_usage.free.toFixed(1)} / 10
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Pro Tier Average</span>
                    <span className="font-medium">
                      {metrics.credit_usage.average_daily_usage.pro.toFixed(1)} / 100
                    </span>
                  </div>
                  <div className="pt-3 border-t">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600">Total Credits Used (30d)</span>
                      <span className="font-bold">
                        {metrics.credit_usage.total_credits_used_period}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Subscription Status */}
              <div className="bg-white rounded-lg shadow-sm p-6">
                <h3 className="text-lg font-semibold mb-4">Subscription Status</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Active</span>
                    <span className="font-medium text-green-600">
                      {metrics.subscription_status.active}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Past Due</span>
                    <span className="font-medium text-yellow-600">
                      {metrics.subscription_status.past_due}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Cancelled</span>
                    <span className="font-medium text-red-600">
                      {metrics.subscription_status.cancelled}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Expired</span>
                    <span className="font-medium text-gray-600">
                      {metrics.subscription_status.expired}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Webhook Stats */}
            <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
              <h3 className="text-lg font-semibold mb-4">Webhook Processing Stats</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center p-4 bg-gray-50 rounded">
                  <p className="text-2xl font-bold">{metrics.webhook_stats.total_events}</p>
                  <p className="text-sm text-gray-600">Total Events</p>
                </div>
                <div className="text-center p-4 bg-green-50 rounded">
                  <p className="text-2xl font-bold text-green-600">
                    {metrics.webhook_stats.successful_events}
                  </p>
                  <p className="text-sm text-gray-600">Processed</p>
                </div>
                <div className="text-center p-4 bg-yellow-50 rounded">
                  <p className="text-2xl font-bold text-yellow-600">
                    {metrics.webhook_stats.pending_events}
                  </p>
                  <p className="text-sm text-gray-600">Pending</p>
                </div>
              </div>
            </div>

            {/* Recent Events */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold mb-4">Recent Webhook Events</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Event Type
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        User ID
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Timestamp
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {metrics.recent_events.map((event) => (
                      <tr key={event.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {event.type.replace('subscription_', '')}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {event.user_id || 'N/A'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {new Date(event.created_at).toLocaleString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {event.processed ? (
                            <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                              Processed
                            </span>
                          ) : (
                            <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">
                              Pending
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
