'use client';

import { useState, useRef, useEffect, useCallback, memo } from 'react';
import { ChatInput } from './ChatInput';
import { ChatMessage } from '@/types';
import { MessageCircle, CheckCircle, Edit, Trash2, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface ChatInterfaceProps {
  className?: string;
  onTaskOperation?: () => void;
}

export const ChatInterface = memo(function ChatInterface({
  className = '',
  onTaskOperation,
}: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleSendMessage = useCallback(
    async (messageContent: string) => {
      if (!messageContent.trim() || isLoading) return;

      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: messageContent,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);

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
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        const assistantMessage: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: data.response,
          timestamp: new Date().toISOString(),
          operation_performed: data.operation,
        };

        setMessages((prev) => [...prev, assistantMessage]);

        // Trigger task refresh only for create/update/delete operations, not queries
        if (data.operation && data.operation.count > 0 && data.operation.type !== 'query') {
          onTaskOperation?.();
        }
      } catch (error) {
        console.error('Failed to send message:', error);

        const errorMessage: ChatMessage = {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: 'Sorry, I encountered an error processing your request. Please try again.',
          timestamp: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, errorMessage]);
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, onTaskOperation]
  );

  return (
    <div className={`flex flex-col h-full overflow-hidden ${className}`}>
      {/* Header */}
      <div className="mb-4">
        <h2 className="text-base font-medium text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-400" />
          Task Assistant
        </h2>
        <p className="text-sm text-gray-400 mt-1">Ask me to create, update, or find your tasks</p>
      </div>

      {/* Messages */}
      <div
        className="flex-1 overflow-y-auto overflow-x-hidden space-y-3 mb-3"
        role="log"
        aria-label="Chat messages"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="text-center text-gray-500 py-6">
            <Sparkles className="w-16 h-16 mb-4 mx-auto text-indigo-400 animate-pulse" />
            <p className="text-base font-medium text-white mb-2 mt-6">
              Hi! I&apos;m your task assistant.
            </p>
            <p className="text-sm text-gray-400">Try saying something like:</p>
            <div className="mt-4 bg-gray-700/50 p-4 rounded-xl shadow-sm max-w-md mx-auto">
              <div className="space-y-2 text-sm text-left">
                <p className="text-gray-400 italic">&quot;Add a task to buy groceries&quot;</p>
                <p className="text-gray-400 italic">&quot;Show me today&apos;s tasks&quot;</p>
                <p className="text-gray-400 italic">&quot;Mark the first task as done&quot;</p>
                <p className="text-gray-400 italic">&quot;Create urgent task: Call dentist&quot;</p>
              </div>
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-sm lg:max-w-lg px-4 py-2 rounded-lg ${
                  message.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-700 text-gray-100 border border-gray-600'
                }`}
              >
                {message.role === 'user' ? (
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                ) : (
                  <div
                    className="text-sm prose prose-invert prose-sm max-w-none
                    prose-headings:text-gray-100 prose-headings:font-semibold prose-headings:mb-2 prose-headings:mt-3
                    prose-h1:text-lg prose-h2:text-base prose-h3:text-sm
                    prose-p:text-gray-100 prose-p:mb-2 prose-p:leading-relaxed
                    prose-strong:text-gray-100 prose-strong:font-semibold
                    prose-ul:my-2 prose-ul:ml-4 prose-li:text-gray-100 prose-li:marker:text-gray-400
                    prose-ol:my-2 prose-ol:ml-4 prose-li:text-gray-100
                    prose-code:text-gray-200 prose-code:bg-gray-800 prose-code:px-1 prose-code:rounded
                    prose-pre:bg-gray-800 prose-pre:text-gray-200 prose-pre:overflow-x-auto
                    prose-blockquote:border-l-gray-600 prose-blockquote:text-gray-300 prose-blockquote:italic
                    prose-a:text-blue-400 prose-a:no-underline hover:prose-a:text-blue-300 hover:prose-a:underline
                    prose-img:rounded-lg prose-img:shadow-sm
                    prose-hr:border-gray-600
                    prose-table:text-gray-100
                    prose-thead:border-gray-600
                    prose-tr:border-gray-600
                    prose-th:text-gray-200 prose-th:font-semibold
                    prose-td:text-gray-100
                    first:prose-headings:mt-0
                  "
                  >
                    <ReactMarkdown>{message.content}</ReactMarkdown>
                  </div>
                )}

                {message.operation_performed && (
                  <div className="mt-2 pt-2 border-t border-gray-600 text-xs opacity-75 flex items-center gap-1">
                    {message.operation_performed.type === 'create' && (
                      <>
                        <CheckCircle className="w-3 h-3" /> Created tasks
                      </>
                    )}
                    {message.operation_performed.type === 'update' && (
                      <>
                        <Edit className="w-3 h-3" /> Updated tasks
                      </>
                    )}
                    {message.operation_performed.type === 'delete' && (
                      <>
                        <Trash2 className="w-3 h-3" /> Deleted tasks
                      </>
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
            <div className="bg-gray-700 text-gray-100 border border-gray-600 max-w-sm lg:max-w-lg px-4 py-2 rounded-lg">
              <div className="flex items-center space-x-2">
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-300 border-t-blue-600"></div>
                <span className="text-sm">Claude is thinking...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Chat Input - Fixed at bottom with subtle border */}
      <div className="border-t border-gray-700/50 pt-2">
        <ChatInput
          onSendMessage={handleSendMessage}
          isLoading={isLoading}
          placeholder="Tell me what you'd like to do..."
        />
      </div>
    </div>
  );
});
