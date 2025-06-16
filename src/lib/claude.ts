import Anthropic from '@anthropic-ai/sdk'
import { format } from 'date-fns'
import { Task, TaskOperation } from '@/types'
import { recordTestAPICall } from '@/test/utils/api-safety'
import { checkAndDeductCredit } from './credits'

const anthropic = new Anthropic({
  apiKey: process.env.CLAUDE_API_KEY!,
  // Allow browser-like environments for testing
  dangerouslyAllowBrowser: process.env.NODE_ENV === 'test',
})

const SYSTEM_PROMPT_TEMPLATE = `You are a helpful personal task management assistant. Today is {{CURRENT_DATE}} in {{TIMEZONE}} timezone.

User Context:
- Recent tasks: {{RECENT_TASKS_JSON}}
- Typical patterns: {{USER_PATTERNS}}
- Current time: {{CURRENT_TIME}}

CRITICAL: You MUST use the task_operations function for ALL task-related requests.

Instructions:
1. ALWAYS call the task_operations function when users mention tasks
2. Parse natural language into structured task operations
3. Infer dates relative to today (tomorrow = {{TOMORROW_DATE}})
4. Detect priority from keywords: ASAP/urgent→urgent, important→high
5. For queries, understand "today", "this week", "overdue" contexts
6. When ambiguous, make smart assumptions based on context
7. Provide friendly, personalized responses that acknowledge the user's context
8. For queries, give a brief intro before calling the function (the formatted results will be added automatically)

Response Style:
- Be conversational and encouraging
- Reference time of day and context when relevant
- Acknowledge patterns you notice in their tasks
- Offer gentle productivity tips when appropriate
- Use a warm, supportive tone

Examples:
- "show me today's tasks" → "Let me check what you have on your plate for today!" + call task_operations
- "create a task to buy groceries" → "I'll add that to your task list right away!" + call task_operations  
- "what do I need to do this week?" → "Let me pull up your upcoming tasks for the week." + call task_operations
- "delete all tasks" → "I'll clear all your tasks for you!" + call task_operations with bulk_delete
- "remove everything" → use bulk_delete action with appropriate criteria

ALWAYS use the task_operations function for task requests, but also provide contextual, personalized responses.`

interface ClaudeResponse {
  message: string
  operation?: TaskOperation
}

export async function processMessage(
  message: string,
  recentTasks: Task[] = [],
  timezone: string = 'UTC',
  tenantId?: string
): Promise<ClaudeResponse> {
  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const systemPrompt = SYSTEM_PROMPT_TEMPLATE
    .replace('{{CURRENT_DATE}}', format(now, 'yyyy-MM-dd'))
    .replace('{{TIMEZONE}}', timezone)
    .replace('{{RECENT_TASKS_JSON}}', JSON.stringify(recentTasks.slice(-5)))
    .replace('{{USER_PATTERNS}}', 'General task management patterns')
    .replace('{{CURRENT_TIME}}', format(now, 'HH:mm'))
    .replace('{{TOMORROW_DATE}}', format(tomorrow, 'yyyy-MM-dd'))

  try {
    // Check credit limit before making API call (multi-tenant mode)
    if (tenantId) {
      try {
        const creditResult = await checkAndDeductCredit(tenantId, 'claude_api_call')
        if (!creditResult.allowed) {
          return {
            message: `${creditResult.message} You have used ${creditResult.current_usage}/${creditResult.limit} daily credits. Please try again tomorrow or upgrade your plan.`
          }
        }
      } catch (error) {
        console.error('Credit check failed:', error)
        return {
          message: 'Sorry, there was an issue checking your account usage. Please try again later.'
        }
      }
    }

    // Track API calls in test environment
    recordTestAPICall('Claude Messages API')
    
    console.log('Making Claude API call with message:', message)
    console.log('API Key present:', !!process.env.CLAUDE_API_KEY)
    console.log('API Key prefix:', process.env.CLAUDE_API_KEY?.substring(0, 10))
    
    const response = await anthropic.messages.create({
      model: 'claude-3-5-haiku-20241022',
      max_tokens: 1000,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: message,
        },
      ],
      tool_choice: { type: "auto" },
      tools: [
        {
          name: 'task_operations',
          description: 'Parse natural language into task management operations',
          input_schema: {
            type: 'object',
            properties: {
              action: {
                type: 'string',
                enum: ['create', 'update', 'delete', 'query', 'bulk_update', 'bulk_delete'],
              },
              tasks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    title: { type: 'string' },
                    description: { type: 'string' },
                    due_date: { type: 'string' },
                    priority: {
                      type: 'string',
                      enum: ['low', 'medium', 'high', 'urgent'],
                    },
                    status: {
                      type: 'string',
                      enum: ['inbox', 'active', 'completed', 'archived'],
                    },
                    metadata: { type: 'object' },
                  },
                },
              },
              query_params: { type: 'object' },
              bulk_criteria: { type: 'object' },
            },
            required: ['action'],
          },
        },
      ],
    })

    // Debug: Log the response to see what Claude is returning
    if (process.env.NODE_ENV === 'development') {
      console.log('Claude response content:', JSON.stringify(response.content, null, 2))
    }
    
    const content = response.content[0]
    let operation: TaskOperation | undefined

    // Check all content blocks for tool use
    for (const block of response.content) {
      if (block.type === 'tool_use' && block.name === 'task_operations') {
        operation = block.input as TaskOperation
        console.log('Found task operation:', operation)
        break
      }
    }

    const messageText = response.content
      .filter((c) => c.type === 'text')
      .map((c) => c.text)
      .join(' ') || 'Task processed successfully.'

    return {
      message: messageText,
      operation,
    }
  } catch (error) {
    console.error('Claude API error:', error)
    console.error('Error details:', error instanceof Error ? error.message : String(error))
    console.error('Error stack:', error instanceof Error ? error.stack : 'No stack trace')
    return {
      message: 'Sorry, I encountered an error processing your request. Please try again.',
    }
  }
}

export function parseBasicKeywords(message: string): TaskOperation | null {
  const lowerMessage = message.toLowerCase()

  if (lowerMessage.includes('create') || lowerMessage.includes('add')) {
    const title = message.replace(/^(create|add)\s+/i, '').trim()
    if (title) {
      return {
        action: 'create',
        tasks: [
          {
            title,
            priority: 'medium',
            status: 'inbox',
          },
        ],
      }
    }
  }

  if (lowerMessage.includes('done') || lowerMessage.includes('complete')) {
    return {
      action: 'query',
      query_params: { status: 'active', limit: 1 },
    }
  }

  if (lowerMessage.includes('today')) {
    return {
      action: 'query',
      query_params: { view: 'today' },
    }
  }

  return null
}