import { NextRequest } from 'next/server'
import { GET, POST } from '@/app/api/tasks/route'
import { TaskService } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { TasksResponse } from '@/types'

// Mock dependencies
jest.mock('@/lib/db')
jest.mock('@/lib/auth')

const mockTaskService = TaskService as jest.Mocked<typeof TaskService>
const mockRequireAuth = requireAuth as jest.MockedFunction<typeof requireAuth>

describe('/api/tasks', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockRequireAuth.mockResolvedValue(null) // Auth passes by default
  })

  describe('GET', () => {
    const mockTasksResponse: TasksResponse = {
      tasks: [
        {
          id: '1',
          title: 'Test Task',
          description: 'Test Description',
          status: 'inbox',
          priority: 'medium',
          created_at: '2024-01-15T10:00:00Z',
          updated_at: '2024-01-15T10:00:00Z',
          metadata: {}
        }
      ],
      total: 1,
      hasMore: false
    }

    it('should return tasks with default parameters', async () => {
      mockTaskService.getTasks.mockResolvedValue(mockTasksResponse)
      
      const request = new NextRequest('http://localhost:3000/api/tasks')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockTaskService.getTasks).toHaveBeenCalledWith({
        view: 'all',
        status: undefined,
        priority: undefined,
        search: undefined,
        limit: 50,
        offset: 0
      })
      expect(data).toEqual(mockTasksResponse)
    })

    it('should handle all query parameters correctly', async () => {
      mockTaskService.getTasks.mockResolvedValue(mockTasksResponse)
      
      const request = new NextRequest('http://localhost:3000/api/tasks?view=today&status=active&priority=high&search=test&limit=25&offset=10')
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(mockTaskService.getTasks).toHaveBeenCalledWith({
        view: 'today',
        status: 'active',
        priority: 'high',
        search: 'test',
        limit: 25,
        offset: 10
      })
    })

    it('should return 400 when limit exceeds 200', async () => {
      const request = new NextRequest('http://localhost:3000/api/tasks?limit=201')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Limit cannot exceed 200')
      expect(mockTaskService.getTasks).not.toHaveBeenCalled()
    })

    it('should return 400 for negative offset', async () => {
      const request = new NextRequest('http://localhost:3000/api/tasks?offset=-1')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Invalid offset or limit')
      expect(mockTaskService.getTasks).not.toHaveBeenCalled()
    })

    it('should return 400 for zero limit', async () => {
      const request = new NextRequest('http://localhost:3000/api/tasks?limit=0')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Invalid offset or limit')
      expect(mockTaskService.getTasks).not.toHaveBeenCalled()
    })

    it('should handle non-numeric limit and offset gracefully', async () => {
      mockTaskService.getTasks.mockResolvedValue(mockTasksResponse)
      
      const request = new NextRequest('http://localhost:3000/api/tasks?limit=abc&offset=xyz')
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(mockTaskService.getTasks).toHaveBeenCalledWith({
        view: 'all',
        status: undefined,
        priority: undefined,
        search: undefined,
        limit: 50, // default when NaN
        offset: 0  // default when NaN
      })
    })

    it('should return 401 when authentication fails', async () => {
      const authError = new Response('Unauthorized', { status: 401 })
      mockRequireAuth.mockResolvedValue(authError)
      
      const request = new NextRequest('http://localhost:3000/api/tasks')
      const response = await GET(request)

      expect(response.status).toBe(401)
      expect(mockTaskService.getTasks).not.toHaveBeenCalled()
    })

    it('should return 500 when TaskService throws error', async () => {
      mockTaskService.getTasks.mockRejectedValue(new Error('Database error'))
      
      const request = new NextRequest('http://localhost:3000/api/tasks')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('internal_error')
      expect(data.message).toBe('Failed to fetch tasks')
    })

    it('should handle empty search parameter', async () => {
      mockTaskService.getTasks.mockResolvedValue(mockTasksResponse)
      
      const request = new NextRequest('http://localhost:3000/api/tasks?search=')
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(mockTaskService.getTasks).toHaveBeenCalledWith({
        view: 'all',
        status: undefined,
        priority: undefined,
        search: undefined, // Empty string becomes undefined
        limit: 50,
        offset: 0
      })
    })
  })

  describe('POST', () => {
    const mockCreatedTask = {
      id: '123',
      title: 'New Task',
      description: 'Task description',
      status: 'inbox',
      priority: 'medium',
      created_at: '2024-01-15T10:00:00Z',
      updated_at: '2024-01-15T10:00:00Z',
      metadata: {}
    }

    it('should create task with valid data', async () => {
      mockTaskService.createTask.mockResolvedValue(mockCreatedTask)
      
      const taskData = {
        title: 'New Task',
        description: 'Task description',
        priority: 'high',
        due_date: '2024-01-20'
      }
      
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(201)
      expect(mockTaskService.createTask).toHaveBeenCalledWith({
        title: 'New Task',
        description: 'Task description',
        due_date: '2024-01-20',
        priority: 'high',
        status: 'inbox',
        metadata: {}
      })
      expect(data).toEqual(mockCreatedTask)
    })

    it('should create task with minimal data (title only)', async () => {
      mockTaskService.createTask.mockResolvedValue(mockCreatedTask)
      
      const taskData = { title: 'Minimal Task' }
      
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)

      expect(response.status).toBe(201)
      expect(mockTaskService.createTask).toHaveBeenCalledWith({
        title: 'Minimal Task',
        description: undefined,
        due_date: undefined,
        priority: 'medium',
        status: 'inbox',
        metadata: {}
      })
    })

    it('should return 400 when title is missing', async () => {
      const taskData = { description: 'No title task' }
      
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Task title is required')
      expect(mockTaskService.createTask).not.toHaveBeenCalled()
    })

    it('should return 400 when title is empty string', async () => {
      const taskData = { title: '   ' } // Whitespace only
      
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Task title is required')
      expect(mockTaskService.createTask).not.toHaveBeenCalled()
    })

    it('should return 400 when title is not a string', async () => {
      const taskData = { title: 123 }
      
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Task title is required')
      expect(mockTaskService.createTask).not.toHaveBeenCalled()
    })

    it('should return 400 when title exceeds 500 characters', async () => {
      const longTitle = 'a'.repeat(501)
      const taskData = { title: longTitle }
      
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Task title too long (max 500 characters)')
      expect(mockTaskService.createTask).not.toHaveBeenCalled()
    })

    it('should trim title and description whitespace', async () => {
      mockTaskService.createTask.mockResolvedValue(mockCreatedTask)
      
      const taskData = {
        title: '  Trimmed Task  ',
        description: '  Trimmed description  '
      }
      
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)

      expect(response.status).toBe(201)
      expect(mockTaskService.createTask).toHaveBeenCalledWith({
        title: 'Trimmed Task',
        description: 'Trimmed description',
        due_date: undefined,
        priority: 'medium',
        status: 'inbox',
        metadata: {}
      })
    })

    it('should handle empty description by setting to undefined', async () => {
      mockTaskService.createTask.mockResolvedValue(mockCreatedTask)
      
      const taskData = {
        title: 'Task with empty description',
        description: '   ' // Whitespace only
      }
      
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)

      expect(response.status).toBe(201)
      expect(mockTaskService.createTask).toHaveBeenCalledWith({
        title: 'Task with empty description',
        description: undefined,
        due_date: undefined,
        priority: 'medium',
        status: 'inbox',
        metadata: {}
      })
    })

    it('should return 401 when authentication fails', async () => {
      const authError = new Response('Unauthorized', { status: 401 })
      mockRequireAuth.mockResolvedValue(authError)
      
      const taskData = { title: 'New Task' }
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)

      expect(response.status).toBe(401)
      expect(mockTaskService.createTask).not.toHaveBeenCalled()
    })

    it('should return 500 when TaskService throws error', async () => {
      mockTaskService.createTask.mockRejectedValue(new Error('Database error'))
      
      const taskData = { title: 'New Task' }
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('internal_error')
      expect(data.message).toBe('Failed to create task')
    })

    it('should handle invalid JSON gracefully', async () => {
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: 'invalid json'
      })
      
      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('internal_error')
      expect(mockTaskService.createTask).not.toHaveBeenCalled()
    })

    it('should preserve custom metadata', async () => {
      mockTaskService.createTask.mockResolvedValue(mockCreatedTask)
      
      const taskData = {
        title: 'Task with metadata',
        metadata: { source: 'api', custom_field: 'value' }
      }
      
      const request = new NextRequest('http://localhost:3000/api/tasks', {
        method: 'POST',
        body: JSON.stringify(taskData)
      })
      
      const response = await POST(request)

      expect(response.status).toBe(201)
      expect(mockTaskService.createTask).toHaveBeenCalledWith({
        title: 'Task with metadata',
        description: undefined,
        due_date: undefined,
        priority: 'medium',
        status: 'inbox',
        metadata: { source: 'api', custom_field: 'value' }
      })
    })
  })
})