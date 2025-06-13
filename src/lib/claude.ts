import Anthropic from '@anthropic-ai/sdk'
import { format } from 'date-fns'
import { Task, TaskOperation } from '@/types'

const anthropic = new Anthropic({
  apiKey: process.env.CLAUDE_API_KEY!,
})

const SYSTEM_PROMPT_TEMPLATE = `You are a personal task management assistant. Today is {{CURRENT_DATE}} in {{TIMEZONE}} timezone.

User Context:
- Recent tasks: {{RECENT_TASKS_JSON}}
- Typical patterns: {{USER_PATTERNS}}
- Current time: {{CURRENT_TIME}}

Instructions:
1. Parse natural language into structured task operations
2. Infer dates relative to today (tomorrow = {{TOMORROW_DATE}})
3. Detect priority from keywords: ASAP/urgent→urgent, important→high
4. For queries, understand "today", "this week", "overdue" contexts
5. Maintain conversational, helpful tone in responses
6. When ambiguous, make smart assumptions based on context

Response format: Use the task_operations function with structured data.`

interface ClaudeResponse {
  message: string
  operation?: TaskOperation
}

export async function processMessage(
  message: string,
  recentTasks: Task[] = [],
  timezone: string = 'UTC'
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
    const response = await anthropic.messages.create({
      model: 'claude-3-sonnet-20240229',
      max_tokens: 1000,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: message,
        },
      ],
      tools: [
        {
          name: 'task_operations',
          description: 'Parse natural language into task management operations',
          input_schema: {
            type: 'object',
            properties: {
              action: {
                type: 'string',
                enum: ['create', 'update', 'delete', 'query', 'bulk_update'],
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

    const content = response.content[0]
    let operation: TaskOperation | undefined

    if (content.type === 'tool_use' && content.name === 'task_operations') {
      operation = content.input as TaskOperation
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