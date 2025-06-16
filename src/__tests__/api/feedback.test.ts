import { POST, GET } from '@/app/api/feedback/route'
import { supabaseAdmin } from '@/lib/supabase'

// Mock NextRequest
const createMockRequest = (url: string, options: any = {}) => {
  const request = {
    url,
    method: options.method || 'GET',
    headers: new Headers(options.headers || {}),
    json: async () => options.body ? JSON.parse(options.body) : {},
  } as any
  
  return request
}

// Mock Supabase
jest.mock('@/lib/supabase', () => ({
  supabaseAdmin: {
    from: jest.fn(() => ({
      insert: jest.fn(() => ({
        select: jest.fn(() => ({
          single: jest.fn()
        }))
      })),
      select: jest.fn(() => ({
        order: jest.fn(() => ({
          limit: jest.fn(),
          eq: jest.fn(() => ({
            order: jest.fn(() => ({
              limit: jest.fn()
            }))
          }))
        }))
      }))
    }))
  }
}))

describe('/api/feedback', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('POST', () => {
    it('should create feedback successfully', async () => {
      const mockFeedback = {
        id: 'test-id',
        type: 'general',
        message: 'Test feedback',
        metadata: {},
        created_at: new Date().toISOString()
      }

      const mockFrom = supabaseAdmin.from as jest.Mock
      const mockInsert = jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({
            data: mockFeedback,
            error: null
          })
        })
      })

      mockFrom.mockReturnValue({
        insert: mockInsert
      })

      const request = createMockRequest('http://localhost:3000/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          type: 'general',
          message: 'Test feedback',
          metadata: { test: true }
        })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.feedback).toEqual(mockFeedback)
      expect(mockFrom).toHaveBeenCalledWith('feedback')
      expect(mockInsert).toHaveBeenCalledWith({
        type: 'general',
        message: 'Test feedback',
        metadata: { test: true }
      })
    })

    it('should validate required message field', async () => {
      const request = createMockRequest('http://localhost:3000/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          type: 'general',
          message: ''
        })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Message is required')
    })

    it('should validate feedback type', async () => {
      const request = createMockRequest('http://localhost:3000/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          type: 'invalid',
          message: 'Test feedback'
        })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('Invalid feedback type')
    })

    it('should handle database errors', async () => {
      const mockFrom = supabaseAdmin.from as jest.Mock
      const mockInsert = jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: jest.fn().mockResolvedValue({
            data: null,
            error: { message: 'Database error' }
          })
        })
      })

      mockFrom.mockReturnValue({
        insert: mockInsert
      })

      const request = createMockRequest('http://localhost:3000/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          type: 'general',
          message: 'Test feedback'
        })
      })

      const response = await POST(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Failed to submit feedback')
    })
  })

  describe('GET', () => {
    it('should fetch all feedback', async () => {
      const mockFeedbackList = [
        {
          id: 'test-1',
          type: 'general',
          message: 'Feedback 1',
          created_at: new Date().toISOString()
        },
        {
          id: 'test-2',
          type: 'bug',
          message: 'Feedback 2',
          created_at: new Date().toISOString()
        }
      ]

      const mockFrom = supabaseAdmin.from as jest.Mock
      const mockLimit = jest.fn().mockResolvedValue({
        data: mockFeedbackList,
        error: null
      })
      const mockOrder = jest.fn().mockReturnValue({
        limit: mockLimit
      })
      const mockSelect = jest.fn().mockReturnValue({
        order: mockOrder
      })

      mockFrom.mockReturnValue({
        select: mockSelect
      })

      const request = createMockRequest('http://localhost:3000/api/feedback')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.feedback).toEqual(mockFeedbackList)
      expect(mockFrom).toHaveBeenCalledWith('feedback')
      expect(mockSelect).toHaveBeenCalledWith('*')
      expect(mockOrder).toHaveBeenCalledWith('created_at', { ascending: false })
      expect(mockLimit).toHaveBeenCalledWith(50)
    })

    it('should filter by type', async () => {
      const mockFeedbackList = [
        {
          id: 'test-1',
          type: 'bug',
          message: 'Bug report',
          created_at: new Date().toISOString()
        }
      ]

      const mockFrom = supabaseAdmin.from as jest.Mock
      const mockLimit = jest.fn().mockResolvedValue({
        data: mockFeedbackList,
        error: null
      })
      const mockOrder = jest.fn().mockReturnValue({
        limit: mockLimit
      })
      const mockEq = jest.fn().mockReturnValue({
        order: mockOrder
      })
      const mockSelect = jest.fn().mockReturnValue({
        order: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            eq: mockEq
          })
        }),
        eq: mockEq
      })

      mockFrom.mockReturnValue({
        select: mockSelect
      })

      const request = createMockRequest('http://localhost:3000/api/feedback?type=bug')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(data.success).toBe(true)
      expect(data.feedback).toEqual(mockFeedbackList)
    })

    it('should handle database errors on GET', async () => {
      const mockFrom = supabaseAdmin.from as jest.Mock
      const mockLimit = jest.fn().mockResolvedValue({
        data: null,
        error: { message: 'Database error' }
      })
      const mockOrder = jest.fn().mockReturnValue({
        limit: mockLimit
      })
      const mockSelect = jest.fn().mockReturnValue({
        order: mockOrder
      })

      mockFrom.mockReturnValue({
        select: mockSelect
      })

      const request = createMockRequest('http://localhost:3000/api/feedback')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('Failed to fetch feedback')
    })
  })
})