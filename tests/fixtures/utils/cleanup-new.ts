/**
 * New Test cleanup utilities for separate database architecture
 * Works with staging database directly
 */

import { testSupabase, validateTestEnvironment } from '../setup/test-database-new';
import { TEST_PREFIX, SESSION_PREFIX } from './test-data';

/**
 * Delete all test tasks from staging database
 */
export async function cleanupTestTasks(): Promise<void> {
  await validateTestEnvironment();

  try {
    const { error } = await testSupabase.from('tasks').delete().like('title', `${TEST_PREFIX}%`);

    if (error) {
      console.warn('Failed to cleanup test tasks:', error.message);
    } else {
      console.log('Test tasks cleaned up successfully from staging database');
    }
  } catch (err) {
    console.warn('Error during test task cleanup:', err);
  }
}

/**
 * Delete test conversations from staging database
 */
export async function cleanupTestConversations(): Promise<void> {
  await validateTestEnvironment();

  try {
    // Get conversations that contain test messages
    const { data: conversations, error: fetchError } = await testSupabase
      .from('conversations')
      .select('id, messages');

    if (fetchError) {
      console.warn('Failed to fetch conversations for cleanup:', fetchError.message);
      return;
    }

    // Filter conversations that contain test data
    const testConversationIds =
      conversations
        ?.filter((conv) => {
          const messages = Array.isArray(conv.messages) ? conv.messages : [];
          return messages.some(
            (msg: any) =>
              msg?.content?.includes?.(TEST_PREFIX) ||
              msg?.response?.includes?.(TEST_PREFIX) ||
              msg?.content?.includes?.(SESSION_PREFIX)
          );
        })
        .map((conv) => conv.id) || [];

    if (testConversationIds.length > 0) {
      const { error } = await testSupabase
        .from('conversations')
        .delete()
        .in('id', testConversationIds);

      if (error) {
        console.warn('Failed to cleanup test conversations:', error.message);
      } else {
        console.log(
          `Cleaned up ${testConversationIds.length} test conversations from staging database`
        );
      }
    }
  } catch (err) {
    console.warn('Error during test conversation cleanup:', err);
  }
}

/**
 * Cleanup orphaned test data (older than 24 hours) from staging database
 */
export async function cleanupOrphanedTestData(): Promise<void> {
  await validateTestEnvironment();

  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  try {
    // Cleanup old test tasks
    const { error: taskError } = await testSupabase
      .from('tasks')
      .delete()
      .like('title', `${TEST_PREFIX}%`)
      .lt('created_at', twentyFourHoursAgo);

    if (taskError) {
      console.warn('Failed to cleanup orphaned test tasks:', taskError.message);
    } else {
      console.log('Orphaned test data cleaned up from staging database');
    }
  } catch (err) {
    console.warn('Error during orphaned test data cleanup:', err);
  }
}

/**
 * Complete test cleanup - run in afterAll hooks
 */
export async function completeTestCleanup(): Promise<void> {
  await validateTestEnvironment();

  await Promise.all([cleanupTestTasks(), cleanupTestConversations()]);

  console.log('Complete test cleanup finished for staging database');
}

/**
 * Setup test environment - run in beforeAll hooks
 */
export async function setupTestEnvironment(): Promise<void> {
  await validateTestEnvironment();

  // Clean up any existing test data
  await completeTestCleanup();

  // Reset API call counter
  if ((global as any).testApiCallCount !== undefined) {
    (global as any).testApiCallCount = 0;
  }

  console.log('Test environment set up and cleaned for staging database');
}

/**
 * Verify staging database is clean (no production data pollution)
 */
export async function verifyStagingDatabaseClean(): Promise<boolean> {
  await validateTestEnvironment();

  try {
    // Check for any tasks that don't have test prefixes (potential production data)
    const { data: nonTestTasks, error } = await testSupabase
      .from('tasks')
      .select('id, title')
      .not('title', 'like', `${TEST_PREFIX}%`)
      .limit(5);

    if (error) {
      console.warn('Error checking staging database cleanliness:', error.message);
      return false;
    }

    if (nonTestTasks && nonTestTasks.length > 0) {
      console.warn('⚠️  Found non-test data in staging database:');
      nonTestTasks.forEach((task) => console.warn(`  - ${task.title}`));
      return false;
    }

    console.log('✅ Staging database is clean (no production data pollution)');
    return true;
  } catch (err) {
    console.warn('Error verifying staging database cleanliness:', err);
    return false;
  }
}
