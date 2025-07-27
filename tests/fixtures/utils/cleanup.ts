/**
 * Test cleanup utilities
 * Manages test data lifecycle and cleanup
 */

import { supabase } from '@/lib/supabase';
import { TEST_PREFIX, SESSION_PREFIX } from './test-data';

/**
 * Delete all test tasks from the database
 */
export async function cleanupTestTasks(): Promise<void> {
  try {
    const { error } = await supabase.from('tasks').delete().like('title', `${TEST_PREFIX}%`);

    if (error) {
      console.warn('Failed to cleanup test tasks:', error.message);
    } else {
      console.log('Test tasks cleaned up successfully');
    }
  } catch (err) {
    console.warn('Error during test task cleanup:', err);
  }
}

/**
 * Delete test conversations
 */
export async function cleanupTestConversations(): Promise<void> {
  try {
    // Get conversations that contain test messages
    const { data: conversations, error: fetchError } = await supabase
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
              msg?.content?.includes?.(TEST_PREFIX) || msg?.response?.includes?.(TEST_PREFIX)
          );
        })
        .map((conv) => conv.id) || [];

    if (testConversationIds.length > 0) {
      const { error } = await supabase.from('conversations').delete().in('id', testConversationIds);

      if (error) {
        console.warn('Failed to cleanup test conversations:', error.message);
      } else {
        console.log(`Cleaned up ${testConversationIds.length} test conversations`);
      }
    }
  } catch (err) {
    console.warn('Error during test conversation cleanup:', err);
  }
}

/**
 * Cleanup orphaned test data (older than 24 hours)
 */
export async function cleanupOrphanedTestData(): Promise<void> {
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  try {
    // Cleanup old test tasks
    const { error: taskError } = await supabase
      .from('tasks')
      .delete()
      .like('title', `${TEST_PREFIX}%`)
      .lt('created_at', twentyFourHoursAgo);

    if (taskError) {
      console.warn('Failed to cleanup orphaned test tasks:', taskError.message);
    }

    // Note: Conversations don't have a reliable way to filter by age for test data
    // since the content is in JSONB. Manual cleanup via cleanupTestConversations is preferred.
  } catch (err) {
    console.warn('Error during orphaned test data cleanup:', err);
  }
}

/**
 * Complete test cleanup - run in afterAll hooks
 */
export async function completeTestCleanup(): Promise<void> {
  await Promise.all([cleanupTestTasks(), cleanupTestConversations()]);
}

/**
 * Setup test environment - run in beforeAll hooks
 */
export async function setupTestEnvironment(): Promise<void> {
  // Clean up any existing test data
  await completeTestCleanup();

  // Reset API call counter
  if ((global as any).testApiCallCount !== undefined) {
    (global as any).testApiCallCount = 0;
  }

  console.log('Test environment set up and cleaned');
}
