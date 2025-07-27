import { ConversationService } from '@/lib/db';
import { ChatMessage } from '@/types';
import { v4 as uuidv4 } from 'uuid';

// Mock Supabase admin client
jest.mock('@/lib/supabase', () => ({
  supabaseAdmin: {
    from: jest.fn(() => ({
      insert: jest.fn(() => ({
        select: jest.fn(() => ({
          single: jest.fn(() =>
            Promise.resolve({
              data: { id: 'test-conversation-id' },
              error: null,
            })
          ),
        })),
      })),
      select: jest.fn((selectString) => {
        // For getConversation
        if (selectString === 'messages') {
          return {
            eq: jest.fn(() => ({
              eq: jest.fn(() => ({
                single: jest.fn(() =>
                  Promise.resolve({
                    data: { messages: [], message_count: 0 },
                    error: null,
                  })
                ),
              })),
            })),
          };
        }
        // For getRecentConversations
        if (selectString === 'id, title, updated_at, message_count') {
          return {
            eq: jest.fn(() => ({
              order: jest.fn(() => ({
                limit: jest.fn(() =>
                  Promise.resolve({
                    data: [],
                    error: null,
                  })
                ),
              })),
            })),
          };
        }
        // For conversationExists
        if (selectString === 'id') {
          return {
            eq: jest.fn(() => ({
              eq: jest.fn(() => ({
                single: jest.fn(() =>
                  Promise.resolve({
                    data: { id: 'test-conversation-id' },
                    error: null,
                  })
                ),
              })),
            })),
          };
        }
        // Default
        return {
          eq: jest.fn(() => ({
            eq: jest.fn(() => ({
              single: jest.fn(() =>
                Promise.resolve({
                  data: { messages: [], message_count: 0 },
                  error: null,
                })
              ),
            })),
          })),
        };
      }),
      update: jest.fn(() => ({
        eq: jest.fn(() => ({
          eq: jest.fn(() =>
            Promise.resolve({
              error: null,
            })
          ),
        })),
      })),
      delete: jest.fn(() => ({
        eq: jest.fn(() => ({
          eq: jest.fn(() =>
            Promise.resolve({
              error: null,
            })
          ),
        })),
      })),
    })),
  },
}));

describe('ConversationService', () => {
  const testTenantId = 'test-tenant-123';

  describe('createConversation', () => {
    it('should create a new conversation', async () => {
      const conversationId = await ConversationService.createConversation(testTenantId);
      expect(conversationId).toBe('test-conversation-id');
    });
  });

  describe('saveMessage', () => {
    it('should save a message to a conversation', async () => {
      const message: ChatMessage = {
        id: `msg_${uuidv4()}`,
        role: 'user',
        content: 'Test message',
        timestamp: new Date().toISOString(),
      };

      // Should not throw
      await expect(
        ConversationService.saveMessage('test-conversation-id', message, testTenantId)
      ).resolves.toBeUndefined();
    });
  });

  describe('getConversation', () => {
    it('should retrieve conversation messages', async () => {
      const messages = await ConversationService.getConversation(
        'test-conversation-id',
        testTenantId
      );
      expect(Array.isArray(messages)).toBe(true);
    });
  });

  describe('getRecentConversations', () => {
    it('should retrieve recent conversations', async () => {
      const conversations = await ConversationService.getRecentConversations(testTenantId, 10);
      expect(Array.isArray(conversations)).toBe(true);
    });
  });

  describe('conversationExists', () => {
    it('should check if a conversation exists', async () => {
      const exists = await ConversationService.conversationExists(
        'test-conversation-id',
        testTenantId
      );
      expect(typeof exists).toBe('boolean');
    });
  });
});
