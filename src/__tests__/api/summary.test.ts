import { NextRequest } from 'next/server'
import { GET } from '@/app/api/summary/route'
import { TaskService } from '@/lib/db'
import { requireAuth } from '@/lib/auth'
import { format } from 'date-fns'

// Mock dependencies
jest.mock('@/lib/db')
jest.mock('@/lib/auth')

const mockTaskService = TaskService as jest.Mocked<typeof TaskService>
const mockRequireAuth = requireAuth as jest.MockedFunction<typeof requireAuth>

describe('/api/summary', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockRequireAuth.mockResolvedValue(null) // Auth passes by default
  })

  describe('GET', () => {
    const mockSummaryData = {
      date: '2024-01-15',
      type: 'daily',
      stats: {
        total: 10,
        completed: 5,
        pending: 3,
        overdue: 2
      },
      productivity_score: 0.75
    }

    it('should return daily summary with default date when no date provided', async () => {
      mockTaskService.getSummary.mockResolvedValue(mockSummaryData)
      
      const request = new NextRequest('http://localhost:3000/api/summary')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockTaskService.getSummary).toHaveBeenCalledWith(
        format(new Date(), 'yyyy-MM-dd'),
        'daily'
      )
      expect(data).toEqual(mockSummaryData)
    })

    it('should return summary with provided date and type', async () => {
      mockTaskService.getSummary.mockResolvedValue(mockSummaryData)
      
      const request = new NextRequest('http://localhost:3000/api/summary?date=2024-01-15&type=weekly')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(200)
      expect(mockTaskService.getSummary).toHaveBeenCalledWith('2024-01-15', 'weekly')
      expect(data).toEqual(mockSummaryData)
    })

    it('should return 400 for invalid date format', async () => {
      const request = new NextRequest('http://localhost:3000/api/summary?date=invalid-date')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Invalid date format. Use YYYY-MM-DD')
      expect(mockTaskService.getSummary).not.toHaveBeenCalled()
    })

    it('should return 400 for invalid type parameter', async () => {
      const request = new NextRequest('http://localhost:3000/api/summary?type=monthly')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(400)
      expect(data.error).toBe('bad_request')
      expect(data.message).toBe('Type must be "daily" or "weekly"')
      expect(mockTaskService.getSummary).not.toHaveBeenCalled()
    })

    it('should handle valid edge case dates', async () => {
      mockTaskService.getSummary.mockResolvedValue(mockSummaryData)
      
      const request = new NextRequest('http://localhost:3000/api/summary?date=2024-02-29') // Leap year
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(mockTaskService.getSummary).toHaveBeenCalledWith('2024-02-29', 'daily')
    })

    it('should return 401 when authentication fails', async () => {
      const authError = new Response('Unauthorized', { status: 401 })
      mockRequireAuth.mockResolvedValue(authError)
      
      const request = new NextRequest('http://localhost:3000/api/summary')
      const response = await GET(request)

      expect(response.status).toBe(401)
      expect(mockTaskService.getSummary).not.toHaveBeenCalled()
    })

    it('should return 500 when TaskService throws error', async () => {
      mockTaskService.getSummary.mockRejectedValue(new Error('Database error'))
      
      const request = new NextRequest('http://localhost:3000/api/summary')
      const response = await GET(request)
      const data = await response.json()

      expect(response.status).toBe(500)
      expect(data.error).toBe('internal_error')
      expect(data.message).toBe('Failed to fetch summary')
    })

    it('should default to daily type when type parameter is missing', async () => {
      mockTaskService.getSummary.mockResolvedValue(mockSummaryData)
      
      const request = new NextRequest('http://localhost:3000/api/summary?date=2024-01-15')
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(mockTaskService.getSummary).toHaveBeenCalledWith('2024-01-15', 'daily')
    })

    it('should handle multiple query parameters correctly', async () => {
      mockTaskService.getSummary.mockResolvedValue(mockSummaryData)
      
      const request = new NextRequest('http://localhost:3000/api/summary?date=2024-01-15&type=weekly&extra=ignored')
      const response = await GET(request)

      expect(response.status).toBe(200)
      expect(mockTaskService.getSummary).toHaveBeenCalledWith('2024-01-15', 'weekly')
    })
  })
})