'use client';

import { useState, useRef, useEffect, useCallback, memo } from 'react';
import { ChatInput } from './ChatInput';
import { ConversationDropdown } from './ConversationDropdown';
import { ChatMessage } from '@/types';
import {
  MessageCircle,
  CheckCircle,
  Edit,
  Trash2,
  Sparkles,
  RefreshCw,
  MessageSquarePlus,
  AlertCircle,
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { apiCallEvent, API_CALL_EVENT } from '@/contexts/ApiCountContext';
import { useCredits } from '@/hooks/useCredits';
import { CreditIndicator } from '@/components/ui/CreditIndicator';
import { UpgradePrompt } from '@/components/ui/UpgradePrompt';
import { useCreditStore } from '@/stores/creditStore';

interface ChatInterfaceProps {
  className?: string;
  onTaskOperation?: () => void;
}

export const ChatInterfaceWithCredits = memo(function ChatInterfaceWithCredits({
  className = '',
  onTaskOperation,
}: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Debug log for input state
  useEffect(() => {
    console.log('Input state:', { isLoading, isSending, disabled: isSending });
  }, [isLoading, isSending]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversationTitle, setConversationTitle] = useState<string | null>(null);
  const [showLimitBanner, setShowLimitBanner] = useState(false);
  const [creditWarning, setCreditWarning] = useState<string | null>(null);
  const [localShowUpgradePrompt, setLocalShowUpgradePrompt] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Credit management
  const {
    creditStatus,
    checkCredits,
    consumeCredit,
    refreshCredits,
    showUpgradePrompt,
    setShowUpgradePrompt,
  } = useCredits();

  // Debug upgrade prompt state
  useEffect(() => {
    console.log('Upgrade prompt state:', { showUpgradePrompt, localShowUpgradePrompt });
  }, [showUpgradePrompt, localShowUpgradePrompt]);

  // Sync local state with global state
  useEffect(() => {
    if (showUpgradePrompt && !localShowUpgradePrompt) {
      setLocalShowUpgradePrompt(true);
    }
  }, [showUpgradePrompt, localShowUpgradePrompt]);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Load conversation ID from session storage on mount
  useEffect(() => {
    const storedConversationId = sessionStorage.getItem('current_conversation_id');
    if (storedConversationId) {
      setConversationId(storedConversationId);
    }
  }, []);

  // Save conversation ID to session storage when it changes
  useEffect(() => {
    if (conversationId) {
      sessionStorage.setItem('current_conversation_id', conversationId);
    }
  }, [conversationId]);

  const loadConversation = useCallback(async (convId: string | null) => {
    if (!convId) {
      // New conversation
      setConversationId(null);
      setConversationTitle(null);
      setMessages([]);
      sessionStorage.removeItem('current_conversation_id');
      return;
    }

    try {
      const response = await fetch(`/api/conversations/${convId}`);
      if (!response.ok) {
        throw new Error('Failed to load conversation');
      }

      const data = await response.json();
      setMessages(data.messages || []);
      setConversationId(convId);
      setConversationTitle(data.title);
    } catch (error) {
      console.error('Failed to load conversation:', error);
    }
  }, []);

  const handleSendMessage = useCallback(
    async (messageContent: string) => {
      if (isSending || !messageContent.trim()) return;

      // Check credits before sending
      await refreshCredits(); // Ensure we have latest credit status
      const latestCreditStatus = useCreditStore.getState().creditStatus;
      console.log('Credit check:', {
        canUseAI: latestCreditStatus?.can_use_ai,
        creditsUsed: latestCreditStatus?.credits_used,
        limit: latestCreditStatus?.daily_limit,
      });

      if (!latestCreditStatus?.can_use_ai) {
        console.log('User at credit limit, showing upgrade prompt');
        console.log('Current showUpgradePrompt before setting:', showUpgradePrompt);
        // Use local state for immediate update
        setLocalShowUpgradePrompt(true);
        // Also update the store
        setShowUpgradePrompt(true);
        console.log('Called both setLocalShowUpgradePrompt and setShowUpgradePrompt');
        return;
      }

      const userMessage: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: messageContent,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);
      setIsSending(true);

      try {
        const response = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: messageContent,
            conversation_id: conversationId,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          }),
        });

        if (!response.ok) {
          // Check if it's a payment required error
          if (response.status === 402) {
            // Remove the user message since it wasn't processed
            setMessages((prev) => prev.filter((msg) => msg.id !== userMessage.id));
            setShowUpgradePrompt(true);
            return;
          }
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        // Update conversation metadata
        if (data.conversation_id) {
          setConversationId(data.conversation_id);
        }
        if (data.conversation_title) {
          setConversationTitle(data.conversation_title);
        }

        // Update credit status from response
        if (data.credit_status) {
          // Refresh credits to get latest status
          await refreshCredits();

          // Check if we're at limit now
          if (!data.credit_status.can_use_ai && creditStatus?.subscription_tier === 'free') {
            setShowLimitBanner(true);
          }

          // Show warning message if credits are low
          if (data.credit_status.warning_message) {
            setCreditWarning(data.credit_status.warning_message);
            // Auto-hide warning after 10 seconds
            setTimeout(() => setCreditWarning(null), 10000);
          }
        }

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
          // Small delay to ensure database propagation
          setTimeout(() => {
            onTaskOperation?.();
          }, 150);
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
        setIsSending(false);
      }
    },
    [isSending, onTaskOperation, conversationId, setShowUpgradePrompt, refreshCredits, creditStatus]
  );

  return (
    <div className={`flex flex-col h-full overflow-hidden ${className}`}>
      {/* Limit reached banner */}
      {showLimitBanner && creditStatus && !creditStatus.can_use_ai && (
        <UpgradePrompt
          variant="banner"
          creditsUsed={creditStatus.credits_used}
          dailyLimit={creditStatus.daily_limit}
          resetTime={creditStatus.reset_at}
          onClose={() => setShowLimitBanner(false)}
        />
      )}

      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-medium text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-400" />
              Task Assistant
            </h2>
            <p className="text-sm text-gray-400 mt-1">
              {conversationTitle
                ? conversationTitle.slice(0, 50) + (conversationTitle.length > 50 ? '...' : '')
                : 'Ask me to create, update, or find your tasks'}
            </p>
          </div>
          <div className="flex items-center gap-2 relative">
            <CreditIndicator />
            <ConversationDropdown
              currentConversationId={conversationId}
              onSelectConversation={loadConversation}
              onNewConversation={() => loadConversation(null)}
            />
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 md:px-4 pb-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-8 text-gray-400">
            <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p>Start a conversation by typing a message below</p>
          </div>
        )}

        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] md:max-w-[70%] rounded-lg px-4 py-3 ${
                message.role === 'user' ? 'bg-indigo-600 text-white' : 'bg-gray-700 text-gray-100'
              }`}
            >
              <div className="prose prose-sm prose-invert max-w-none">
                <ReactMarkdown>{message.content}</ReactMarkdown>
              </div>
              {message.operation_performed && message.operation_performed.task_ids.length > 0 && (
                <div className="mt-2 pt-2 border-t border-gray-600">
                  <p className="text-xs opacity-80 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    {message.operation_performed.type === 'create' && 'Created'}
                    {message.operation_performed.type === 'update' && 'Updated'}
                    {message.operation_performed.type === 'delete' && 'Deleted'}{' '}
                    {message.operation_performed.task_ids.length} task
                    {message.operation_performed.task_ids.length !== 1 ? 's' : ''}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-gray-700 text-gray-100 rounded-lg px-4 py-3">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span className="text-sm">Thinking...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Credit Warning Banner */}
      {creditWarning && (
        <div className="mx-4 mb-4 p-3 bg-yellow-900/20 border border-yellow-800 rounded-lg">
          <div className="flex items-center gap-2 text-yellow-400">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <p className="text-sm">{creditWarning}</p>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="mt-auto pt-4 border-t border-gray-700">
        <ChatInput onSendMessage={handleSendMessage} disabled={isSending} className="rounded-lg" />
        {creditStatus && !creditStatus.can_use_ai && (
          <p className="text-xs text-center text-red-400 mt-2">
            Daily limit reached. Upgrade to Pro or wait for reset.
          </p>
        )}
      </div>

      {/* Upgrade Prompt Modal */}
      {(localShowUpgradePrompt || showUpgradePrompt) && creditStatus && (
        <UpgradePrompt
          variant="modal"
          creditsUsed={creditStatus.credits_used}
          dailyLimit={creditStatus.daily_limit}
          resetTime={creditStatus.reset_at}
          onClose={() => {
            setLocalShowUpgradePrompt(false);
            setShowUpgradePrompt(false);
          }}
        />
      )}
    </div>
  );
});
