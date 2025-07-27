export type Priority = 'low' | 'medium' | 'high' | 'urgent';
export type Status = 'inbox' | 'active' | 'completed' | 'archived';
export type ActionType = 'create' | 'update' | 'delete' | 'query' | 'bulk_update' | 'bulk_delete';

export interface TaskMetadata {
  tags?: string[];
  estimated_minutes?: number;
  actual_minutes?: number;
  recurring?: {
    pattern: 'daily' | 'weekly' | 'monthly';
    next_date: string;
  };
  source?: 'chat' | 'email' | 'quick_add';
  parent_task_id?: string;
}

export interface Task {
  id?: string;
  tenant_id?: string;
  title: string;
  description?: string;
  due_date?: string;
  priority: Priority;
  status: Status;
  created_at?: string;
  updated_at?: string;
  completed_at?: string;
  metadata?: TaskMetadata;
}

export interface TaskOperation {
  action: ActionType;
  tasks?: Task[];
  query_params?: {
    view?: 'today' | 'week' | 'inbox' | 'all';
    status?: Status | Status[];
    priority?: Priority | Priority[];
    search?: string;
    limit?: number;
    offset?: number;
  };
  bulk_criteria?: {
    status?: Status;
    priority?: Priority;
    due_date?: string;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  task_refs?: string[];
  operation_performed?: {
    type: 'create' | 'update' | 'delete';
    task_ids: string[];
  };
}

export interface Conversation {
  id: string;
  messages: ChatMessage[];
  created_at: string;
  updated_at: string;
}

export interface ApiResponse<T = any> {
  data?: T;
  error?: string;
  message?: string;
}

export interface ChatResponse {
  response: string;
  operation: {
    type: 'create' | 'update' | 'delete' | 'query' | 'none';
    affected_tasks: Task[];
    count: number;
  };
  conversation_id: string;
  message_count?: number;
  conversation_title?: string;
  credit_status?: {
    current_usage: number;
    limit: number;
    remaining: number;
    can_use_ai?: boolean;
    warning_message?: string | null;
  };
}

export interface TasksResponse {
  tasks: Task[];
  total: number;
  has_more: boolean;
}

export interface SummaryStats {
  date: string;
  stats: {
    total: number;
    completed: number;
    added: number;
    overdue: number;
  };
  tasks_by_priority: {
    urgent: number;
    high: number;
    medium: number;
    low: number;
  };
  productivity_score: number;
}

// Subscription types
export type SubscriptionStatus = 'free' | 'active' | 'cancelled' | 'expired' | 'past_due';

export interface Subscription {
  id: number;
  user_id: string;
  lemon_squeezy_subscription_id?: string | null;
  checkout_id?: string | null;
  status: SubscriptionStatus;
  customer_portal_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface BillingStatusResponse {
  status: SubscriptionStatus;
  subscriptionId?: string | null;
  customerPortalUrl?: string | null;
  canCancel: boolean;
  creditsUsed?: number;
  dailyLimit?: number;
  creditsRemaining?: number;
  resetAt?: string;
}

export interface CheckoutSessionResponse {
  checkoutUrl: string;
}

export interface VerifyCheckoutRequest {
  checkoutId: string;
}

export interface VerifyCheckoutResponse {
  success: boolean;
  subscriptionId?: string;
  status: 'active' | 'failed' | 'pending';
  message: string;
}
