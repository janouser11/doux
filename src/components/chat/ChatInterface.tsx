'use client'

import { useState, useRef, useEffect, useCallback, memo } from 'react'
import { ChatInput } from './ChatInput'
import { ChatMessage } from '@/types'
import { MessageCircle, CheckCircle, Edit, Trash2 } from 'lucide-react'

interface ChatInterfaceProps {
  className?: string
  onTaskOperation?: () => void
}

export const ChatInterface = memo(function ChatInterface({ className = "", onTaskOperation }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])
  
  useEffect(() => {
    scrollToBottom()
  }, [messages, scrollToBottom])
  
  const handleSendMessage = useCallback(async (messageContent: string) => {
    if (!messageContent.trim() || isLoading) return

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: messageContent,
      timestamp: new Date().toISOString(),
    }

    setMessages(prev => [...prev, userMessage])
    setIsLoading(true)

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: messageContent,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = await response.json()

      const assistantMessage: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: data.response,
        timestamp: new Date().toISOString(),
        operation_performed: data.operation,
      }

      setMessages(prev => [...prev, assistantMessage])
      
      // Trigger task refresh only for create/update/delete operations, not queries
      if (data.operation && data.operation.count > 0 && data.operation.type !== 'query') {
        onTaskOperation?.()
      }
    } catch (error) {
      console.error('Failed to send message:', error)
      
      const errorMessage: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: 'Sorry, I encountered an error processing your request. Please try again.',
        timestamp: new Date().toISOString(),
      }

      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }, [isLoading, onTaskOperation])
  
  return (
    <div className={`flex flex-col bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg shadow-sm ${className}`} style={{ height: 'calc(100vh - 140px)' }}>
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 rounded-t-lg">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
          <MessageCircle className="w-5 h-5" />
          Task Assistant
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
          Ask me to create, update, or find your tasks
        </p>
      </div>

      {/* Messages */}
      <div 
        className="flex-1 overflow-y-auto p-4 space-y-4"
        role="log"
        aria-label="Chat messages"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="text-center text-gray-500 py-8">
            <MessageCircle className="w-16 h-16 mb-4 mx-auto text-gray-400" />
            <p className="text-lg mb-2">Hi! I&apos;m your task assistant.</p>
            <p className="text-sm">
              Try saying something like:
            </p>
            <div className="mt-4 space-y-2 text-sm text-left bg-white p-4 rounded-lg max-w-sm mx-auto">
              <div>• &quot;Add a task to buy groceries&quot;</div>
              <div>• &quot;Show me today&apos;s tasks&quot;</div>
              <div>• &quot;Mark the first task as done&quot;</div>
              <div>• &quot;Create urgent task: Call dentist&quot;</div>
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                  message.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-800 border'
                }`}
              >
                <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                
                {message.operation_performed && (
                  <div className="mt-2 pt-2 border-t border-gray-200 text-xs opacity-75 flex items-center gap-1">
                    {message.operation_performed.type === 'create' && (
                      <><CheckCircle className="w-3 h-3" /> Created tasks</>
                    )}
                    {message.operation_performed.type === 'update' && (
                      <><Edit className="w-3 h-3" /> Updated tasks</>
                    )}
                    {message.operation_performed.type === 'delete' && (
                      <><Trash2 className="w-3 h-3" /> Deleted tasks</>
                    )}
                  </div>
                )}
                
                <div className="text-xs opacity-50 mt-1">
                  {new Date(message.timestamp).toLocaleTimeString()}
                </div>
              </div>
            </div>
          ))
        )}
        
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white text-gray-800 border max-w-xs lg:max-w-md px-4 py-2 rounded-lg">
              <div className="flex items-center space-x-2">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-300 border-t-blue-600"></div>
                <span className="text-sm">Claude is thinking...</span>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>
      
      {/* Chat Input */}
      <ChatInput
        onSendMessage={handleSendMessage}
        isLoading={isLoading}
        placeholder="Tell me what you'd like to do..."
      />
    </div>
  )
})