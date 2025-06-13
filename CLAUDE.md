# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Doux is a personal conversational task manager built with Next.js, Supabase, and Claude AI. Users interact with Claude through natural language to manage their tasks.

## Development Commands

**Setup:**
```bash
npm install
cp .env.example .env.local  # Then fill in your environment variables
```

**Development:**
```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run typecheck    # Run TypeScript compiler check
```

**Database:**
- Run `database.sql` in your Supabase SQL Editor to set up the schema
- Supabase handles migrations and real-time subscriptions

## Architecture Overview

### Tech Stack
- **Frontend**: Next.js 14 App Router, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes with custom authentication
- **Database**: Supabase (PostgreSQL) with real-time features
- **AI**: Claude AI (Anthropic) for natural language processing
- **Auth**: Custom session-based authentication with rate limiting

### Key Components

**API Routes** (`src/app/api/`):
- `/auth` - Password authentication and session management
- `/chat` - Claude AI integration for natural language task processing
- `/tasks` - CRUD operations for tasks
- `/task/[id]` - Individual task operations
- `/task/[id]/quick-update` - Fast status/priority updates
- `/summary` - Task statistics and productivity metrics

**Core Components** (`src/components/`):
- `TodayView` - Main dashboard showing today's tasks
- `TaskCard` - Individual task display with quick actions
- `TaskList` - Grouped task display (overdue, urgent, high, normal, completed)
- `ChatInterface` - Natural language task management interface
- `AuthForm` - Password authentication

**Library Functions** (`src/lib/`):
- `claude.ts` - Claude AI integration with fallback parsing
- `db.ts` - Database operations using Supabase client
- `auth.ts` - Session management and rate limiting
- `supabase.ts` - Database client configuration

### Database Schema

**Tasks Table:**
- Stores all task data with metadata in JSONB format
- Automatic timestamps and completion tracking
- Indexed for performance on common queries

**Conversations Table:**
- Stores chat history as JSONB arrays
- Tracks task operations performed in each message

### Authentication Flow
1. Password validation against `SITE_PASSWORD` environment variable
2. Session creation with SHA256 hash and timestamp
3. HTTP-only cookie with 24-hour expiry
4. Middleware protection for all API routes except `/auth`
5. Rate limiting: 5 login attempts per hour, 100 API requests per minute

### Claude AI Integration
- Processes natural language into structured task operations
- Uses function calling with `task_operations` tool
- Fallback to basic keyword parsing if Claude API fails
- Context includes recent tasks and user patterns
- Handles create, update, delete, query, and bulk operations

## Environment Variables Required

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://[project].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[key]
SUPABASE_SERVICE_KEY=[key]

# Claude AI
CLAUDE_API_KEY=sk-ant-[key]

# Security
SITE_PASSWORD=[12+ character password]
SESSION_SECRET=[32 character random string]

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

## Development Workflow

1. **Database First**: Set up Supabase and run `database.sql`
2. **Environment**: Copy `.env.example` to `.env.local` and fill values
3. **Local Development**: `npm run dev` and test with sample tasks
4. **API Testing**: Use the chat interface to test Claude integration
5. **Type Safety**: Run `npm run typecheck` before commits
6. **Production**: Deploy to Vercel with environment variables

## Common Tasks

**Adding New Task Fields:**
1. Update database schema in `database.sql`
2. Update TypeScript types in `src/types/index.ts`
3. Modify `TaskService` methods in `src/lib/db.ts`
4. Update UI components as needed

**Modifying Claude Behavior:**
1. Edit system prompt template in `src/lib/claude.ts`
2. Update function schema for `task_operations`
3. Test with various natural language inputs

**Adding New API Endpoints:**
1. Create route file in `src/app/api/`
2. Add authentication middleware check
3. Implement rate limiting if needed
4. Add TypeScript types for request/response

## Performance Considerations

- Database queries are optimized with indexes
- Claude API responses cached for 5 minutes on identical queries
- Real-time updates via Supabase subscriptions
- Optimistic UI updates for better responsiveness

## Security Notes

- All API routes protected except `/auth`
- Rate limiting prevents abuse
- Passwords hashed with SHA256 + timestamp
- Security headers set via middleware
- SQL injection prevented by Supabase parameterized queries
