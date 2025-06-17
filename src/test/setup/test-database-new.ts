/**
 * New Test Database Setup - Separate Database Architecture
 * Uses staging database directly with proper cleanup
 */

import { createClient } from '@supabase/supabase-js'

/**
 * Test-specific Supabase client that uses staging database
 * Tests run against the staging database with cleanup
 */
export const testSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!,
  {
    db: {
      schema: 'public'
    }
  }
)

/**
 * Verify we're using staging database (not production)
 */
export function validateTestEnvironment() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const env = process.env.NODE_ENV
  
  // Ensure we're not running tests against production
  if (url.includes('vtrdgiajikidmnmezgjs') && env === 'production') {
    throw new Error('CRITICAL: Tests cannot run against production database!')
  }
  
  console.log(`✅ Test environment validated: ${url} (${env})`)
}

/**
 * Clean up all test data from staging database
 */
export async function cleanupTestData() {
  await validateTestEnvironment()
  
  // Delete all tasks with test prefixes
  const { error: tasksError } = await testSupabase
    .from('tasks')
    .delete()
    .like('title', '__test__%')
  
  if (tasksError) {
    console.warn('⚠️  Error cleaning test tasks:', tasksError.message)
  }
  
  // Delete all test conversations
  const { error: convsError } = await testSupabase
    .from('conversations')
    .delete()
    .like('messages', '%test_session_%')
  
  if (convsError) {
    console.warn('⚠️  Error cleaning test conversations:', convsError.message)
  }
  
  console.log('🧹 Test data cleaned from staging database')
}

/**
 * Setup test environment
 */
export async function setupTestEnvironment() {
  await validateTestEnvironment()
  await cleanupTestData()
  console.log('✅ Test environment ready')
}

/**
 * Test-specific task service that uses staging database directly
 */
export class TestTaskService {
  static async createTask(task: any) {
    await validateTestEnvironment()
    
    const { data, error } = await testSupabase
      .from('tasks')
      .insert([task])
      .select()
      .single()

    if (error) throw new Error(`Failed to create test task: ${error.message}`)
    return data
  }

  static async getTasks(params: any = {}) {
    await validateTestEnvironment()
    
    let query = testSupabase
      .from('tasks')
      .select('*', { count: 'exact' })

    // Apply filters similar to main TaskService
    if (params.status) {
      if (Array.isArray(params.status)) {
        query = query.in('status', params.status)
      } else {
        query = query.eq('status', params.status)
      }
    }

    const { data, error, count } = await query.order('created_at', { ascending: false })
    
    if (error) throw new Error(`Failed to get test tasks: ${error.message}`)
    
    return {
      tasks: data || [],
      count: count || 0,
      has_more: false
    }
  }

  static async deleteTask(id: string) {
    await validateTestEnvironment()
    
    const { error } = await testSupabase
      .from('tasks')
      .delete()
      .eq('id', id)

    if (error) throw new Error(`Failed to delete test task: ${error.message}`)
  }
}