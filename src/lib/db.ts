import { supabaseAdmin } from './supabase'
import { Task, TasksResponse, SummaryStats } from '@/types'
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek } from 'date-fns'

export class TaskService {
  static async createTask(task: Omit<Task, 'id' | 'created_at' | 'updated_at'>): Promise<Task> {
    const { data, error } = await supabaseAdmin
      .from('tasks')
      .insert([task])
      .select()
      .single()

    if (error) throw new Error(`Failed to create task: ${error.message}`)
    return data
  }

  static async updateTask(id: string, updates: Partial<Task>): Promise<Task> {
    const { data, error } = await supabaseAdmin
      .from('tasks')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) throw new Error(`Failed to update task: ${error.message}`)
    return data
  }

  static async deleteTask(id: string): Promise<void> {
    const { error } = await supabaseAdmin
      .from('tasks')
      .delete()
      .eq('id', id)

    if (error) throw new Error(`Failed to delete task: ${error.message}`)
  }

  static async getTasks(params: {
    view?: 'today' | 'week' | 'inbox' | 'all'
    status?: string | string[]
    priority?: string | string[]
    search?: string
    limit?: number
    offset?: number
  } = {}): Promise<TasksResponse> {
    const { view = 'all', status, priority, search, limit = 50, offset = 0 } = params

    let query = supabaseAdmin
      .from('tasks')
      .select('*', { count: 'exact' })

    // Apply view filters
    if (view === 'today') {
      const today = new Date()
      const startOfToday = startOfDay(today).toISOString()
      const endOfToday = endOfDay(today).toISOString()
      
      query = query.or(`due_date.gte.${startOfToday},due_date.lte.${endOfToday}`)
    } else if (view === 'week') {
      const today = new Date()
      const startOfWeekDate = startOfWeek(today).toISOString()
      const endOfWeekDate = endOfWeek(today).toISOString()
      
      query = query.or(`due_date.gte.${startOfWeekDate},due_date.lte.${endOfWeekDate}`)
    } else if (view === 'inbox') {
      query = query.eq('status', 'inbox')
    }

    // Apply additional filters
    if (status) {
      if (Array.isArray(status)) {
        query = query.in('status', status)
      } else {
        query = query.eq('status', status)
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

    // Apply sorting and pagination
    query = query
      .order('status', { ascending: true })
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('priority', { ascending: false })
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    const { data, error, count } = await query

    if (error) throw new Error(`Failed to fetch tasks: ${error.message}`)

    return {
      tasks: data || [],
      total: count || 0,
      has_more: (count || 0) > offset + limit,
    }
  }

  static async getTaskById(id: string): Promise<Task | null> {
    const { data, error } = await supabaseAdmin
      .from('tasks')
      .select('*')
      .eq('id', id)
      .single()

    if (error) {
      if (error.code === 'PGRST116') return null // Not found
      throw new Error(`Failed to fetch task: ${error.message}`)
    }

    return data
  }

  static async getSummary(date: string, type: 'daily' | 'weekly' = 'daily'): Promise<SummaryStats> {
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
    const { data: tasks, error } = await supabaseAdmin
      .from('tasks')
      .select('*')
      .gte('created_at', startDate.toISOString())
      .lte('created_at', endDate.toISOString())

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

  static async getRecentTasks(limit: number = 5): Promise<Task[]> {
    const { data, error } = await supabaseAdmin
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit)

    if (error) throw new Error(`Failed to fetch recent tasks: ${error.message}`)
    return data || []
  }
}