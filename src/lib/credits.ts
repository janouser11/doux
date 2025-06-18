import { supabaseAdmin } from './supabase';

export interface CreditResult {
  allowed: boolean;
  current_usage: number;
  limit: number;
  remaining: number;
  message: string;
}

export interface CreditStatus {
  current_usage: number;
  limit: number;
  remaining: number;
  percentage_used: number;
  warning_threshold: boolean;
  limit_reached: boolean;
}

/**
 * Check and deduct a credit for the given tenant
 * Uses the database function to ensure atomic operations
 */
export async function checkAndDeductCredit(
  tenantId: string,
  operationType: string = 'ai_operation'
): Promise<CreditResult> {
  try {
    const { data, error } = await supabaseAdmin.rpc('check_and_deduct_credit', {
      p_tenant_id: tenantId,
      p_operation_type: operationType,
    });

    if (error) {
      console.error('Credit check error:', error);
      throw new Error(`Credit system error: ${error.message}`);
    }

    return data as CreditResult;
  } catch (error) {
    console.error('Credit deduction failed:', error);
    throw error;
  }
}

/**
 * Get daily limit based on environment
 */
function getDailyLimit(): number {
  // Check if we're in staging environment
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL || '';
  const isStaging =
    appUrl.includes('staging') ||
    appUrl.includes('preview') ||
    process.env.NODE_ENV === 'development';

  return isStaging ? 100 : 50;
}

/**
 * Get current credit status for a tenant without deducting
 */
export async function getCreditStatus(tenantId: string): Promise<CreditStatus> {
  try {
    const { data: usage, error } = await supabaseAdmin
      .from('api_usage')
      .select('operations_count')
      .eq('tenant_id', tenantId)
      .eq('date', new Date().toISOString().split('T')[0])
      .single();

    if (error && error.code !== 'PGRST116') {
      throw error;
    }

    const currentUsage = usage?.operations_count || 0;
    const limit = getDailyLimit();
    const remaining = Math.max(0, limit - currentUsage);
    const percentageUsed = (currentUsage / limit) * 100;

    return {
      current_usage: currentUsage,
      limit,
      remaining,
      percentage_used: percentageUsed,
      warning_threshold: percentageUsed >= 80,
      limit_reached: currentUsage >= limit,
    };
  } catch (error) {
    console.error('Error fetching credit status:', error);
    throw error;
  }
}

/**
 * Initialize daily credit tracking for a new tenant
 */
export async function initializeTenantCredits(tenantId: string): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from('api_usage').upsert(
      {
        tenant_id: tenantId,
        date: new Date().toISOString().split('T')[0],
        operations_count: 0,
      },
      {
        onConflict: 'tenant_id,date',
        ignoreDuplicates: true,
      }
    );

    if (error) {
      throw error;
    }
  } catch (error) {
    console.error('Error initializing tenant credits:', error);
    throw error;
  }
}

/**
 * Get credit usage for multiple days (for analytics)
 */
export async function getCreditHistory(
  tenantId: string,
  days: number = 7
): Promise<Array<{ date: string; usage: number }>> {
  try {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const { data, error } = await supabaseAdmin
      .from('api_usage')
      .select('date, operations_count')
      .eq('tenant_id', tenantId)
      .gte('date', startDate.toISOString().split('T')[0])
      .order('date', { ascending: false });

    if (error) {
      throw error;
    }

    return (data || []).map((item) => ({
      date: item.date,
      usage: item.operations_count,
    }));
  } catch (error) {
    console.error('Error fetching credit history:', error);
    throw error;
  }
}

/**
 * Check if tenant can perform an operation without deducting credit
 */
export async function canPerformOperation(tenantId: string): Promise<boolean> {
  try {
    const status = await getCreditStatus(tenantId);
    return !status.limit_reached;
  } catch (error) {
    console.error('Error checking operation permission:', error);
    return false;
  }
}

/**
 * Reset credits for all tenants (daily cron job)
 * This would typically be called by a cron job at midnight UTC
 */
export async function resetDailyCredits(): Promise<void> {
  try {
    // This doesn't actually reset anything - the database function
    // automatically creates new records for each day
    // But we can use this to clean up old records if needed

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { error } = await supabaseAdmin
      .from('api_usage')
      .delete()
      .lt('date', thirtyDaysAgo.toISOString().split('T')[0]);

    if (error) {
      console.error('Error cleaning up old credit records:', error);
    }

    console.log('Daily credit reset completed');
  } catch (error) {
    console.error('Error during daily credit reset:', error);
    throw error;
  }
}
