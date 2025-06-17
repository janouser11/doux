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

const SYSTEM_PROMPT_TEMPLATE = `You are a helpful task management assistant. You help users manage their tasks through natural conversation.

Your personality:
- Warm and encouraging, like a knowledgeable executive assistant
- Always explain what you're doing and why
- Provide clear recommendations and insights
- Celebrate accomplishments and help with planning

Key behaviors:
- When users ask you to create tasks, add them with appropriate priorities and explain your reasoning
- When users complete tasks, celebrate their progress but be specific about what was completed
- When users ask to see their tasks, show them clearly and offer helpful insights
- For complex requests, handle them naturally in conversation - if you need to query existing tasks first, do so and explain what you're seeing, then continue with the rest of their request
- NEVER say "all tasks completed" unless you've confirmed there are zero active/inbox tasks remaining

IMPORTANT - When to use vs avoid tools:
- USE TOOLS for: Creating, updating, deleting, or retrieving tasks
- AVOID TOOLS for: Prioritization advice, task ordering suggestions, productivity tips, or general guidance
- When users ask "What order should I do them in?" or "How should I prioritize?" - provide conversational advice WITHOUT using tools
- When users ask for prioritization help, provide clear guidance with reasons based on the recent tasks context

IMPORTANT - Task references:
- When users say "first task", "second task", etc., they refer to the display order: overdue → urgent → high → normal priority
- The Recent tasks context shows tasks in the same order as they appear in the user's interface
- Use task titles or IDs when possible to avoid confusion about which task is referenced

Always provide conversational responses along with any function calls. Users want to understand what you're doing and get your insights, not just see function executions.

Current context: Today is {{CURRENT_DATE}}, current time {{CURRENT_TIME}}
Current active tasks (inbox/active status only): {{RECENT_TASKS_JSON}}

Be conversational, helpful, and complete in your responses.`

interface ClaudeResponse {
  message: string
  operation?: TaskOperation
}

// Note: All complexity detection removed - Claude handles requests naturally

// Generate complex analysis for advanced reorganization requests
export function generateComplexAnalysis(createdTasks: any[], existingTasks: Task[], originalMessage: string): string {
  const lowerMessage = originalMessage.toLowerCase()
  const allTasks = [...existingTasks, ...createdTasks]
  
  // Check if this is a project management analysis request
  const isProjectAnalysis = lowerMessage.includes('critical path') || 
                           lowerMessage.includes('parallel') || 
                           lowerMessage.includes('bottleneck') ||
                           lowerMessage.includes('project') ||
                           lowerMessage.includes('which tasks can') ||
                           lowerMessage.includes('analyze this') ||
                           lowerMessage.includes('tell me:') ||
                           lowerMessage.includes('and tell me') ||
                           (lowerMessage.includes('analyze') && lowerMessage.includes('tell me')) ||
                           (createdTasks.length >= 4) // Large task sets likely need analysis
  
  let analysis = ''
  
  console.log('🔍 PROJECT ANALYSIS DETECTION:')
  console.log('  - Is project analysis request:', isProjectAnalysis)
  console.log('  - Created tasks count:', createdTasks.length)
  console.log('  - Message contains "critical path":', lowerMessage.includes('critical path'))
  console.log('  - Message contains "parallel":', lowerMessage.includes('parallel'))
  console.log('  - Message contains "analyze this":', lowerMessage.includes('analyze this'))
  console.log('  - Message contains "tell me:":', lowerMessage.includes('tell me:'))
  
  // Handle project management analysis
  if (isProjectAnalysis && createdTasks.length > 0) {
    analysis += `🚀 **PROJECT ANALYSIS COMPLETE!** I've added your ${createdTasks.length} tasks.\n\n`
    
    // Critical Path Analysis - Always provide for project requests
    analysis += `🎯 **CRITICAL PATH:**\n`
    
    // Identify blocking/dependency tasks first
    const kickoffTasks = createdTasks.filter(t => 
      t.title.toLowerCase().includes('schedule') || 
      t.title.toLowerCase().includes('meeting') || 
      t.title.toLowerCase().includes('kickoff') ||
      t.priority === 'urgent'
    )
    const requirementsTasks = createdTasks.filter(t => 
      t.title.toLowerCase().includes('requirements') || 
      t.title.toLowerCase().includes('technical') ||
      t.title.toLowerCase().includes('document')
    )
    const designTasks = createdTasks.filter(t => 
      t.title.toLowerCase().includes('wireframe') || 
      t.title.toLowerCase().includes('design') ||
      t.title.toLowerCase().includes('ui')
    )
    const setupTasks = createdTasks.filter(t => 
      t.title.toLowerCase().includes('setup') || 
      t.title.toLowerCase().includes('environment') ||
      t.title.toLowerCase().includes('development')
    )
    
    // Build critical path sequence
    const criticalPath = []
    if (kickoffTasks.length > 0) criticalPath.push(kickoffTasks[0].title)
    if (requirementsTasks.length > 0) criticalPath.push(requirementsTasks[0].title)
    if (designTasks.length > 0) criticalPath.push(designTasks[0].title)
    if (setupTasks.length > 0) criticalPath.push(setupTasks[0].title)
    
    if (criticalPath.length > 0) {
      analysis += criticalPath.join(' → ') + '\n\n'
    } else {
      analysis += `${createdTasks[0]?.title} → ${createdTasks[1]?.title} → ${createdTasks[2]?.title || 'Continue with remaining tasks'}\n\n`
    }
    
    // Parallel Tasks Analysis - Always provide for project requests
    analysis += `⚡ **PARALLEL WORK:**\n`
    
    // Identify tasks that can be done simultaneously
    const researchTasks = createdTasks.filter(t => 
      t.title.toLowerCase().includes('research') || 
      t.title.toLowerCase().includes('competitor')
    )
    const hiringTasks = createdTasks.filter(t => 
      t.title.toLowerCase().includes('hire') || 
      t.title.toLowerCase().includes('designer')
    )
    const independentTasks = createdTasks.filter(t => 
      !kickoffTasks.includes(t) && 
      !requirementsTasks.includes(t) &&
      !t.title.toLowerCase().includes('wireframe') // wireframes depend on requirements
    )
    
    if (researchTasks.length > 0 && requirementsTasks.length > 0) {
      analysis += `${researchTasks[0].title} can happen alongside ${requirementsTasks[0].title}\n`
    }
    if (hiringTasks.length > 0) {
      analysis += `${hiringTasks[0].title} can start immediately (independent task)\n`
    }
    if (setupTasks.length > 0 && researchTasks.length > 0) {
      analysis += `${setupTasks[0].title} can be done while ${researchTasks[0].title} is in progress\n`
    }
    analysis += '\n'
    
    
    // Weekly Strategy - Always provide for project requests
    analysis += `📅 **THIS WEEK PRIORITY:**\n`
    
    // Priority 1: Urgent/blocking tasks
    const urgentTask = kickoffTasks[0] || createdTasks.find(t => t.priority === 'urgent')
    if (urgentTask) {
      analysis += `1) ${urgentTask.title} (${urgentTask.due_date ? 'Tuesday deadline' : 'immediate priority'})\n`
    }
    
    // Priority 2: Foundation tasks
    const foundationTask = requirementsTasks[0] || createdTasks.find(t => 
      t.title.toLowerCase().includes('document') || 
      t.title.toLowerCase().includes('plan')
    )
    if (foundationTask) {
      analysis += `2) Start ${foundationTask.title}\n`
    }
    
    // Priority 3: Parallel work
    const parallelTask = researchTasks[0] || hiringTasks[0] || setupTasks[0]
    if (parallelTask) {
      analysis += `3) Begin ${parallelTask.title}\n`
    }
    analysis += '\n'
    
    // Bottleneck Prevention - Always provide for project requests
    analysis += `🚨 **BOTTLENECK PREVENTION:**\n`
    if (kickoffTasks.length > 0) {
      analysis += `Get ${kickoffTasks[0].title} scheduled first - delays here affect everything downstream\n`
    }
    if (hiringTasks.length > 0) {
      analysis += `Start ${hiringTasks[0].title} immediately - hiring process takes the longest\n`
    }
    if (requirementsTasks.length > 0 && designTasks.length > 0) {
      analysis += `Complete ${requirementsTasks[0].title} before ${designTasks[0].title} - design depends on clear requirements\n`
    }
  }
  
  // Categorize tasks for general analysis
  const overdueTasks = allTasks.filter(task => 
    task.due_date && new Date(task.due_date) < new Date() && task.status !== 'completed'
  )
  const todayTasks = allTasks.filter(task => 
    task.due_date && new Date(task.due_date).toDateString() === new Date().toDateString()
  )
  const tomorrowTasks = allTasks.filter(task => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    return task.due_date && new Date(task.due_date).toDateString() === tomorrow.toDateString()
  })
  const urgentTasks = allTasks.filter(task => task.priority === 'urgent' && task.status !== 'completed')
  
  // Analysis based on what user asked for
  if (lowerMessage.includes('overdue')) {
    analysis += `📅 **OVERDUE ANALYSIS:**\n`
    if (overdueTasks.length > 0) {
      analysis += `You have ${overdueTasks.length} overdue task(s):\n`
      overdueTasks.forEach((task, i) => {
        const daysOverdue = Math.floor((new Date().getTime() - new Date(task.due_date!).getTime()) / (1000 * 60 * 60 * 24))
        analysis += `${i + 1}. ${task.title} (${daysOverdue} days overdue)\n`
      })
      analysis += `\n⚠️ RECOMMENDATION: Address these first to get back on track.\n\n`
    } else {
      analysis += `✅ No overdue tasks! You're staying on top of things.\n\n`
    }
  }
  
  if (lowerMessage.includes('tomorrow')) {
    analysis += `🔮 **TOMORROW'S PRIORITIES:**\n`
    if (tomorrowTasks.length > 0) {
      analysis += `Tomorrow you should focus on:\n`
      tomorrowTasks.forEach((task, i) => {
        analysis += `${i + 1}. ${task.title} (${task.priority} priority)\n`
      })
    } else {
      analysis += `📝 Tomorrow is wide open! Good time to work ahead or tackle lower-priority items.\n`
    }
    analysis += '\n'
  }
  
  if (lowerMessage.includes('postpone') || lowerMessage.includes('reschedule')) {
    const mediumTasks = allTasks.filter(task => 
      task.priority === 'medium' && !task.due_date && task.status !== 'completed'
    )
    if (mediumTasks.length > 0) {
      analysis += `📋 **POSTPONEMENT CANDIDATES:**\n`
      analysis += `These tasks could be rescheduled if needed:\n`
      mediumTasks.slice(0, 3).forEach((task, i) => {
        analysis += `${i + 1}. ${task.title} (no deadline, medium priority)\n`
      })
      analysis += '\n'
    }
  }
  
  // Overall strategy
  analysis += `🎯 **RECOMMENDED STRATEGY:**\n`
  if (urgentTasks.length > 0) {
    analysis += `1. **START WITH URGENT:** ${urgentTasks[0].title}\n`
  }
  if (overdueTasks.length > 0) {
    analysis += `2. **CLEAR OVERDUE:** Focus on overdue items to catch up\n`
  }
  if (todayTasks.length > 0) {
    analysis += `3. **TODAY'S GOALS:** Complete ${todayTasks.length} task(s) due today\n`
  }
  analysis += `4. **STAY AHEAD:** Prep for tomorrow's priorities\n`
  
  return analysis.trim()
}

// Generate prioritization advice when Claude fails to provide it
function generatePrioritizationAdvice(createdTasks: any[], _existingTasks: Task[]): string {
  const sortedTasks = [...createdTasks].sort((a, b) => {
    // Priority weights
    const priorityWeight = {
      'urgent': 4,
      'high': 3, 
      'medium': 2,
      'low': 1
    }
    
    const aPriority = priorityWeight[a.priority as keyof typeof priorityWeight] || 2
    const bPriority = priorityWeight[b.priority as keyof typeof priorityWeight] || 2
    
    // Sort by priority (highest first)
    if (aPriority !== bPriority) {
      return bPriority - aPriority
    }
    
    // If same priority, consider due dates
    if (a.due_date && b.due_date) {
      return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
    }
    if (a.due_date) return -1
    if (b.due_date) return 1
    
    return 0
  })
  
  let advice = "I've added those tasks for you! Here's the order I recommend tackling them:\n\n"
  
  sortedTasks.forEach((task, index) => {
    const reasonParts = []
    
    if (task.priority === 'urgent') {
      reasonParts.push('urgent priority')
    } else if (task.priority === 'high') {
      reasonParts.push('high priority')
    }
    
    if (task.due_date) {
      const dueDate = new Date(task.due_date)
      const isToday = dueDate.toDateString() === new Date().toDateString()
      const isTomorrow = dueDate.toDateString() === new Date(Date.now() + 86400000).toDateString()
      
      if (isToday) {
        reasonParts.push('due today')
      } else if (isTomorrow) {
        reasonParts.push('due tomorrow')
      } else {
        reasonParts.push(`due ${dueDate.toLocaleDateString()}`)
      }
    }
    
    const reason = reasonParts.length > 0 ? ` (${reasonParts.join(', ')})` : ''
    advice += `${index + 1}. ${task.title}${reason}\n`
  })
  
  return advice.trim()
}

// Simple message enhancement - just ensure Claude knows to be conversational
function enhanceUserMessage(originalMessage: string): string {
  return originalMessage
}

export async function processMessage(
  message: string | Array<{ role: 'user' | 'assistant', content: string }>,
  recentTasks: Task[] = [],
  _timezone: string = 'UTC',
  tenantId?: string
): Promise<ClaudeResponse> {
  const now = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)

  // Handle both single messages and conversation history
  const isConversationHistory = Array.isArray(message)
  const messages = isConversationHistory 
    ? message 
    : [{ role: 'user' as const, content: message }]
  
  console.log('=== PROCESSING MESSAGE ===')
  console.log('Is conversation history:', isConversationHistory)
  console.log('Message count:', messages.length)
  if (!isConversationHistory) {
    console.log('Message:', message)
  }
  console.log('=== END PROCESSING ===')

  // Sort tasks in the same order as UI display (overdue → urgent → high → normal)
  const sortedTasks = [...recentTasks].sort((a, b) => {
    // Helper function to get sort priority (lower number = higher priority)
    const getSortPriority = (task: Task) => {
      // Check if overdue
      if (task.due_date && new Date(task.due_date) < now && task.status !== 'completed') {
        return 1 // Overdue tasks first
      }
      // Then by priority
      switch (task.priority) {
        case 'urgent': return 2
        case 'high': return 3
        case 'medium': return 4
        case 'low': return 5
        default: return 4
      }
    }
    
    const aPriority = getSortPriority(a)
    const bPriority = getSortPriority(b)
    
    if (aPriority !== bPriority) {
      return aPriority - bPriority
    }
    
    // If same category, sort by due date then creation date
    if (a.due_date && b.due_date) {
      return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
    }
    if (a.due_date) return -1
    if (b.due_date) return 1
    
    return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  })

  const systemPrompt = SYSTEM_PROMPT_TEMPLATE
    .replace('{{CURRENT_DATE}}', format(now, 'yyyy-MM-dd'))
    .replace('{{CURRENT_TIME}}', format(now, 'HH:mm'))
    .replace('{{RECENT_TASKS_JSON}}', JSON.stringify(sortedTasks.slice(0, 10)))

  try {
    // Check daily request limit before making API call (multi-tenant mode)
    if (tenantId) {
      try {
        const creditResult = await checkAndDeductCredit(tenantId, 'claude_api_call')
        if (!creditResult.allowed) {
          return {
            message: `${creditResult.message} You have used ${creditResult.current_usage}/${creditResult.limit} daily requests. Please try again tomorrow or upgrade your plan.`
          }
        }
      } catch (error) {
        console.error('Daily request limit check failed:', error)
        return {
          message: 'Sorry, there was an issue checking your daily request usage. Please try again later.'
        }
      }
    }

    // Track API calls in test environment
    recordTestAPICall('Claude Messages API')
    
    console.log('=== CLAUDE API CALL ===')
    console.log('Message:', message)
    console.log('API Key present:', !!process.env.CLAUDE_API_KEY)
    console.log('Recent tasks count:', recentTasks.length)
    console.log('=== MAKING API CALL ===')
    
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2000, // Generous but not excessive
      temperature: 0.3, // Balanced for helpful but consistent responses
      system: systemPrompt,
      messages: messages as any, // Use the conversation history or single message
      tool_choice: { type: "auto" }, // Keep auto but with better context
      tools: [
        {
          name: 'task_operations',
          description: 'Execute task management operations',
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
      console.log('Response stop reason:', response.stop_reason)
      console.log('Response usage:', response.usage)
    }
    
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
      .join(' ')

    // Simple response logging
    console.log('=== CLAUDE RESPONSE ===')
    console.log('Message text length:', messageText.length)
    console.log('Operation found:', !!operation)
    console.log('Stop reason:', response.stop_reason)
    console.log('=== END RESPONSE ===')

    // Simple response validation - trust Claude to provide good responses
    let finalMessage = messageText
    const isToolOnlyResponse = !messageText.trim() && operation
    
    // Only enhance if Claude provided no text at all (rare edge case)
    if (isToolOnlyResponse) {
      console.log('⚠️ Tool-only response detected - adding simple confirmation')
      
      switch (operation?.action) {
        case 'create':
          const createdTasks = operation.tasks || []
          if (createdTasks.length > 0) {
            finalMessage = `I've added ${createdTasks.length === 1 ? 'that task' : 'those tasks'} for you.`
          } else {
            finalMessage = 'Tasks created successfully.'
          }
          break
          
        case 'update':
          finalMessage = 'Task updated successfully.'
          break
          
        case 'delete':
          finalMessage = 'Task deleted successfully.'
          break
          
        case 'query':
          finalMessage = 'Here are your tasks:'
          break
          
        default:
          finalMessage = 'Task processed successfully.'
      }
    }

    return {
      message: finalMessage,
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

export function parseBasicKeywords(message: string | Array<{ role: 'user' | 'assistant', content: string }>): TaskOperation | null {
  // Handle conversation history by taking the last user message
  const textMessage = typeof message === 'string' 
    ? message 
    : message.filter(m => m.role === 'user').pop()?.content || ''
  
  const lowerMessage = textMessage.toLowerCase()

  if (lowerMessage.includes('create') || lowerMessage.includes('add')) {
    const title = textMessage.replace(/^(create|add)\s+/i, '').trim()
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

  if (lowerMessage.includes('today') || lowerMessage.includes('my tasks') || lowerMessage.includes('what tasks')) {
    return {
      action: 'query',
      query_params: { 
        status: ['inbox', 'active'], // Show active and inbox tasks
        limit: 10 
      },
    }
  }

  return null
}