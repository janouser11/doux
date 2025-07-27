import { createClient } from '@supabase/supabase-js';
import fs from 'fs/promises';
import path from 'path';
import { BackupMetadata } from '../types/cleanup';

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
 * Create a backup of subscription-related data
 */
export async function createBackup(): Promise<BackupMetadata> {
  const supabase = getSupabaseClient();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(process.cwd(), 'backups');
  const filename = `subscription_backup_${timestamp}.json`;
  const filepath = path.join(backupDir, filename);

  try {
    // Ensure backup directory exists
    await fs.mkdir(backupDir, { recursive: true });

    // Fetch all user_credits records
    const { data: userCredits, error: creditsError } = await supabase
      .from('user_credits')
      .select('*')
      .not('subscription_id', 'is', null);

    if (creditsError) {
      throw new Error(`Failed to fetch user_credits: ${creditsError.message}`);
    }

    // Create backup data structure
    const backupData = {
      metadata: {
        timestamp: new Date().toISOString(),
        version: '1.0',
        tables: ['user_credits']
      },
      data: {
        user_credits: userCredits || []
      }
    };

    // Write backup to file
    await fs.writeFile(filepath, JSON.stringify(backupData, null, 2));

    console.log(`✅ Backup created: ${filename}`);

    return {
      timestamp: new Date().toISOString(),
      filename,
      records_backed_up: userCredits?.length || 0,
      backup_type: 'subscriptions'
    };
  } catch (error) {
    console.error('Backup creation failed:', error);
    throw error;
  }
}

/**
 * Restore from a backup file
 */
export async function restoreFromBackup(filename: string): Promise<void> {
  const supabase = getSupabaseClient();
  const filepath = path.join(process.cwd(), 'backups', filename);

  try {
    // Read backup file
    const backupContent = await fs.readFile(filepath, 'utf-8');
    const backupData = JSON.parse(backupContent);

    if (!backupData.data?.user_credits) {
      throw new Error('Invalid backup file format');
    }

    console.log(`📂 Restoring ${backupData.data.user_credits.length} records from backup...`);

    // Restore user_credits records
    for (const record of backupData.data.user_credits) {
      const { error } = await supabase
        .from('user_credits')
        .upsert(record, { onConflict: 'id' });

      if (error) {
        console.error(`Failed to restore record ${record.id}:`, error);
      }
    }

    console.log('✅ Backup restored successfully');
  } catch (error) {
    console.error('Restore failed:', error);
    throw error;
  }
}

/**
 * List available backups
 */
export async function listBackups(): Promise<string[]> {
  const backupDir = path.join(process.cwd(), 'backups');
  
  try {
    await fs.mkdir(backupDir, { recursive: true });
    const files = await fs.readdir(backupDir);
    return files.filter(f => f.startsWith('subscription_backup_') && f.endsWith('.json'));
  } catch (error) {
    console.error('Failed to list backups:', error);
    return [];
  }
}