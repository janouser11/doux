import { supabaseAdmin } from './supabase'
import { Task, TasksResponse, SummaryStats } from '@/types'
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek } from 'date-fns'
import { ACTIVE_STATUSES, getCurrentTasksParams, getTaskOrdering, QUERY_LIMITS } from './constants'

export class TaskService {
  static async createTask(task: Omit<Task, 'id' | 'created_at' | 'updated_at'>, tenantId?: string): Promise<Task> {
    const taskData = tenantId ? { ...task, tenant_id: tenantId } : task
    
    const { data, error } = await supabaseAdmin
      .from('tasks')
      .insert([taskData])
      .select()
      .single()

    if (error) throw new Error(`Failed to create task: ${error.message}`)
    return data
  }

  static async updateTask(id: string, updates: Partial<Task>, tenantId?: string): Promise<Task> {
    let query = supabaseAdmin
      .from('tasks')
      .update(updates)
      .eq('id', id)
    
    // Add tenant isolation if tenantId provided
    if (tenantId) {
      query = query.eq('tenant_id', tenantId)
    }
    
    const { data, error } = await query
      .select()
      .single()

    if (error) throw new Error(`Failed to update task: ${error.message}`)
    return data
  }

  static async deleteTask(id: string, tenantId?: string): Promise<void> {
    let query = supabaseAdmin
      .from('tasks')
      .delete()
      .eq('id', id)
    
    // Add tenant isolation if tenantId provided
    if (tenantId) {
      query = query.eq('tenant_id', tenantId)
    }

    const { error } = await query

    if (error) throw new Error(`Failed to delete task: ${error.message}`)
  }

  static async getTasks(params: {
    view?: 'today' | 'week' | 'inbox' | 'all'
    status?: string | string[]
    priority?: string | string[]
    search?: string
    limit?: number
    offset?: number
  } = {}, tenantId?: string): Promise<TasksResponse> {
    const { view = 'all', status, priority, search, limit = 50, offset = 0 } = params

    let query = supabaseAdmin
      .from('tasks')
      .select('*', { count: 'exact' })
    
    // Add tenant isolation if tenantId provided
    if (tenantId) {
      query = query.eq('tenant_id', tenantId)
    }

    // CRITICAL FIX: Default to current tasks only (inbox + active)
    // This ensures "What tasks do I have?" never shows completed tasks
    let statusFilter = status
    if (!statusFilter && view !== 'all') {
      statusFilter = ACTIVE_STATUSES // Single source of truth for current tasks
    }

    // Apply view filters
    if (view === 'today') {
      const today = new Date()
      const startOfToday = startOfDay(today).toISOString()
      const endOfToday = endOfDay(today).toISOString()
      
      query = query.or(`due_date.gte.${startOfToday},due_date.lte.${endOfToday}`)
      // Also filter to current tasks for today view
      if (!statusFilter) {
        statusFilter = ACTIVE_STATUSES
      }
    } else if (view === 'week') {
      const today = new Date()
      const startOfWeekDate = startOfWeek(today).toISOString()
      const endOfWeekDate = endOfWeek(today).toISOString()
      
      query = query.or(`due_date.gte.${startOfWeekDate},due_date.lte.${endOfWeekDate}`)
      // Also filter to current tasks for week view
      if (!statusFilter) {
        statusFilter = ACTIVE_STATUSES
      }
    } else if (view === 'inbox') {
      query = query.eq('status', 'inbox')
    }

    // Apply status filters with consistent logic
    if (statusFilter) {
      if (Array.isArray(statusFilter)) {
        query = query.in('status', statusFilter)
      } else {
        query = query.eq('status', statusFilter)
      }
    }
    
    if (priority) {
      if (Array.isArray(priority)) {
        query = query.in('priority', priority)
      } else {
        query = query.eq('priority', priority)
      }
    }
    if (search) {
      query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`)
    }

    // CRITICAL FIX: Consistent ordering - always ORDER BY created_at ASC
    // This ensures "first task" always means the oldest task
    query = query
      .order('created_at', { ascending: true })
      .range(offset, offset + limit - 1)

    const { data, error, count } = await query

    if (error) throw new Error(`Failed to fetch tasks: ${error.message}`)

    return {
      tasks: data || [],
      total: count || 0,
      has_more: (count || 0) > offset + limit,
    }
  }

  static async getTaskById(id: string, tenantId?: string): Promise<Task | null> {
    let query = supabaseAdmin
      .from('tasks')
      .select('*')
      .eq('id', id)
    
    // Add tenant isolation if tenantId provided
    if (tenantId) {
      query = query.eq('tenant_id', tenantId)
    }

    const { data, error } = await query.single()

    if (error) {
      if (error.code === 'PGRST116') return null // Not found
      throw new Error(`Failed to fetch task: ${error.message}`)
    }

    return data
  }

  static async getSummary(date: string, type: 'daily' | 'weekly' = 'daily', tenantId?: string): Promise<SummaryStats> {
    const targetDate = new Date(date)
    let startDate: Date
    let endDate: Date

    if (type === 'daily') {
      startDate = startOfDay(targetDate)
      endDate = endOfDay(targetDate)
    } else {
      startDate = startOfWeek(targetDate)
      endDate = endOfWeek(targetDate)
    }

    // Get tasks for the period
    let query = supabaseAdmin
      .from('tasks')
      .select('*')
      .gte('created_at', startDate.toISOString())
      .lte('created_at', endDate.toISOString())

    // Add tenant isolation if tenantId provided
    if (tenantId) {
      query = query.eq('tenant_id', tenantId)
    }

    const { data: tasks, error } = await query

    if (error) throw new Error(`Failed to fetch summary: ${error.message}`)

    // Calculate stats
    const total = tasks?.length || 0
    const completed = tasks?.filter(t => t.status === 'completed').length || 0
    const added = total
    const overdue = tasks?.filter(t => 
      t.due_date && new Date(t.due_date) < new Date() && t.status !== 'completed'
    ).length || 0

    const tasksByPriority = {
      urgent: tasks?.filter(t => t.priority === 'urgent').length || 0,
      high: tasks?.filter(t => t.priority === 'high').length || 0,
      medium: tasks?.filter(t => t.priority === 'medium').length || 0,
      low: tasks?.filter(t => t.priority === 'low').length || 0,
    }

    const productivityScore = total > 0 ? Math.round((completed / total) * 100) : 0

    return {
      date: format(targetDate, 'yyyy-MM-dd'),
      stats: {
        total,
        completed,
        added,
        overdue,
      },
      tasks_by_priority: tasksByPriority,
      productivity_score: productivityScore,
    }
  }

  static async getRecentTasks(limit: number = QUERY_LIMITS.RECENT, tenantId?: string): Promise<Task[]> {
    let query = supabaseAdmin
      .from('tasks')
      .select('*')
      // CRITICAL FIX: Only show current tasks (inbox + active) for context
      .in('status', ACTIVE_STATUSES)
      .order('created_at', { ascending: true })
      .limit(limit)

    // Add tenant isolation if tenantId provided
    if (tenantId) {
      query = query.eq('tenant_id', tenantId)
    }

    const { data, error } = await query

    if (error) throw new Error(`Failed to fetch recent tasks: ${error.message}`)
    return data || []
  }
}