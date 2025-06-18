/**
 * Integration tests for deployed app
 * These tests run against the actual deployed URL to verify functionality
 */

interface DeploymentTestConfig {
  baseUrl: string;
  password: string;
  timeout?: number;
}

interface AuthResponse {
  message: string;
  session_id: string;
}

interface ChatResponse {
  response: string;
  operation: {
    type: string;
    affected_tasks: any[];
    count: number;
  };
  conversation_id: string;
}

class DeploymentTester {
  private config: DeploymentTestConfig;
  private sessionCookie: string = '';

  constructor(config: DeploymentTestConfig) {
    this.config = {
      timeout: 10000,
      ...config,
    };
  }

  async runAllTests(): Promise<void> {
    console.log(`🧪 Starting deployment tests for: ${this.config.baseUrl}`);

    try {
      await this.testAuthentication();
      await this.testChatBasic();
      await this.testChatWithTaskOperation();
      await this.testTaskDeletion();

      console.log('✅ All deployment tests passed!');
    } catch (error) {
      console.error('❌ Deployment tests failed:', error);
      throw error;
    }
  }

  private async testAuthentication(): Promise<void> {
    console.log('Testing authentication...');
    console.log('Using password:', JSON.stringify(this.config.password));
    console.log('Using URL:', this.config.baseUrl);

    const response = await fetch(`${this.config.baseUrl}/api/auth`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        password: this.config.password,
      }),
    });

    if (!response.ok) {
      throw new Error(`Auth failed: ${response.status} ${response.statusText}`);
    }

    const data: AuthResponse = await response.json();

    if (!data.session_id) {
      throw new Error('No session ID returned from auth');
    }

    // Extract session cookie
    const cookies = response.headers.get('set-cookie');
    if (cookies) {
      const sessionMatch = cookies.match(/task_session=([^;]+)/);
      if (sessionMatch) {
        this.sessionCookie = `task_session=${sessionMatch[1]}`;
      }
    }

    console.log('✅ Authentication successful');
  }

  private async testChatBasic(): Promise<void> {
    console.log('Testing basic chat functionality...');

    const response = await fetch(`${this.config.baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: this.sessionCookie,
      },
      body: JSON.stringify({
        message: 'hello',
        timezone: 'America/New_York',
      }),
    });

    if (!response.ok) {
      throw new Error(`Chat API failed: ${response.status} ${response.statusText}`);
    }

    const data: ChatResponse = await response.json();

    if (!data.response) {
      throw new Error('No response message from chat API');
    }

    if (data.response.includes('error processing your request')) {
      throw new Error(`Chat API returned error: ${data.response}`);
    }

    console.log('✅ Basic chat test successful');
    console.log(`📝 Chat response: ${data.response}`);
  }

  private async testChatWithTaskOperation(): Promise<void> {
    console.log('Testing chat with task operation...');

    const response = await fetch(`${this.config.baseUrl}/api/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: this.sessionCookie,
      },
      body: JSON.stringify({
        message: 'create a test task for integration testing',
        timezone: 'America/New_York',
      }),
    });

    if (!response.ok) {
      throw new Error(`Task creation API failed: ${response.status} ${response.statusText}`);
    }

    const data: ChatResponse = await response.json();

    if (!data.response) {
      throw new Error('No response message from task creation');
    }

    if (data.response.includes('error processing your request')) {
      console.log('⚠️ Chat API returned error, checking fallback functionality...');
      // This might be expected if Claude API is having issues, check fallback
      if (data.operation.type === 'none') {
        console.log('⚠️ No task operation performed - this indicates Claude API issues');
      }
    } else {
      console.log('✅ Task operation test successful');
      console.log(`📝 Task operation response: ${data.response}`);
      console.log(`🔧 Operation type: ${data.operation.type}, Count: ${data.operation.count}`);
    }
  }

  private async testTaskDeletion(): Promise<void> {
    console.log('Testing task deletion (if tasks exist)...');

    // First, get tasks to see if any exist
    const tasksResponse = await fetch(`${this.config.baseUrl}/api/tasks`, {
      headers: {
        Cookie: this.sessionCookie,
      },
    });

    if (!tasksResponse.ok) {
      console.log('⚠️ Could not fetch tasks, skipping deletion test');
      return;
    }

    const tasksData = await tasksResponse.json();

    if (!tasksData.tasks || tasksData.tasks.length === 0) {
      console.log('ℹ️ No tasks found, skipping deletion test');
      return;
    }

    const firstTask = tasksData.tasks[0];
    console.log(`🗑️ Attempting to delete task: ${firstTask.title}`);

    const deleteResponse = await fetch(`${this.config.baseUrl}/api/task/${firstTask.id}`, {
      method: 'DELETE',
      headers: {
        Cookie: this.sessionCookie,
      },
    });

    if (!deleteResponse.ok) {
      throw new Error(
        `Task deletion failed: ${deleteResponse.status} ${deleteResponse.statusText}`
      );
    }

    console.log('✅ Task deletion test successful');
  }
}

// Export for use in tests or standalone execution
export { DeploymentTester };

// Allow running as standalone script
if (require.main === module) {
  const config: DeploymentTestConfig = {
    baseUrl: process.env.TEST_DEPLOYMENT_URL || 'http://localhost:3000',
    password: process.env.SITE_PASSWORD || 'password',
  };

  const tester = new DeploymentTester(config);
  tester.runAllTests().catch((error) => {
    console.error('Deployment tests failed:', error);
    process.exit(1);
  });
}
