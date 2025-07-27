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
  // Drop existing test tables if they exist
  const { error: dropError } = await testSupabase.rpc('drop_test_tables');
  if (dropError) {
    // Ignore errors if function doesn't exist
    console.log('Could not drop test tables (function may not exist):', dropError.message);
  }

  // Create test tables
  const testTablesSQL = `
    -- Create test tasks table
    DROP TABLE IF EXISTS ${TEST_TABLE_PREFIX}tasks CASCADE;
    DROP TABLE IF EXISTS ${TEST_TABLE_PREFIX}conversations CASCADE;
    DROP TYPE IF EXISTS ${TEST_TABLE_PREFIX}priority_enum CASCADE;
    DROP TYPE IF EXISTS ${TEST_TABLE_PREFIX}status_enum CASCADE;

    -- Create test enums
    CREATE TYPE ${TEST_TABLE_PREFIX}priority_enum AS ENUM ('low', 'medium', 'high', 'urgent');
    CREATE TYPE ${TEST_TABLE_PREFIX}status_enum AS ENUM ('inbox', 'active', 'completed', 'archived');

    -- Test tasks table
    CREATE TABLE ${TEST_TABLE_PREFIX}tasks (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title VARCHAR(500) NOT NULL,
        description TEXT,
        due_date TIMESTAMPTZ,
        priority ${TEST_TABLE_PREFIX}priority_enum NOT NULL DEFAULT 'medium',
        status ${TEST_TABLE_PREFIX}status_enum NOT NULL DEFAULT 'inbox',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        completed_at TIMESTAMPTZ,
        metadata JSONB DEFAULT '{}'
    );

    -- Test conversations table
    CREATE TABLE ${TEST_TABLE_PREFIX}conversations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        messages JSONB NOT NULL DEFAULT '[]',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    -- Create indexes for test tables
    CREATE INDEX idx_${TEST_TABLE_PREFIX}tasks_status_due_date ON ${TEST_TABLE_PREFIX}tasks (status, due_date);
    CREATE INDEX idx_${TEST_TABLE_PREFIX}tasks_created_at ON ${TEST_TABLE_PREFIX}tasks (created_at DESC);
    CREATE INDEX idx_${TEST_TABLE_PREFIX}tasks_status ON ${TEST_TABLE_PREFIX}tasks (status) WHERE status != 'archived';

    -- Enable Row Level Security for test tables
    ALTER TABLE ${TEST_TABLE_PREFIX}tasks ENABLE ROW LEVEL SECURITY;
    ALTER TABLE ${TEST_TABLE_PREFIX}conversations ENABLE ROW LEVEL SECURITY;

    -- Create test policies (allow all operations)
    CREATE POLICY "Allow all operations on test tasks" ON ${TEST_TABLE_PREFIX}tasks FOR ALL USING (true);
    CREATE POLICY "Allow all operations on test conversations" ON ${TEST_TABLE_PREFIX}conversations FOR ALL USING (true);

    -- Create helper function to drop test tables
    CREATE OR REPLACE FUNCTION drop_test_tables()
    RETURNS void AS $$
    BEGIN
        DROP TABLE IF EXISTS ${TEST_TABLE_PREFIX}tasks CASCADE;
        DROP TABLE IF EXISTS ${TEST_TABLE_PREFIX}conversations CASCADE;
        DROP TYPE IF EXISTS ${TEST_TABLE_PREFIX}priority_enum CASCADE;
        DROP TYPE IF EXISTS ${TEST_TABLE_PREFIX}status_enum CASCADE;
    END;
    $$ LANGUAGE plpgsql;
  `;

  const { error } = await testSupabase.rpc('exec_sql', { sql: testTablesSQL });
  if (error) {
    throw new Error(`Failed to setup test tables: ${error.message}`);
  }

  console.log('✅ Test database tables created successfully');
}

/**
 * Clean up test tables and data
 */
export async function cleanupTestTables() {
  const { error: cleanupError } = await testSupabase.rpc('drop_test_tables');
  if (cleanupError) {
    // Ignore errors if tables don't exist
    console.log('Could not drop test tables:', cleanupError.message);
  }
  console.log('🧹 Test database cleaned up');
}

/**
 * Clear all test data (keeping tables)
 */
export async function clearTestData() {
  await testSupabase
    .from(`${TEST_TABLE_PREFIX}tasks`)
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000');
  await testSupabase
    .from(`${TEST_TABLE_PREFIX}conversations`)
    .delete()
    .neq('id', '00000000-0000-0000-0000-000000000000');
  console.log('🗑️  Test data cleared');
}

/**
 * Test-specific task service that uses prefixed tables
 */
export class TestTaskService {
  static async createTask(task: any) {
    const { data, error } = await testSupabase
      .from(`${TEST_TABLE_PREFIX}tasks`)
      .insert([task])
      .select()
      .single();

    if (error) throw new Error(`Failed to create test task: ${error.message}`);
    return data;
  }

  static async getTasks(params: any = {}) {
    let query = testSupabase.from(`${TEST_TABLE_PREFIX}tasks`).select('*', { count: 'exact' });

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

  static async deleteTask(id: string) {
    const { error } = await testSupabase.from(`${TEST_TABLE_PREFIX}tasks`).delete().eq('id', id);

    if (error) throw new Error(`Failed to delete test task: ${error.message}`);
  }
}
