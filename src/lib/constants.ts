/**
 * Core constants for task management system
 * Single source of truth for all status definitions and query patterns
 */

import type { Status, Priority } from '@/types';

// Task Status Definitions
export const TASK_STATUSES = {
  INBOX: 'inbox',
  ACTIVE: 'active',
  COMPLETED: 'completed',
  ARCHIVED: 'archived',
} as const;

// Active task statuses - used everywhere for "current tasks" queries
export const ACTIVE_STATUSES: Status[] = [TASK_STATUSES.INBOX, TASK_STATUSES.ACTIVE];

// Priority Definitions
export const TASK_PRIORITIES = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent',
} as const;

// Query Limits
export const QUERY_LIMITS = {
  DEFAULT: 50,
  CONTEXT: 10,
  RECENT: 5,
} as const;

// API Call Limits (for performance monitoring)
export const API_LIMITS = {
  MAX_ITERATIONS_PER_REQUEST: 2,
  TEST_MAX_API_CALLS: 10,
} as const;

/**
 * Get current tasks query parameters
 * Single function used everywhere for consistency
 */
export function getCurrentTasksParams(limit: number = QUERY_LIMITS.DEFAULT) {
  return {
    status: ACTIVE_STATUSES,
    limit,
  };
}

/**
 * Check if a status represents an active/current task
 */
export function isCurrentTaskStatus(status: string): boolean {
  return ACTIVE_STATUSES.includes(status as Status);
}

/**
 * Get task ordering for "first task" consistency
 * Always returns created_at ASC ordering
 */
export function getTaskOrdering() {
  return { field: 'created_at', ascending: true };
}
