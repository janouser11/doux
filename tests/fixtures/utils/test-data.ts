import { Task } from '@/types';

/**
 * Test data isolation utilities
 * All test data uses prefixes to avoid conflicts with real data
 */

export const TEST_PREFIX = '__test__';
export const SESSION_PREFIX = 'test_session_';

/**
 * Generate a test task title with timestamp prefix
 */
export function createTestTaskTitle(title: string): string {
  const timestamp = Date.now();
  return `${TEST_PREFIX}${timestamp}_${title}`;
}

/**
 * Generate a test session ID
 */
export function createTestSessionId(): string {
  const hash = Math.random().toString(36).substring(2, 15);
  return `${SESSION_PREFIX}${hash}`;
}

/**
 * Check if a task is a test task
 */
export function isTestTask(task: Task): boolean {
  return task.title.startsWith(TEST_PREFIX);
}

/**
 * Create test task data
 */
export function createTestTask(
  overrides: Partial<Task> = {}
): Omit<Task, 'id' | 'created_at' | 'updated_at'> {
  return {
    title: createTestTaskTitle('sample task'),
    description: 'This is a test task',
    priority: 'medium',
    status: 'inbox',
    due_date: undefined,
    completed_at: undefined,
    metadata: {},
    ...overrides,
  };
}

/**
 * Create multiple test tasks
 */
export function createTestTasks(
  count: number,
  overrides: Partial<Task> = {}
): Array<Omit<Task, 'id' | 'created_at' | 'updated_at'>> {
  return Array.from({ length: count }, (_, i) =>
    createTestTask({
      title: createTestTaskTitle(`task ${i + 1}`),
      ...overrides,
    })
  );
}

/**
 * Test fixtures with common task scenarios
 */
export const testFixtures = {
  urgentTask: (): Omit<Task, 'id' | 'created_at' | 'updated_at'> =>
    createTestTask({
      title: createTestTaskTitle('urgent deadline'),
      priority: 'urgent',
      status: 'active',
      due_date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // tomorrow
    }),

  overdueTask: (): Omit<Task, 'id' | 'created_at' | 'updated_at'> =>
    createTestTask({
      title: createTestTaskTitle('overdue item'),
      priority: 'high',
      status: 'active',
      due_date: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // yesterday
    }),

  completedTask: (): Omit<Task, 'id' | 'created_at' | 'updated_at'> =>
    createTestTask({
      title: createTestTaskTitle('finished work'),
      priority: 'medium',
      status: 'completed',
      completed_at: new Date().toISOString(),
    }),

  inboxTask: (): Omit<Task, 'id' | 'created_at' | 'updated_at'> =>
    createTestTask({
      title: createTestTaskTitle('new idea'),
      priority: 'low',
      status: 'inbox',
    }),
};
