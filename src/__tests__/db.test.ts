import { jest } from '@jest/globals'
import { TaskService } from '@/lib/db'
import { Task } from '@/types'

// Mock Supabase
const mockSupabase = {
  from: jest.fn(() => mockSupabase),
  select: jest.fn(() => mockSupabase),
  insert: jest.fn(() => mockSupabase),
  update: jest.fn(() => mockSupabase),
  delete: jest.fn(() => mockSupabase),
  eq: jest.fn(() => mockSupabase),
  gte: jest.fn(() => mockSupabase),
  lte: jest.fn(() => mockSupabase),
  order: jest.fn(() => mockSupabase),
  limit: jest.fn(() => mockSupabase),
  single: jest.fn(),
  data: null,
  error: null
}

jest.mock('@/lib/supabase', () => ({
  supabase: mockSupabase
}))

describe('TaskService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockSupabase.data = null
    mockSupabase.error = null
  })

  describe('createTask', () => {
    test('should create a task successfully', async () => {
      const newTask = {
        title: 'Test task',
        description: 'Test description',
        priority: 'high' as const,
        status: 'inbox' as const,
        due_date: '2025-06-14',
        metadata: { category: 'work' }
      }

      const createdTask: Task = {
        id: '123',
        ...newTask,
        created_at: '2025-06-13T10:00:00Z',
        updated_at: '2025-06-13T10:00:00Z'
      }

      mockSupabase.single.mockResolvedValue({
        data: createdTask,
        error: null
      })

      const result = await TaskService.createTask(newTask)

      expect(result).toEqual(createdTask)
      expect(mockSupabase.from).toHaveBeenCalledWith('tasks')
      expect(mockSupabase.insert).toHaveBeenCalledWith([newTask])
      expect(mockSupabase.select).toHaveBeenCalledWith('*')
      expect(mockSupabase.single).toHaveBeenCalled()
    })

    test('should throw error when creation fails', async () => {
      mockSupabase.single.mockResolvedValue({
        data: null,
        error: { message: 'Database error' }
      })

      await expect(
        TaskService.createTask({
          title: 'Test',
          priority: 'medium',
          status: 'inbox',
          metadata: {}
        })
      ).rejects.toThrow('Failed to create task: Database error')
    })
  })

  describe('updateTask', () => {
    test('should update a task successfully', async () => {
      const updates = {
        title: 'Updated task',
        status: 'completed' as const,
        priority: 'high' as const
      }

      const updatedTask: Task = {
        id: '123',
        title: 'Updated task',
        status: 'completed',
        priority: 'high',
        created_at: '2025-06-13T09:00:00Z',
        updated_at: '2025-06-13T10:00:00Z',
        completed_at: '2025-06-13T10:00:00Z',
        metadata: {}
      }

      mockSupabase.single.mockResolvedValue({
        data: updatedTask,
        error: null
      })

      const result = await TaskService.updateTask('123', updates)

      expect(result).toEqual(updatedTask)
      expect(mockSupabase.from).toHaveBeenCalledWith('tasks')
      expect(mockSupabase.update).toHaveBeenCalledWith(updates)
      expect(mockSupabase.eq).toHaveBeenCalledWith('id', '123')
      expect(mockSupabase.select).toHaveBeenCalledWith('*')
      expect(mockSupabase.single).toHaveBeenCalled()
    })

    test('should throw error when update fails', async () => {
      mockSupabase.single.mockResolvedValue({
        data: null,
        error: { message: 'Task not found' }
      })

      await expect(
        TaskService.updateTask('nonexistent', { title: 'Updated' })
      ).rejects.toThrow('Failed to update task: Task not found')
    })
  })

  describe('deleteTask', () => {
    test('should delete a task successfully', async () => {
      mockSupabase.single.mockResolvedValue({
        data: { id: '123' },
        error: null
      })

      await TaskService.deleteTask('123')

      expect(mockSupabase.from).toHaveBeenCalledWith('tasks')
      expect(mockSupabase.delete).toHaveBeenCalled()
      expect(mockSupabase.eq).toHaveBeenCalledWith('id', '123')
      expect(mockSupabase.single).toHaveBeenCalled()
    })

    test('should throw error when deletion fails', async () => {
      mockSupabase.single.mockResolvedValue({
        data: null,
        error: { message: 'Task not found' }
      })

      await expect(TaskService.deleteTask('nonexistent'))
        .rejects.toThrow('Failed to delete task: Task not found')
    })
  })

  describe('getTask', () => {
    test('should retrieve a task by id', async () => {
      const task: Task = {
        id: '123',
        title: 'Test task',
        priority: 'medium',
        status: 'active',
        created_at: '2025-06-13T09:00:00Z',
        updated_at: '2025-06-13T09:00:00Z',
        metadata: {}
      }

      mockSupabase.single.mockResolvedValue({
        data: task,
        error: null
      })

      const result = await TaskService.getTask('123')

      expect(result).toEqual(task)
      expect(mockSupabase.from).toHaveBeenCalledWith('tasks')
      expect(mockSupabase.select).toHaveBeenCalledWith('*')
      expect(mockSupabase.eq).toHaveBeenCalledWith('id', '123')
      expect(mockSupabase.single).toHaveBeenCalled()
    })

    test('should return null when task not found', async () => {
      mockSupabase.single.mockResolvedValue({
        data: null,
        error: { message: 'Not found' }
      })

      const result = await TaskService.getTask('nonexistent')
      expect(result).toBeNull()
    })
  })

  describe('getTasks', () => {
    test('should retrieve tasks with default parameters', async () => {
      const tasks: Task[] = [
        {
          id: '1',
          title: 'Task 1',
          priority: 'high',
          status: 'active',
          created_at: '2025-06-13T09:00:00Z',
          updated_at: '2025-06-13T09:00:00Z',
          metadata: {}
        },
        {
          id: '2',
          title: 'Task 2',
          priority: 'medium',
          status: 'inbox',
          created_at: '2025-06-13T08:00:00Z',
          updated_at: '2025-06-13T08:00:00Z',
          metadata: {}
        }
      ]

      // Mock the chained method calls
      mockSupabase.single.mockResolvedValue({
        data: tasks,
        error: null
      })

      const result = await TaskService.getTasks()

      expect(result).toEqual({
        tasks,
        total: tasks.length
      })
      expect(mockSupabase.from).toHaveBeenCalledWith('tasks')
      expect(mockSupabase.select).toHaveBeenCalledWith('*')
      expect(mockSupabase.order).toHaveBeenCalledWith('created_at', { ascending: false })
    })

    test('should filter tasks by status', async () => {
      const activeTasks: Task[] = [
        {
          id: '1',
          title: 'Active task',
          priority: 'high',
          status: 'active',
          created_at: '2025-06-13T09:00:00Z',
          updated_at: '2025-06-13T09:00:00Z',
          metadata: {}
        }
      ]

      mockSupabase.single.mockResolvedValue({
        data: activeTasks,
        error: null
      })

      const result = await TaskService.getTasks({ status: 'active' })

      expect(result.tasks).toEqual(activeTasks)
      expect(mockSupabase.eq).toHaveBeenCalledWith('status', 'active')
    })

    test('should filter tasks by priority', async () => {
      const urgentTasks: Task[] = [
        {
          id: '1',
          title: 'Urgent task',
          priority: 'urgent',
          status: 'active',
          created_at: '2025-06-13T09:00:00Z',
          updated_at: '2025-06-13T09:00:00Z',
          metadata: {}
        }
      ]

      mockSupabase.single.mockResolvedValue({
        data: urgentTasks,
        error: null
      })

      const result = await TaskService.getTasks({ priority: 'urgent' })

      expect(result.tasks).toEqual(urgentTasks)
      expect(mockSupabase.eq).toHaveBeenCalledWith('priority', 'urgent')
    })

    test('should handle date range queries', async () => {
      const todayTasks: Task[] = []

      mockSupabase.single.mockResolvedValue({
        data: todayTasks,
        error: null
      })

      await TaskService.getTasks({ 
        due_after: '2025-06-13T00:00:00Z',
        due_before: '2025-06-13T23:59:59Z'
      })

      expect(mockSupabase.gte).toHaveBeenCalledWith('due_date', '2025-06-13T00:00:00Z')
      expect(mockSupabase.lte).toHaveBeenCalledWith('due_date', '2025-06-13T23:59:59Z')
    })

    test('should limit results', async () => {
      await TaskService.getTasks({ limit: 5 })
      expect(mockSupabase.limit).toHaveBeenCalledWith(5)
    })
  })

  describe('getRecentTasks', () => {
    test('should get recent tasks with default limit', async () => {
      const recentTasks: Task[] = [
        {
          id: '1',
          title: 'Recent task',
          priority: 'medium',
          status: 'active',
          created_at: '2025-06-13T09:00:00Z',
          updated_at: '2025-06-13T09:00:00Z',
          metadata: {}
        }
      ]

      mockSupabase.single.mockResolvedValue({
        data: recentTasks,
        error: null
      })

      const result = await TaskService.getRecentTasks()

      expect(result).toEqual(recentTasks)
      expect(mockSupabase.limit).toHaveBeenCalledWith(10)
      expect(mockSupabase.order).toHaveBeenCalledWith('updated_at', { ascending: false })
    })

    test('should get recent tasks with custom limit', async () => {
      mockSupabase.single.mockResolvedValue({
        data: [],
        error: null
      })

      await TaskService.getRecentTasks(5)

      expect(mockSupabase.limit).toHaveBeenCalledWith(5)
    })
  })
})