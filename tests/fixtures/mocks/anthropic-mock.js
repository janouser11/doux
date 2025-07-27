// Mock for @anthropic-ai/sdk
const mockCreate = jest.fn();

class MockAnthropic {
  constructor(options = {}) {
    this.apiKey = options.apiKey || 'test-key';
    this.dangerouslyAllowBrowser = options.dangerouslyAllowBrowser || false;
  }

  messages = {
    create: mockCreate.mockResolvedValue({
      id: 'msg_test123',
      type: 'message',
      role: 'assistant',
      content: [
        {
          type: 'tool_use',
          id: 'toolu_test123',
          name: 'task_operations',
          input: {
            action: 'create',
            tasks: [
              {
                title: 'Test Task',
                description: 'A test task created by mock',
                priority: 'medium',
                status: 'inbox',
              },
            ],
          },
        },
        {
          type: 'text',
          text: 'I created a test task for you.',
        },
      ],
      model: 'claude-sonnet-4-20250514',
      stop_reason: 'tool_use',
      stop_sequence: null,
      usage: {
        input_tokens: 100,
        output_tokens: 50,
      },
    }),
  };
}

MockAnthropic.mockCreate = mockCreate;

module.exports = MockAnthropic;

// Default export for ES modules
module.exports.default = MockAnthropic;
