'use client';

import { useState, useEffect, useRef } from 'react';
import { ChevronDown, MessageSquare, Trash2, Clock, X } from 'lucide-react';

interface Conversation {
  id: string;
  title: string | null;
  updated_at: string;
  message_count: number;
}

interface ConversationDropdownProps {
  currentConversationId: string | null;
  onSelectConversation: (conversationId: string) => void;
  onNewConversation: () => void;
  onDeleteConversation?: (conversationId: string) => void;
}

export function ConversationDropdown({
  currentConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
}: ConversationDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Detect mobile viewport
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Load conversations when dropdown opens
  useEffect(() => {
    if (isOpen) {
      loadConversations();
    }
  }, [isOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (!isMobile) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isMobile]);

  const loadConversations = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/conversations?limit=10');
      if (!response.ok) throw new Error('Failed to load conversations');

      const data = await response.json();
      setConversations(data.conversations || []);
    } catch (error) {
      console.error('Failed to load conversations:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteConversation = async (conversationId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!confirm('Are you sure you want to delete this conversation?')) return;

    try {
      const response = await fetch(`/api/conversations/${conversationId}`, {
        method: 'DELETE',
      });

      if (!response.ok) throw new Error('Failed to delete conversation');

      // Reload conversations list
      await loadConversations();

      // Call parent callback if provided
      onDeleteConversation?.(conversationId);

      // If deleting current conversation, start a new one
      if (conversationId === currentConversationId) {
        onNewConversation();
      }
    } catch (error) {
      console.error('Failed to delete conversation:', error);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${Math.floor(diffInHours)}h ago`;
    if (diffInHours < 168) return `${Math.floor(diffInHours / 24)}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 min-w-[44px] min-h-[44px] text-sm text-gray-300 hover:text-white hover:bg-gray-700 rounded-lg transition-colors whitespace-nowrap"
        aria-label="Conversations"
        title="Conversations"
      >
        <MessageSquare className="w-5 h-5 flex-shrink-0" />
        <span className="hidden md:inline whitespace-nowrap">Conversations</span>
        <ChevronDown
          className={`w-4 h-4 flex-shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''} ${isMobile ? 'hidden' : ''}`}
        />
      </button>

      {isOpen && (
        <>
          {/* Mobile backdrop */}
          {isMobile && (
            <div
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden animate-fade-in"
              onClick={() => setIsOpen(false)}
            />
          )}

          {/* Dropdown panel */}
          <div
            className={`
              ${
                isMobile
                  ? 'fixed inset-x-4 bottom-0 top-[10vh] transform transition-all duration-300 ease-out flex flex-col'
                  : 'absolute right-0 top-[calc(100%+8px)] min-w-[200px] max-w-[min(300px,calc(100vw-32px))] w-max'
              }
              bg-gray-800 border border-gray-700 ${isMobile ? 'rounded-t-2xl' : 'rounded-lg'} shadow-xl z-50
            `}
            style={isMobile ? { transform: isOpen ? 'translateY(0)' : 'translateY(100%)' } : {}}
          >
            {/* Mobile header */}
            {isMobile && (
              <div className="flex items-center justify-between p-4 border-b border-gray-700">
                <h3 className="text-lg font-medium text-white">Conversations</h3>
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition-colors"
                  aria-label="Close conversations"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            )}

            <div className={`${isMobile ? 'px-4 py-3' : 'p-3'} border-b border-gray-700`}>
              <button
                onClick={() => {
                  onNewConversation();
                  setIsOpen(false);
                }}
                className="w-full px-4 py-3 min-h-[44px] text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
              >
                New Conversation
              </button>
            </div>

            <div
              className={`${isMobile ? 'flex-1' : 'max-h-[400px]'} overflow-y-auto overflow-x-hidden`}
            >
              {isLoading ? (
                <div className="p-4 text-center text-gray-400">
                  <div className="animate-spin rounded-full h-6 w-6 border-2 border-gray-400 border-t-transparent mx-auto"></div>
                </div>
              ) : conversations.length === 0 ? (
                <div className="p-6 text-center text-gray-400 text-sm">No conversations yet</div>
              ) : (
                <div className={`${isMobile ? 'px-4 py-2' : 'p-2'} space-y-1`}>
                  {conversations.map((conv) => (
                    <div
                      key={conv.id}
                      onClick={() => {
                        onSelectConversation(conv.id);
                        setIsOpen(false);
                      }}
                      className={`
                      flex items-start gap-3 ${isMobile ? 'px-4 py-3' : 'px-3 py-2.5'} min-h-[48px] rounded-lg cursor-pointer
                      ${conv.id === currentConversationId ? 'bg-gray-700' : 'hover:bg-gray-700/50'}
                      transition-colors
                    `}
                    >
                      <MessageSquare className="w-4 h-4 text-gray-400 mt-0.5 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-sm text-white truncate"
                          title={conv.title || 'Untitled conversation'}
                        >
                          {conv.title || 'Untitled conversation'}
                        </p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-xs text-gray-400">
                            {conv.message_count} messages
                          </span>
                          <span className="text-xs text-gray-500 flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatDate(conv.updated_at)}
                          </span>
                        </div>
                      </div>
                      {onDeleteConversation && (
                        <button
                          onClick={(e) => handleDeleteConversation(conv.id, e)}
                          className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-gray-400 hover:text-red-400 hover:bg-gray-600 rounded-lg transition-colors"
                          title="Delete conversation"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
