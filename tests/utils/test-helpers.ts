/**
 * Test utilities for integration and E2E testing
 *
 * Provides helpers for:
 * - API call counting and monitoring
 * - Database state reset
 * - Mock conversation simulation
 * - Performance measurement
 */

import { Task } from '@/types';
import { ACTIVE_STATUSES, API_LIMITS } from '@/lib/constants';

/**
 * API Call Counter for Performance Monitoring
 */
export class ApiCallCounter {
  private static instance: ApiCallCounter;
  private callCount = 0;
  private operationCalls: { operation: string; calls: number }[] = [];

  static getInstance(): ApiCallCounter {
    if (!ApiCallCounter.instance) {
      ApiCallCounter.instance = new ApiCallCounter();
    }
    return ApiCallCounter.instance;
  }

  reset(): void {
    this.callCount = 0;
    this.operationCalls = [];
  }

  increment(operation?: string): void {
    this.callCount++;

    if (operation) {
      const existing = this.operationCalls.find((oc) => oc.operation === operation);
      if (existing) {
        existing.calls++;
      } else {
        this.operationCalls.push({ operation, calls: 1 });
      }
    }

    // Safety check for test environment
    if (this.callCount > API_LIMITS.TEST_MAX_API_CALLS) {
      throw new Error(
        `Test exceeded API call limit: ${this.callCount}/${API_LIMITS.TEST_MAX_API_CALLS}`
      );
    }
  }

  getCount(): number {
    return this.callCount;
  }

  getOperationCalls(): { operation: string; calls: number }[] {
    return [...this.operationCalls];
  }

  assertEfficiency(maxCalls: number = API_LIMITS.MAX_ITERATIONS_PER_REQUEST): void {
    if (this.callCount > maxCalls) {
      throw new Error(`Operation used ${this.callCount} API calls, expected ≤${maxCalls}`);
    }
  }
}

/**
 * Mock Database State Manager
 */
export class MockDatabaseState {
  private tasks: Task[] = [];
  private nextId = 1;

  reset(): void {
    this.tasks = [];
    this.nextId = 1;
  }

  createTask(task: Omit<Task, 'id' | 'created_at' | 'updated_at'>): Task {
    const newTask: Task = {
      ...task,
      id: this.nextId.toString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    this.tasks.push(newTask);
    this.nextId++;
    return newTask;
  }

  getTasks(statusFilter?: string[]): Task[] {
    let filtered = this.tasks;

    if (statusFilter) {
      filtered = this.tasks.filter((task) => statusFilter.includes(task.status));
    }

    // Always return in created_at order (consistent with database)
    return filtered.sort(
      (a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
    );
  }

  getCurrentTasks(): Task[] {
    return this.getTasks([...ACTIVE_STATUSES]);
  }

  updateTask(id: string, updates: Partial<Task>): Task | null {
    const taskIndex = this.tasks.findIndex((t) => t.id === id);
    if (taskIndex === -1) return null;

    this.tasks[taskIndex] = {
      ...this.tasks[taskIndex],
      ...updates,
      updated_at: new Date().toISOString(),
    };

    return this.tasks[taskIndex];
  }

  deleteTask(id: string): boolean {
    const taskIndex = this.tasks.findIndex((t) => t.id === id);
    if (taskIndex === -1) return false;

    this.tasks.splice(taskIndex, 1);
    return true;
  }

  getTaskCount(): number {
    return this.tasks.length;
  }

  getCurrentTaskCount(): number {
    return this.getCurrentTasks().length;
  }
}

/**
 * Conversation Simulator for Testing
 */
export class ConversationSimulator {
  private apiCounter: ApiCallCounter;
  private dbState: MockDatabaseState;

  constructor() {
    this.apiCounter = ApiCallCounter.getInstance();
    this.dbState = new MockDatabaseState();
  }

  reset(): void {
    this.apiCounter.reset();
    this.dbState.reset();
  }

  async simulateUserJourney(steps: string[]): Promise<{
    responses: string[];
    totalApiCalls: number;
    dbFinalState: Task[];
  }> {
    const responses: string[] = [];

    for (const step of steps) {
      const startingCalls = this.apiCounter.getCount();

      // Simulate processing the message
      // In real tests, this would call processMessage()
      const mockResponse = this.generateMockResponse(step);
      responses.push(mockResponse);

      // Simulate API call for each step
      this.apiCounter.increment(this.getOperationType(step));

      // Ensure each step is efficient
      const callsUsed = this.apiCounter.getCount() - startingCalls;
      if (callsUsed > API_LIMITS.MAX_ITERATIONS_PER_REQUEST) {
        throw new Error(
          `Step "${step}" used ${callsUsed} API calls, expected ≤${API_LIMITS.MAX_ITERATIONS_PER_REQUEST}`
        );
      }
    }

    return {
      responses,
      totalApiCalls: this.apiCounter.getCount(),
      dbFinalState: this.dbState.getCurrentTasks(),
    };
  }

  private generateMockResponse(input: string): string {
    const lower = input.toLowerCase();

    if (lower.includes('what tasks') || lower.includes('show')) {
      const currentTasks = this.dbState.getCurrentTasks();
      if (currentTasks.length === 0) {
        return "You're all caught up! No tasks on your plate right now.";
      } else {
        return `You have ${currentTasks.length} tasks: ${currentTasks.map((t) => t.title).join(', ')}`;
      }
    }

    if (lower.includes('create') || lower.includes('add')) {
      const title = input.replace(/^(create|add)\s+/i, '').trim();
      this.dbState.createTask({
        title,
        description: '',
        status: 'inbox',
        priority: 'medium',
        due_date: undefined,
        metadata: {},
      });
      return `I've added "${title}" to your task list.`;
    }

    if (lower.includes('complete') || lower.includes('done')) {
      const currentTasks = this.dbState.getCurrentTasks();
      if (currentTasks.length > 0) {
        this.dbState.updateTask(currentTasks[0].id!, { status: 'completed' });
        return `Great! I've marked "${currentTasks[0].title}" as completed.`;
      } else {
        return 'No tasks to complete right now.';
      }
    }

    return 'I understand. How else can I help with your tasks?';
  }

  private getOperationType(input: string): string {
    const lower = input.toLowerCase();
    if (lower.includes('create') || lower.includes('add')) return 'create';
    if (lower.includes('complete') || lower.includes('done')) return 'update';
    if (lower.includes('delete') || lower.includes('remove')) return 'delete';
    return 'query';
  }
}

/**
 * Performance Measurement Utilities
 */
export class PerformanceTracker {
  private measurements: { [key: string]: number[] } = {};

  reset(): void {
    this.measurements = {};
  }

  async measure<T>(operationName: string, operation: () => Promise<T>): Promise<T> {
    const startTime = Date.now();
    const result = await operation();
    const duration = Date.now() - startTime;

    if (!this.measurements[operationName]) {
      this.measurements[operationName] = [];
    }
    this.measurements[operationName].push(duration);

    return result;
  }

  getAverageTime(operationName: string): number {
    const times = this.measurements[operationName] || [];
    if (times.length === 0) return 0;
    return times.reduce((a, b) => a + b, 0) / times.length;
  }

  getMaxTime(operationName: string): number {
    const times = this.measurements[operationName] || [];
    return times.length > 0 ? Math.max(...times) : 0;
  }

  getAllMeasurements(): { [key: string]: { avg: number; max: number; count: number } } {
    const result: { [key: string]: { avg: number; max: number; count: number } } = {};

    for (const [operation, times] of Object.entries(this.measurements)) {
      result[operation] = {
        avg: this.getAverageTime(operation),
        max: this.getMaxTime(operation),
        count: times.length,
      };
    }

    return result;
  }

  assertPerformance(operationName: string, maxAvgTime: number, maxTime?: number): void {
    const avgTime = this.getAverageTime(operationName);
    const operationMaxTime = this.getMaxTime(operationName);

    if (avgTime > maxAvgTime) {
      throw new Error(`${operationName} average time ${avgTime}ms exceeds limit ${maxAvgTime}ms`);
    }

    if (maxTime && operationMaxTime > maxTime) {
      throw new Error(`${operationName} max time ${operationMaxTime}ms exceeds limit ${maxTime}ms`);
    }
  }
}

/**
 * Test Data Factories
 */
export const TestDataFactory = {
  createTask(overrides: Partial<Task> = {}): Task {
    return {
      id: Math.random().toString(36).substr(2, 9),
      title: 'Test Task',
      description: 'A test task for integration testing',
      status: 'inbox',
      priority: 'medium',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      due_date: undefined,
      metadata: {},
      ...overrides,
    };
  },

  createTaskSeries(count: number, baseTime: string = '2024-01-01T10:00:00Z'): Task[] {
    const tasks: Task[] = [];
    const startTime = new Date(baseTime);

    for (let i = 0; i < count; i++) {
      const createdAt = new Date(startTime.getTime() + i * 60000); // 1 minute apart
      tasks.push(
        this.createTask({
          id: (i + 1).toString(),
          title: `Task ${i + 1}`,
          created_at: createdAt.toISOString(),
          updated_at: createdAt.toISOString(),
        })
      );
    }

    return tasks;
  },

  createConversationHistory(
    messages: Array<{ role: 'user' | 'assistant'; content: string }>
  ): Array<{ role: 'user' | 'assistant'; content: string }> {
    return messages.map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));
  },
};
