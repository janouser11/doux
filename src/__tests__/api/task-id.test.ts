import { NextRequest } from 'next/server'
import { GET, PUT, DELETE } from '@/app/api/task/[id]/route'
import { TaskService } from '@/lib/db'
import { requireAuth } from '@/lib/auth'

// Mock dependencies
jest.mock('@/lib/db')
jest.mock('@/lib/auth')

const mockTaskService = TaskService as jest.Mocked<typeof TaskService>
const mockRequireAuth = requireAuth as jest.MockedFunction<typeof requireAuth>

describe('/api/task/[id]', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockRequireAuth.mockResolvedValue(null) // Auth passes by default
  })

  const mockTask = {
    id: '123',
    title: 'Test Task',
    description: 'Test Description',
    status: 'active',
    priority: 'high',
    created_at: '2024-01-15T10:00:00Z',
    updated_at: '2024-01-15T10:00:00Z',
    metadata: {}
  }

  const mockParams = Promise.resolve({ id: '123' })

  describe('GET', () => {
    it('should return task when found', async () => {
      mockTaskService.getTaskById.mockResolvedValue(mockTask)
      
      const request = new NextRequest('http://localhost:3000/api/task/123')
      const response = await GET(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockTaskService.getTaskById).toHaveBeenCalledWith('123')
      expect(data).toEqual(mockTask)
    })

    it('should return 404 when task not found', async () => {
      mockTaskService.getTaskById.mockResolvedValue(null)
      
      const request = new NextRequest('http://localhost:3000/api/task/123')
      const response = await GET(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('not_found')
      expect(data.message).toBe('Task not found')
    })

    it('should return 401 when authentication fails', async () => {
      const authError = new Response('Unauthorized', { status: 401 })
      mockRequireAuth.mockResolvedValue(authError)
      
      const request = new NextRequest('http://localhost:3000/api/task/123')
      const response = await GET(request, { params: mockParams })

      expect(response.status).toBe(401)
      expect(mockTaskService.getTaskById).not.toHaveBeenCalled()
    })

    it('should return 500 when TaskService throws error', async () => {
      mockTaskService.getTaskById.mockRejectedValue(new Error('Database error'))
      
      const request = new NextRequest('http://localhost:3000/api/task/123')
      const response = await GET(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('internal_error')
      expect(data.message).toBe('Failed to fetch task')
    })
  })

  describe('PUT', () => {
    const updatedTask = { ...mockTask, title: 'Updated Task' }

    it('should update task with valid data', async () => {
      mockTaskService.updateTask.mockResolvedValue(updatedTask)
      
      const updates = {
        title: 'Updated Task',
        description: 'Updated Description',
        status: 'completed'
      }
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', {
        title: 'Updated Task',
        description: 'Updated Description',
        status: 'completed'
      })
      expect(data).toEqual(updatedTask)
    })

    it('should trim title whitespace', async () => {
      mockTaskService.updateTask.mockResolvedValue(updatedTask)
      
      const updates = { title: '  Updated Task  ' }
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })

      expect(response.status).toBe(200)
      expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', {
        title: 'Updated Task'
      })
    })

    it('should trim description and convert empty to null', async () => {
      mockTaskService.updateTask.mockResolvedValue(updatedTask)
      
      const updates = { description: '   ' } // Whitespace only
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })

      expect(response.status).toBe(200)
      expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', {
        description: null
      })
    })

    it('should return 400 for empty title', async () => {
      const updates = { title: '   ' } // Whitespace only
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Task title must be a non-empty string')
      expect(mockTaskService.updateTask).not.toHaveBeenCalled()
    })

    it('should return 400 for non-string title', async () => {
      const updates = { title: 123 }
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Task title must be a non-empty string')
      expect(mockTaskService.updateTask).not.toHaveBeenCalled()
    })

    it('should return 400 for title exceeding 500 characters', async () => {
      const longTitle = 'a'.repeat(501)
      const updates = { title: longTitle }
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Task title too long (max 500 characters)')
      expect(mockTaskService.updateTask).not.toHaveBeenCalled()
    })

    it('should allow partial updates without title', async () => {
      mockTaskService.updateTask.mockResolvedValue(updatedTask)
      
      const updates = { status: 'completed', priority: 'low' }
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })

      expect(response.status).toBe(200)
      expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', {
        status: 'completed',
        priority: 'low'
      })
    })

    it('should return 404 when task not found', async () => {
      mockTaskService.updateTask.mockRejectedValue(new Error('Task not found'))
      
      const updates = { title: 'Updated Task' }
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('not_found')
      expect(data.message).toBe('Task not found')
    })

    it('should return 401 when authentication fails', async () => {
      const authError = new Response('Unauthorized', { status: 401 })
      mockRequireAuth.mockResolvedValue(authError)
      
      const updates = { title: 'Updated Task' }
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })

      expect(response.status).toBe(401)
      expect(mockTaskService.updateTask).not.toHaveBeenCalled()
    })

    it('should return 500 for database errors', async () => {
      mockTaskService.updateTask.mockRejectedValue(new Error('Database connection failed'))
      
      const updates = { title: 'Updated Task' }
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('internal_error')
      expect(data.message).toBe('Failed to update task')
    })

    it('should handle null description properly', async () => {
      mockTaskService.updateTask.mockResolvedValue(updatedTask)
      
      const updates = { description: null }
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
      
      const response = await PUT(request, { params: mockParams })

      expect(response.status).toBe(200)
      expect(mockTaskService.updateTask).toHaveBeenCalledWith('123', {
        description: null
      })
    })
  })

  describe('DELETE', () => {
    it('should delete task successfully', async () => {
      mockTaskService.deleteTask.mockResolvedValue(undefined)
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'DELETE'
      })
      
      const response = await DELETE(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockTaskService.deleteTask).toHaveBeenCalledWith('123')
      expect(data.message).toBe('Task deleted successfully')
    })

    it('should return 404 when task not found', async () => {
      mockTaskService.deleteTask.mockRejectedValue(new Error('Task not found'))
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'DELETE'
      })
      
      const response = await DELETE(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(404)
      expect(data.error).toBe('not_found')
      expect(data.message).toBe('Task not found')
    })

    it('should return 401 when authentication fails', async () => {
      const authError = new Response('Unauthorized', { status: 401 })
      mockRequireAuth.mockResolvedValue(authError)
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'DELETE'
      })
      
      const response = await DELETE(request, { params: mockParams })

      expect(response.status).toBe(401)
      expect(mockTaskService.deleteTask).not.toHaveBeenCalled()
    })

    it('should return 500 for database errors', async () => {
      mockTaskService.deleteTask.mockRejectedValue(new Error('Database connection failed'))
      
      const request = new NextRequest('http://localhost:3000/api/task/123', {
        method: 'DELETE'
      })
      
      const response = await DELETE(request, { params: mockParams })
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('internal_error')
      expect(data.message).toBe('Failed to delete task')
    })
  })
})