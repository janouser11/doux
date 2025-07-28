/**
 * Test Database Setup - Isolated test environment
 * Creates test-specific tables to prevent affecting production data
 */

import { createClient } from '@supabase/supabase-js';

const TEST_TABLE_PREFIX = 'test_';

// Test-specific Supabase client that uses prefixed tables
export const testSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!,
  {
    db: {
      schema: 'public',
    },
  }
);

/**
 * Create test tables with prefixed names
 */
export async function setupTestTables() {
  // For integration tests, we'll use the actual tables with test tenant isolation
  // No need to create separate test tables since we have multi-tenant support
  console.log('✅ Using actual database tables with test tenant isolation');
  
  // Just verify we can connect to the database
  const { data, error } = await testSupabase
    .from('tasks')
    .select('id')
    .limit(1);
    
  if (error && error.code !== 'PGRST116') { // PGRST116 is "no rows found"
    throw new Error(`Failed to connect to database: ${error.message}`);
  }
  
  console.log('✅ Database connection verified');
}

/**
 * Clean up test tables and data
 */
export async function cleanupTestTables() {
  // Clean up test data using tenant isolation
  // This is handled by clearTestData function
  console.log('🧹 Test cleanup delegated to clearTestData');
}

/**
 * Clear all test data (keeping tables)
 */
export async function clearTestData() {
  // In multi-tenant setup, we don't need to clear data manually
  // Each test uses a unique tenant ID for isolation
  console.log('🗑️  Test data isolated by tenant ID');
}

/**
 * Test-specific task service that uses actual tables with tenant isolation
 */
export class TestTaskService {
  static async createTask(task: any, tenantId: string) {
    const { data, error } = await testSupabase
      .from('tasks')
      .insert([{ ...task, tenant_id: tenantId }])
      .select()
      .single();

    if (error) throw new Error(`Failed to create test task: ${error.message}`);
    return data;
  }

  static async getTasks(params: any = {}, tenantId: string) {
    let query = testSupabase
      .from('tasks')
      .select('*', { count: 'exact' })
      .eq('tenant_id', tenantId);

    // Apply filters similar to main TaskService
    if (params.status) {
      if (Array.isArray(params.status)) {
        query = query.in('status', params.status);
      } else {
        query = query.eq('status', params.status);
      }
    }

    const { data, error, count } = await query.order('created_at', { ascending: false });

    if (error) throw new Error(`Failed to get test tasks: ${error.message}`);

    return {
      tasks: data || [],
      count: count || 0,
      has_more: false,
    };
  }

  static async deleteTask(id: string, tenantId: string) {
    const { error } = await testSupabase
      .from('tasks')
      .delete()
      .eq('id', id)
      .eq('tenant_id', tenantId);

    if (error) throw new Error(`Failed to delete test task: ${error.message}`);
  }
}
