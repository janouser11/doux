import { 
  auditSubscriptions, 
  cleanupAllOrphaned, 
  cleanupSingleOrphaned,
  createBackup,
  restoreFromBackup
} from '../../diagnostic/services/cleanup';
import { createClient } from '@supabase/supabase-js';
import { findSubscription, verifyAPIAccess } from '../../diagnostic/services/diagnostic';
import * as fs from 'fs/promises';

// Mock dependencies
jest.mock('@supabase/supabase-js');
jest.mock('../../diagnostic/services/diagnostic');
jest.mock('fs/promises');

const mockSupabase = {
  from: jest.fn(() => ({
    select: jest.fn(() => ({
      not: jest.fn(() => ({
        is: jest.fn(() => Promise.resolve({ data: [], error: null }))
      })),
      eq: jest.fn(() => ({
        single: jest.fn(() => Promise.resolve({ data: null, error: null }))
      })),
      data: [],
      error: null
    })),
    delete: jest.fn(() => ({
      eq: jest.fn(() => Promise.resolve({ error: null })),
      neq: jest.fn(() => Promise.resolve({ error: null }))
    })),
    insert: jest.fn(() => Promise.resolve({ error: null }))
  }))
};

describe('Cleanup Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (createClient as jest.Mock).mockReturnValue(mockSupabase);
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_KEY = 'test-service-key';
    
    // Mock verifyAPIAccess to always return valid
    (verifyAPIAccess as jest.Mock).mockResolvedValue({
      apiKeyValid: true,
      environment: 'test',
      version: '1.0.0'
    });

    // Mock fs functions
    (fs.mkdir as jest.Mock).mockResolvedValue(undefined);
    (fs.writeFile as jest.Mock).mockResolvedValue(undefined);
    (fs.readFile as jest.Mock).mockResolvedValue('{}');
  });

  describe('auditSubscriptions', () => {
    it('should identify orphaned subscriptions', async () => {
      const mockLocalData = [
        { subscription_id: '123', user_id: 'user1' },
        { subscription_id: '456', user_id: 'user2' },
        { subscription_id: 'test_sub_789', user_id: 'user3' }
      ];

      mockSupabase.from.mockReturnValue({
        select: jest.fn(() => ({
          not: jest.fn(() => ({
            is: jest.fn(() => Promise.resolve({ 
              data: mockLocalData, 
              error: null 
            }))
          }))
        }))
      });

      (findSubscription as jest.Mock)
        .mockResolvedValueOnce({ found: true }) // 123 exists
        .mockResolvedValueOnce({ found: false }) // 456 doesn't exist
        .mockResolvedValueOnce({ found: false }); // test_sub_789 doesn't exist

      const report = await auditSubscriptions();

      expect(report.local_subscriptions).toBe(3);
      expect(report.status_breakdown.synced).toBe(1);
      expect(report.status_breakdown.orphaned).toBe(1);
      expect(report.status_breakdown.format_mismatches).toBe(1);
      expect(report.orphaned_details).toHaveLength(1);
      expect(report.orphaned_details[0].id).toBe('456');
    });

    it('should handle database errors gracefully', async () => {
      mockSupabase.from.mockReturnValue({
        select: jest.fn(() => ({
          not: jest.fn(() => ({
            is: jest.fn(() => Promise.resolve({ 
              data: null, 
              error: new Error('Database error') 
            }))
          }))
        }))
      });

      const report = await auditSubscriptions();

      expect(report.error).toBe('Failed to query local subscriptions');
      expect(report.local_subscriptions).toBe(0);
    });
  });

  describe('createBackup', () => {
    it('should create backup of user_credits table', async () => {
      const mockData = [
        { subscription_id: '123', user_id: 'user1', credits: 100 }
      ];

      mockSupabase.from.mockReturnValue({
        select: jest.fn(() => Promise.resolve({ 
          data: mockData, 
          error: null 
        }))
      });

      const backup = await createBackup();

      expect(backup.success).toBe(true);
      expect(backup.timestamp).toBeDefined();
      expect(backup.data).toEqual(mockData);
      expect(backup.count).toBe(1);
    });

    it('should handle backup errors', async () => {
      mockSupabase.from.mockReturnValue({
        select: jest.fn(() => Promise.resolve({ 
          data: null, 
          error: new Error('Backup failed') 
        }))
      });

      const backup = await createBackup();

      expect(backup.success).toBe(false);
      expect(backup.error).toBe('Failed to create backup: Backup failed');
    });
  });

  describe('cleanupAllOrphaned', () => {
    it('should delete all orphaned records', async () => {
      const mockLocalData = [
        { subscription_id: '123', user_id: 'user1' },
        { subscription_id: '456', user_id: 'user2' }
      ];

      // Mock backup
      mockSupabase.from.mockReturnValueOnce({
        select: jest.fn(() => Promise.resolve({ 
          data: mockLocalData, 
          error: null 
        }))
      });

      // Mock audit query
      mockSupabase.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          not: jest.fn(() => ({
            is: jest.fn(() => Promise.resolve({ 
              data: mockLocalData, 
              error: null 
            }))
          }))
        }))
      });

      (findSubscription as jest.Mock)
        .mockResolvedValueOnce({ found: true }) // 123 exists
        .mockResolvedValueOnce({ found: false }); // 456 doesn't exist

      // Mock delete
      const mockDelete = jest.fn(() => ({
        eq: jest.fn(() => Promise.resolve({ error: null }))
      }));
      mockSupabase.from.mockReturnValue({
        delete: mockDelete
      });

      const report = await cleanupAllOrphaned();

      expect(report.success).toBe(true);
      expect(report.deleted_count).toBe(1);
      expect(report.deleted_ids).toEqual(['456']);
      expect(mockDelete).toHaveBeenCalled();
    });

    it('should rollback on delete failure', async () => {
      const mockLocalData = [
        { subscription_id: '456', user_id: 'user2' }
      ];

      // Mock backup
      mockSupabase.from.mockReturnValueOnce({
        select: jest.fn(() => Promise.resolve({ 
          data: mockLocalData, 
          error: null 
        }))
      });

      // Mock audit query
      mockSupabase.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          not: jest.fn(() => ({
            is: jest.fn(() => Promise.resolve({ 
              data: mockLocalData, 
              error: null 
            }))
          }))
        }))
      });

      (findSubscription as jest.Mock)
        .mockResolvedValueOnce({ found: false }); // 456 doesn't exist

      // Mock delete failure
      mockSupabase.from.mockReturnValue({
        delete: jest.fn(() => ({
          eq: jest.fn(() => Promise.resolve({ 
            error: new Error('Delete failed') 
          }))
        }))
      });

      const report = await cleanupAllOrphaned();

      expect(report.success).toBe(false);
      expect(report.error).toContain('Failed to delete orphaned record');
    });
  });

  describe('cleanupSingleOrphaned', () => {
    it('should delete a single orphaned record', async () => {
      const subscriptionId = '456';

      // Mock audit - subscription doesn't exist
      (findSubscription as jest.Mock).mockResolvedValue({ found: false });

      // Mock backup (cleanup service creates backup)
      mockSupabase.from.mockReturnValueOnce({
        select: jest.fn(() => Promise.resolve({ 
          data: [{ subscription_id: subscriptionId }], 
          error: null 
        }))
      });

      // Mock get single record
      mockSupabase.from.mockReturnValueOnce({
        select: jest.fn(() => ({
          eq: jest.fn(() => ({
            single: jest.fn(() => Promise.resolve({ 
              data: { subscription_id: subscriptionId, user_id: 'user2' }, 
              error: null 
            }))
          }))
        }))
      });

      // Mock delete
      mockSupabase.from.mockReturnValueOnce({
        delete: jest.fn(() => ({
          eq: jest.fn(() => Promise.resolve({ error: null }))
        }))
      });

      const report = await cleanupSingleOrphaned(subscriptionId);

      expect(report.success).toBe(true);
      expect(report.summary.orphaned_removed).toBe(1);
    });

    it('should not delete synced records', async () => {
      const subscriptionId = '123';

      // Mock audit - subscription exists in Lemon Squeezy
      (findSubscription as jest.Mock).mockResolvedValue({ found: true });

      const report = await cleanupSingleOrphaned(subscriptionId);

      expect(report.success).toBe(false);
      expect(report.error).toBe('Cannot delete: Subscription 123 exists in Lemon Squeezy');
    });
  });

  describe('restoreFromBackup', () => {
    it('should restore data from backup file', async () => {
      const backupData = [
        { subscription_id: '123', user_id: 'user1', credits: 100 }
      ];

      // Mock file read with proper backup format
      (fs.readFile as jest.Mock).mockResolvedValueOnce(JSON.stringify({
        timestamp: new Date().toISOString(),
        data: backupData,
        count: 1
      }));

      // Mock delete all
      mockSupabase.from.mockReturnValueOnce({
        delete: jest.fn(() => ({
          neq: jest.fn(() => Promise.resolve({ error: null }))
        }))
      });

      // Mock insert
      mockSupabase.from.mockReturnValueOnce({
        insert: jest.fn(() => Promise.resolve({ error: null }))
      });

      const result = await restoreFromBackup('backup-2025-01-13.json');

      expect(result.success).toBe(true);
      expect(result.restored_count).toBe(1);
    });
  });
});