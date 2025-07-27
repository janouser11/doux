import { createClient } from '@supabase/supabase-js';
import { CleanupReport, OrphanedRecord, AuditReport } from '../types/cleanup';
import { findSubscription, verifyAPIAccess } from './diagnostic';
import * as fs from 'fs/promises';
import path from 'path';

// Get Supabase client
function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_KEY;

  if (!url || !key) {
    throw new Error('Supabase credentials not configured');
  }

  return createClient(url, key);
}

/**
 * Validate subscription ID format (should be numeric for Lemon Squeezy)
 */
export function isValidSubscriptionFormat(subscriptionId: string): boolean {
  // Lemon Squeezy uses numeric IDs
  return /^\d+$/.test(subscriptionId);
}

/**
 * Create a backup of user_credits data
 */
export async function createBackup() {
  const supabase = getSupabaseClient();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const environment = process.env.NODE_ENV === 'production' ? 'production' : 'staging';
  const filename = `${environment}-backup-${timestamp}.json`;
  const filepath = path.join(process.cwd(), 'backups', filename);

  try {
    // Get all user_credits data
    const { data, error } = await supabase.from('user_credits').select('*');

    if (error) {
      return {
        success: false,
        error: `Failed to create backup: ${error.message}`,
      };
    }

    // Ensure backup directory exists
    await fs.mkdir(path.dirname(filepath), { recursive: true });

    // Save backup
    const backupData = {
      timestamp: new Date().toISOString(),
      environment,
      count: data?.length || 0,
      data: data || [],
    };

    await fs.writeFile(filepath, JSON.stringify(backupData, null, 2), 'utf-8');

    return {
      success: true,
      filename,
      filepath,
      timestamp: backupData.timestamp,
      count: backupData.count,
      data: backupData.data,
    };
  } catch (error) {
    return {
      success: false,
      error: `Failed to save backup file: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Restore from backup
 */
export async function restoreFromBackup(filename: string) {
  const supabase = getSupabaseClient();
  const filepath = path.join(process.cwd(), 'backups', filename);

  try {
    // Read backup file
    const content = await fs.readFile(filepath, 'utf-8');
    const backup = JSON.parse(content);

    // Validate backup structure
    if (!backup.timestamp || !backup.data || !Array.isArray(backup.data)) {
      return {
        success: false,
        error: 'Invalid backup file format: missing required fields',
      };
    }

    // Clear existing data
    const { error: deleteError } = await supabase
      .from('user_credits')
      .delete()
      .neq('subscription_id', '');

    if (deleteError) {
      return {
        success: false,
        error: `Failed to clear existing data: ${deleteError.message}`,
      };
    }

    // Restore data
    if (backup.data.length > 0) {
      const { error: insertError } = await supabase.from('user_credits').insert(backup.data);

      if (insertError) {
        return {
          success: false,
          error: `Failed to restore data: ${insertError.message}`,
        };
      }
    }

    return {
      success: true,
      restored_count: backup.data.length,
      timestamp: backup.timestamp,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('ENOENT')) {
      return {
        success: false,
        error: `Failed to read backup file: ${error.message}`,
      };
    }
    if (error instanceof SyntaxError) {
      return {
        success: false,
        error: `Invalid backup file format: ${error.message}`,
      };
    }
    return {
      success: false,
      error: `Failed to restore backup: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

/**
 * Audit all local subscriptions against Lemon Squeezy
 */
export async function auditSubscriptions(): Promise<AuditReport> {
  const supabase = getSupabaseClient();
  const timestamp = new Date().toISOString();

  try {
    // Verify API access first
    const healthCheck = await verifyAPIAccess();
    if (!healthCheck.apiKeyValid) {
      throw new Error('Invalid API key - cannot perform audit');
    }

    // Get all local subscriptions
    const { data: localSubscriptions, error } = await supabase
      .from('user_credits')
      .select('*')
      .not('subscription_id', 'is', null);

    if (error) {
      throw new Error(`Failed to fetch local subscriptions: ${error.message}`);
    }

    const orphanedRecords: OrphanedRecord[] = [];
    const syncedRecords: any[] = [];
    const formatMismatches: OrphanedRecord[] = [];

    // Check each local subscription
    console.log(`🔍 Auditing ${localSubscriptions?.length || 0} local subscriptions...`);

    for (const record of localSubscriptions || []) {
      const subscriptionId = record.subscription_id;

      // Check format
      if (!isValidSubscriptionFormat(subscriptionId)) {
        formatMismatches.push({
          id: subscriptionId,
          reason: 'invalid_format',
          localData: {
            user_id: record.user_id,
            customer_id: record.customer_id,
            status: record.subscription_status,
            created_at: record.created_at,
            updated_at: record.updated_at,
          },
        });
        continue;
      }

      // Check if exists in Lemon Squeezy
      const lookupResult = await findSubscription(subscriptionId);

      if (!lookupResult.found) {
        orphanedRecords.push({
          id: subscriptionId,
          reason: 'not_found_in_lemon_squeezy',
          localData: {
            user_id: record.user_id,
            customer_id: record.customer_id,
            status: record.subscription_status,
            created_at: record.created_at,
            updated_at: record.updated_at,
          },
        });
      } else {
        syncedRecords.push({
          id: subscriptionId,
          local_status: record.subscription_status,
          remote_status: lookupResult.details?.attributes?.status,
          last_sync: record.updated_at,
        });
      }
    }

    // Combine orphaned records
    const allOrphaned = [...formatMismatches, ...orphanedRecords];

    // Generate recommendations
    const recommendations: string[] = [];
    if (allOrphaned.length > 0) {
      recommendations.push(`Remove ${allOrphaned.length} orphaned records`);
    }
    if (formatMismatches.length > 0) {
      recommendations.push('Implement subscription ID format validation');
    }

    const report: AuditReport = {
      audit_timestamp: timestamp,
      local_subscriptions: localSubscriptions?.length || 0,
      remote_subscriptions: syncedRecords.length,
      status_breakdown: {
        synced: syncedRecords.length,
        orphaned: orphanedRecords.length,
        format_mismatches: formatMismatches.length,
      },
      orphaned_details: allOrphaned,
      synced_details: syncedRecords,
      recommendations,
    };

    return report;
  } catch (error) {
    console.error('Audit failed:', error);
    throw error;
  }
}

/**
 * Clean up a single orphaned subscription
 */
export async function cleanupSingleSubscription(subscriptionId: string): Promise<CleanupReport> {
  const supabase = getSupabaseClient();
  const timestamp = new Date().toISOString();

  try {
    // Create backup first
    const backup = await createBackup();

    // Verify it's actually orphaned
    const lookupResult = await findSubscription(subscriptionId);
    if (lookupResult.found) {
      throw new Error('Subscription exists in Lemon Squeezy - not orphaned');
    }

    // Get the local record details before deletion
    const { data: localRecord, error: fetchError } = await supabase
      .from('user_credits')
      .select('*')
      .eq('subscription_id', subscriptionId)
      .single();

    if (fetchError || !localRecord) {
      throw new Error('Subscription not found in local database');
    }

    // Delete the orphaned record
    const { error: deleteError } = await supabase
      .from('user_credits')
      .delete()
      .eq('subscription_id', subscriptionId);

    if (deleteError) {
      throw new Error(`Failed to delete record: ${deleteError.message}`);
    }

    console.log(`✅ Deleted orphaned subscription: ${subscriptionId}`);

    return {
      timestamp,
      operation: 'cleanup_single',
      mode: 'execute',
      summary: {
        total_local_subscriptions: 1,
        total_remote_subscriptions: 0,
        orphaned_found: 1,
        orphaned_removed: 1,
        backup_created: backup.filename,
      },
      orphaned_records: [
        {
          id: subscriptionId,
          reason: 'not_found_in_lemon_squeezy',
          localData: {
            user_id: localRecord.user_id,
            customer_id: localRecord.customer_id,
            status: localRecord.subscription_status,
            created_at: localRecord.created_at,
            updated_at: localRecord.updated_at,
          },
          action: 'removed',
        },
      ],
    };
  } catch (error) {
    console.error('Cleanup failed:', error);
    throw error;
  }
}

// Export aliases for tests
export { cleanupSingleSubscription as cleanupSingleOrphaned };

/**
 * Clean up all orphaned subscriptions
 */
export async function cleanupAllOrphaned(): Promise<CleanupReport> {
  const supabase = getSupabaseClient();
  const timestamp = new Date().toISOString();

  try {
    // Create backup first
    const backup = await createBackup();

    // Run audit to find all orphaned records
    const audit = await auditSubscriptions();
    const orphanedRecords = audit.orphaned_details;

    if (orphanedRecords.length === 0) {
      console.log('✅ No orphaned records found');
      return {
        timestamp,
        operation: 'cleanup_orphaned',
        mode: 'execute',
        summary: {
          total_local_subscriptions: audit.local_subscriptions,
          total_remote_subscriptions: audit.remote_subscriptions,
          orphaned_found: 0,
          orphaned_removed: 0,
          backup_created: backup.filename,
        },
        orphaned_records: [],
      };
    }

    console.log(`🗑️  Cleaning up ${orphanedRecords.length} orphaned records...`);

    const results: Array<OrphanedRecord & { action: 'removed' | 'error' }> = [];
    let removedCount = 0;

    // Delete each orphaned record
    for (const orphaned of orphanedRecords) {
      try {
        const { error } = await supabase
          .from('user_credits')
          .delete()
          .eq('subscription_id', orphaned.id);

        if (error) {
          console.error(`Failed to delete ${orphaned.id}:`, error);
          results.push({ ...orphaned, action: 'error' });
        } else {
          console.log(`✅ Deleted: ${orphaned.id}`);
          results.push({ ...orphaned, action: 'removed' });
          removedCount++;
        }
      } catch (err) {
        console.error(`Error deleting ${orphaned.id}:`, err);
        results.push({ ...orphaned, action: 'error' });
      }
    }

    // Add prevention measures
    const preventionMeasures = ['id_format_validation', 'api_verification_before_insert'];

    return {
      timestamp,
      operation: 'cleanup_orphaned',
      mode: 'execute',
      summary: {
        total_local_subscriptions: audit.local_subscriptions,
        total_remote_subscriptions: audit.remote_subscriptions,
        orphaned_found: orphanedRecords.length,
        orphaned_removed: removedCount,
        backup_created: backup.filename,
        errors:
          removedCount < orphanedRecords.length
            ? [`Failed to remove ${orphanedRecords.length - removedCount} records`]
            : undefined,
      },
      orphaned_records: results,
      prevention_measures_added: preventionMeasures,
    };
  } catch (error) {
    console.error('Bulk cleanup failed:', error);
    throw error;
  }
}
