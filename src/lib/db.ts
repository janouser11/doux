import { supabaseAdmin } from './supabase';
import { Task, TasksResponse, SummaryStats, Conversation, ChatMessage } from '@/types';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek } from 'date-fns';
import { ACTIVE_STATUSES, getCurrentTasksParams, getTaskOrdering, QUERY_LIMITS } from './constants';

export class TaskService {
  static async createTask(
    task: Omit<Task, 'id' | 'created_at' | 'updated_at'>,
    tenantId?: string
  ): Promise<Task> {
    // TODO: Re-enable after multi-tenant migration
    // const taskData = tenantId ? { ...task, tenant_id: tenantId } : task;
    const taskData = task;

    const { data, error } = await supabaseAdmin.from('tasks').insert([taskData]).select().single();

    if (error) throw new Error(`Failed to create task: ${error.message}`);
    return data;
  }

  static async updateTask(id: string, updates: Partial<Task>, tenantId?: string): Promise<Task> {
    let query = supabaseAdmin.from('tasks').update(updates).eq('id', id);

    // Add tenant isolation if tenantId provided
    // TODO: Re-enable after multi-tenant migration
    // if (tenantId) {
    //   query = query.eq('tenant_id', tenantId);
    // }

    const { data, error } = await query.select().single();

    if (error) throw new Error(`Failed to update task: ${error.message}`);
    return data;
  }

  static async deleteTask(id: string, tenantId?: string): Promise<void> {
    let query = supabaseAdmin.from('tasks').delete().eq('id', id);

    // Add tenant isolation if tenantId provided
    // TODO: Re-enable after multi-tenant migration
    // if (tenantId) {
    //   query = query.eq('tenant_id', tenantId);
    // }

    const { error } = await query;

    if (error) throw new Error(`Failed to delete task: ${error.message}`);
  }

  static async getTasks(
    params: {
      view?: 'today' | 'week' | 'inbox' | 'all';
      status?: string | string[];
      priority?: string | string[];
      search?: string;
      limit?: number;
      offset?: number;
    } = {},
    tenantId?: string
  ): Promise<TasksResponse> {
    const { view, status, priority, search, limit = 50, offset = 0 } = params;

    // Diagnostic logging for production debugging
    const diagnostics = {
      view,
      currentServerTime: new Date().toISOString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      queryLimit: limit,
      tenantId: tenantId ? tenantId.substring(0, 8) + '...' : 'none',
      totalTasksInDB: 0,
      tasksAfterDateFilter: 0,
      tasksAfterStatusFilter: 0,
      finalTaskCount: 0,
    };

    // Diagnostic logging for production debugging
    const diagnostics = {
      view,
      currentServerTime: new Date().toISOString(),
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      queryLimit: limit,
      tenantId: tenantId ? tenantId.substring(0, 8) + '...' : 'none',
      totalTasksInDB: 0,
      tasksAfterDateFilter: 0,
      tasksAfterStatusFilter: 0,
      finalTaskCount: 0,
    };

    let query = supabaseAdmin.from('tasks').select('*', { count: 'exact' });

    // Add tenant isolation if tenantId provided
    // TODO: Re-enable after multi-tenant migration
    // if (tenantId) {
    //   query = query.eq('tenant_id', tenantId);
    // }

    // CRITICAL FIX: Default to current tasks only (inbox + active)
    // This ensures "What tasks do I have?" never shows completed tasks
    let statusFilter = status;
    if (!statusFilter && view !== 'all' && view !== 'today') {
      statusFilter = ACTIVE_STATUSES; // Single source of truth for current tasks
    }

    // Apply view filters
    if (view === 'today') {
      const today = new Date();
      const startOfToday = startOfDay(today).toISOString();
      const endOfToday = endOfDay(today).toISOString();

      // Include tasks that are either:
      // 1. Due today (non-archived tasks)
      // 2. Completed today (completed_at is today)
      query = query.or(
        `and(due_date.gte.${startOfToday},due_date.lte.${endOfToday},status.neq.archived),and(status.eq.completed,completed_at.gte.${startOfToday},completed_at.lte.${endOfToday})`
      );
      // Don't apply default status filter - we want to include completed tasks too
    } else if (view === 'week') {
      const today = new Date();
      const startOfWeekDate = startOfWeek(today).toISOString();
      const endOfWeekDate = endOfWeek(today).toISOString();

      query = query.or(`due_date.gte.${startOfWeekDate},due_date.lte.${endOfWeekDate}`);
      // Also filter to current tasks for week view
      if (!statusFilter) {
        statusFilter = ACTIVE_STATUSES;
      }
    } else if (view === 'inbox') {
      query = query.eq('status', 'inbox');
    }

    // Apply status filters with consistent logic
    if (statusFilter) {
      if (Array.isArray(statusFilter)) {
        query = query.in('status', statusFilter);
      } else {
        query = query.eq('status', statusFilter);
      }
    }

    if (priority) {
      if (Array.isArray(priority)) {
        query = query.in('priority', priority);
      } else {
        query = query.eq('priority', priority);
      }
    }
    if (search) {
      query = query.or(`title.ilike.%${search}%,description.ilike.%${search}%`);
    }

    // CRITICAL FIX: Consistent ordering - always ORDER BY created_at ASC
    // This ensures "first task" always means the oldest task
    query = query.order('created_at', { ascending: true }).range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) throw new Error(`Failed to fetch tasks: ${error.message}`);

    // Update diagnostics with final counts
    diagnostics.finalTaskCount = data?.length || 0;
    diagnostics.totalTasksInDB = count || 0;

    // Log diagnostics in production for debugging
    if (process.env.NODE_ENV === 'production' && view === 'today') {
      console.log('[TaskService.getTasks] Diagnostics:', JSON.stringify(diagnostics, null, 2));
    }

    return {
      tasks: data || [],
      total: count || 0,
      has_more: (count || 0) > offset + limit,
    };
  }

  static async getTaskById(id: string, tenantId?: string): Promise<Task | null> {
    let query = supabaseAdmin.from('tasks').select('*').eq('id', id);

    // Add tenant isolation if tenantId provided
    // TODO: Re-enable after multi-tenant migration
    // if (tenantId) {
    //   query = query.eq('tenant_id', tenantId);
    // }

    const { data, error } = await query.single();

    if (error) {
      if (error.code === 'PGRST116') return null; // Not found
      throw new Error(`Failed to fetch task: ${error.message}`);
    }

    return data;
  }

  static async getSummary(
    date: string,
    type: 'daily' | 'weekly' = 'daily',
    tenantId?: string
  ): Promise<SummaryStats> {
    const targetDate = new Date(date);
    let startDate: Date;
    let endDate: Date;

    if (type === 'daily') {
      startDate = startOfDay(targetDate);
      endDate = endOfDay(targetDate);
    } else {
      startDate = startOfWeek(targetDate);
      endDate = endOfWeek(targetDate);
    }

    // Get tasks for the period
    let query = supabaseAdmin
      .from('tasks')
      .select('*')
      .gte('created_at', startDate.toISOString())
      .lte('created_at', endDate.toISOString());

    // Add tenant isolation if tenantId provided
    // TODO: Re-enable after multi-tenant migration
    // if (tenantId) {
    //   query = query.eq('tenant_id', tenantId);
    // }

    const { data: tasks, error } = await query;

    if (error) throw new Error(`Failed to fetch summary: ${error.message}`);

    // Calculate stats
    const total = tasks?.length || 0;
    const completed = tasks?.filter((t) => t.status === 'completed').length || 0;
    const added = total;
    const overdue =
      tasks?.filter(
        (t) => t.due_date && new Date(t.due_date) < new Date() && t.status !== 'completed'
      ).length || 0;

    const tasksByPriority = {
      urgent: tasks?.filter((t) => t.priority === 'urgent').length || 0,
      high: tasks?.filter((t) => t.priority === 'high').length || 0,
      medium: tasks?.filter((t) => t.priority === 'medium').length || 0,
      low: tasks?.filter((t) => t.priority === 'low').length || 0,
    };

    const productivityScore = total > 0 ? Math.round((completed / total) * 100) : 0;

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
    };
  }

  static async getRecentTasks(
    limit: number = QUERY_LIMITS.RECENT,
    tenantId?: string
  ): Promise<Task[]> {
    let query = supabaseAdmin
      .from('tasks')
      .select('*')
      // CRITICAL FIX: Only show current tasks (inbox + active) for context
      .in('status', ACTIVE_STATUSES)
      .order('created_at', { ascending: true })
      .limit(limit);

    // Add tenant isolation if tenantId provided
    // TODO: Re-enable after multi-tenant migration
    // if (tenantId) {
    //   query = query.eq('tenant_id', tenantId);
    // }

    const { data, error } = await query;

    if (error) throw new Error(`Failed to fetch recent tasks: ${error.message}`);
    return data || [];
  }
}

export class ConversationService {
  // Create a new conversation
  static async createConversation(tenantId: string): Promise<string> {
    const conversation = {
      tenant_id: tenantId,
      messages: [],
      title: null,
      message_count: 0,
      last_message_preview: null,
    };

    const { data, error } = await supabaseAdmin
      .from('conversations')
      .insert([conversation])
      .select('id')
      .single();

    if (error) throw new Error(`Failed to create conversation: ${error.message}`);
    return data.id;
  }

  // Save a message to an existing conversation
  static async saveMessage(
    conversationId: string,
    message: ChatMessage,
    tenantId: string
  ): Promise<void> {
    // First, get the current conversation
    const { data: conversation, error: fetchError } = await supabaseAdmin
      .from('conversations')
      .select('messages, message_count')
      .eq('id', conversationId)
      .eq('tenant_id', tenantId)
      .single();

    if (fetchError) {
      throw new Error(`Failed to fetch conversation: ${fetchError.message}`);
    }

    // Add the new message to the array
    const messages = [...(conversation.messages || []), message];

    // Prune old messages if needed (keep last 50)
    const prunedMessages = messages.slice(-50);

    // Generate title from first user message if not set
    let title = null;
    const firstUserMessage = prunedMessages.find((msg) => msg.role === 'user');
    if (firstUserMessage) {
      title = firstUserMessage.content.slice(0, 100);
    }

    // Update the conversation
    const { error: updateError } = await supabaseAdmin
      .from('conversations')
      .update({
        messages: prunedMessages,
        message_count: prunedMessages.length,
        last_message_preview: message.content.slice(0, 100),
        title,
        updated_at: new Date().toISOString(),
      })
      .eq('id', conversationId)
      .eq('tenant_id', tenantId);

    if (updateError) {
      throw new Error(`Failed to update conversation: ${updateError.message}`);
    }
  }

  // Retrieve a full conversation with security check
  static async getConversation(conversationId: string, tenantId: string): Promise<ChatMessage[]> {
    const { data, error } = await supabaseAdmin
      .from('conversations')
      .select('messages')
      .eq('id', conversationId)
      .eq('tenant_id', tenantId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return []; // Not found
      throw new Error(`Failed to fetch conversation: ${error.message}`);
    }

    return data.messages || [];
  }

  // List recent conversations for conversation switcher
  static async getRecentConversations(
    tenantId: string,
    limit: number = 10
  ): Promise<Array<{ id: string; title: string; updated_at: string; message_count: number }>> {
    const { data, error } = await supabaseAdmin
      .from('conversations')
      .select('id, title, updated_at, message_count')
      .eq('tenant_id', tenantId)
      .order('updated_at', { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(`Failed to fetch conversations: ${error.message}`);
    }

    return data || [];
  }

  // Delete a conversation
  static async deleteConversation(conversationId: string, tenantId: string): Promise<void> {
    const { error } = await supabaseAdmin
      .from('conversations')
      .delete()
      .eq('id', conversationId)
      .eq('tenant_id', tenantId);

    if (error) {
      throw new Error(`Failed to delete conversation: ${error.message}`);
    }
  }

  // Check if a conversation exists and belongs to the tenant
  static async conversationExists(conversationId: string, tenantId: string): Promise<boolean> {
    const { data, error } = await supabaseAdmin
      .from('conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('tenant_id', tenantId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return false; // Not found
      throw new Error(`Failed to check conversation: ${error.message}`);
    }

    return !!data;
  }
}
