# Doux - Personal Conversational Task Manager

A personal task management application powered by Claude AI that allows you to manage your tasks through natural language conversations.

## Features

- **Conversational Interface**: Interact with Claude AI to create, update, and manage tasks using natural language
- **Smart Task Management**: Automatic priority detection, date parsing, and context awareness
- **Today View**: Focus on today's tasks with intelligent grouping by priority and due dates
- **Real-time Updates**: Live updates when tasks change
- **Secure**: Password-protected with session management
- **Responsive**: Works great on desktop and mobile devices
- **Credit System**: Daily AI operation limits with optional Pro subscription for power users

## Tech Stack

- **Frontend**: Next.js 14, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: Supabase (PostgreSQL)
- **AI**: Claude AI (Anthropic)
- **Authentication**: Custom session-based auth
- **Payments**: LemonSqueezy integration for subscriptions
- **Deployment**: Vercel (recommended)

## Quick Start

### Prerequisites

- Node.js 18+ installed
- Supabase account
- Claude AI API key

### 1. Clone and Install

```bash
git clone <your-repo-url>
cd doux
npm install
```

### 2. Database Setup

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. Run the SQL from `database.sql` in your Supabase SQL Editor
3. Copy your Supabase URL and keys

### 3. Environment Setup

1. Copy `.env.example` to `.env.local`
2. Fill in your environment variables:

```bash
# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_KEY=your_service_key_here

# Claude AI Configuration
CLAUDE_API_KEY=sk-ant-your_api_key_here

# Security Configuration
SITE_PASSWORD=your_secure_password_here
SESSION_SECRET=your_32_character_random_string_here

# App Configuration
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and enter your site password to start using Doux!

## Usage Examples

Once authenticated, try these natural language commands:

- **Creating Tasks**:
  - "Add a task to buy groceries"
  - "Create urgent task: Call dentist tomorrow"
  - "I need to finish the project report by Friday"

- **Managing Tasks**:
  - "Mark the first task as done"
  - "Show me today's tasks"
  - "What's urgent?"
  - "Complete all grocery tasks"

- **Querying**:
  - "What do I have today?"
  - "Show me this week's tasks"
  - "What's overdue?"

## Deployment

### Vercel (Recommended)

1. Connect your GitHub repo to Vercel
2. Add environment variables in Vercel dashboard
3. Deploy!

### Environment Variables for Production

Make sure to update these for production:

```bash
NEXT_PUBLIC_APP_URL=https://your-domain.com
NODE_ENV=production
# Remove ENABLE_DEBUG_LOGS or set to false
```

## Development

### Project Structure

```
src/
├── app/                 # Next.js app router
│   ├── api/            # API routes
│   └── globals.css     # Global styles
├── components/         # React components
│   ├── auth/          # Authentication components
│   ├── chat/          # Chat interface
│   ├── tasks/         # Task management components
│   └── ui/            # Shared UI components
├── lib/               # Utility functions
│   ├── auth.ts        # Authentication logic
│   ├── claude.ts      # Claude AI integration
│   ├── db.ts          # Database operations
│   └── supabase.ts    # Supabase client
└── types/             # TypeScript type definitions
```

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run typecheck` - Run TypeScript compiler check

## Security

- Password-based authentication with session management
- Rate limiting on API endpoints
- SQL injection protection via Supabase
- XSS protection with security headers
- CSRF protection via SameSite cookies

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## Payment System

Doux includes a credit-based payment system:

- **Free Tier**: 10 AI operations per day
- **Pro Tier**: 100 AI operations per day ($9.99/month)
- **Credit Reset**: Daily at midnight UTC
- **Secure Payments**: Powered by LemonSqueezy

### Payment Documentation

- [User Guide](/docs/PAYMENT_USER_GUIDE.md) - How credits work, upgrading, and managing subscriptions
- [Developer Guide](/docs/PAYMENT_DEVELOPER_GUIDE.md) - Technical implementation and API reference
- [Operations Guide](/docs/PAYMENT_OPERATIONS.md) - System monitoring and maintenance procedures

## License

MIT License - see LICENSE file for details.

## Support

For issues and questions:
1. Check the GitHub issues
2. Review the CLAUDE.md for development guidance
3. Create a new issue with detailed information

---

Built with ❤️ using Claude AI
