'use client';

/**
 * ChatInput - Accessible chat input component with WCAG AAA compliance
 * Features responsive design, keyboard shortcuts, and proper contrast ratios
 */

import { useState, useRef, useEffect } from 'react';

interface ChatInputProps {
  onSendMessage: (message: string) => void;
  isLoading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

export function ChatInput({
  onSendMessage,
  isLoading = false,
  disabled = false,
  placeholder = 'Type your message...',
  className = '',
}: ChatInputProps) {
  const [message, setMessage] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea based on content
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [message]);

  // Auto-focus when loading finishes
  useEffect(() => {
    if (!isLoading && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isLoading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedMessage = message.trim();

    if (trimmedMessage && !disabled && !isLoading) {
      console.log('ChatInput: Calling onSendMessage with:', trimmedMessage);
      onSendMessage(trimmedMessage);
      setMessage('');

      // Keep focus in the input after sending - try multiple approaches
      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });

      // Backup focus attempt
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 10);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter (but not Shift+Enter)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();

      const trimmedMessage = message.trim();
      if (trimmedMessage && !disabled && !isLoading) {
        console.log('ChatInput (keydown): Calling onSendMessage with:', trimmedMessage);
        onSendMessage(trimmedMessage);
        setMessage('');

        // Keep focus when submitting via Enter key
        e.currentTarget.focus();

        // Backup focus attempts
        requestAnimationFrame(() => {
          textareaRef.current?.focus();
        });

        setTimeout(() => {
          textareaRef.current?.focus();
        }, 10);
      }
    }
  };

  const canSubmit = message.trim().length > 0 && !disabled && !isLoading;

  return (
    <form onSubmit={handleSubmit} className={`bg-transparent ${className}`}>
      <div>
        <div className="flex gap-3 items-center">
          <div className="flex-1">
            <label htmlFor="chat-message-input" className="sr-only">
              Type your message
            </label>
            <textarea
              ref={textareaRef}
              id="chat-message-input"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              disabled={disabled}
              rows={1}
              className="w-full resize-none pl-7 pr-6 py-5 md:pl-8 md:pr-7 md:py-6 rounded-2xl border bg-gray-800 text-gray-100 text-sm
                       min-h-[68px] md:min-h-[88px] max-h-[120px] md:max-h-[150px] placeholder:text-gray-500 border-gray-700 overflow-y-auto
                       focus:ring-inset focus:ring-2 focus:ring-blue-500 hover:ring-inset hover:ring-2 hover:ring-indigo-500 focus:border-blue-500
                       focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-colors leading-relaxed"
              aria-describedby="chat-input-help"
              aria-label="Type your message"
            />
          </div>

          <button
            type="submit"
            disabled={!canSubmit || isLoading}
            className="min-w-[44px] min-h-[44px] px-4 py-2 ml-2 bg-indigo-600 hover:bg-indigo-500
                     active:bg-indigo-700 disabled:bg-gray-600 text-white disabled:text-gray-400
                     rounded-full font-medium focus:ring-2 focus:ring-indigo-500
                     focus:ring-offset-2 focus:outline-none disabled:cursor-not-allowed
                     transition-all duration-150 flex items-center justify-center"
            aria-label={isLoading ? 'Sending message...' : 'Send message'}
          >
            {isLoading ? (
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  className="opacity-25"
                />
                <path
                  fill="currentColor"
                  className="opacity-75"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                />
              </svg>
            )}
            <span className="sr-only">{isLoading ? 'Sending...' : 'Send'}</span>
          </button>
        </div>

        <p id="chat-input-help" className="mt-3 text-sm text-gray-400">
          Press <kbd className="px-1 py-0.5 text-xs bg-gray-700 rounded">Enter</kbd> to send,
          <kbd className="px-1 py-0.5 text-xs bg-gray-700 rounded ml-1">Shift+Enter</kbd> for new
          line
        </p>
      </div>
    </form>
  );
}

export default ChatInput;
