# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## ⚠️ IMPORTANT REMINDERS

**Git Commit Messages**: 
- DO NOT include "Co-Authored-By: Claude" or any co-authoring credits in commit messages
- Use clean, standard git attribution with only the human developer as author
- Do not include "🤖 Generated with [Claude Code]" or similar markers
- Keep commit messages professional and concise

**Branch Management**:
- **AUTOMATED PROTECTION**: Git hooks prevent direct pushes to `main` branch
- ONLY use `dev` and `main` branches (no staging branch exists)
- Always create feature branches from `dev`, not `main`
- Use PRs for merging: feature → dev → main
- **ENFORCED**: Direct pushes to `main` are blocked by pre-push hooks
- **NEVER DELETE**: Do not delete `dev` or `main` branches under any circumstances
- Emergency hotfixes: Use `git push --no-verify` (NOT RECOMMENDED)
- **AUTO-SETUP**: Run `npm run git:setup` to configure branch protection

**CI/CD Pipeline**: 
- Single workflow in `.github/workflows/ci.yml` enforces proper test → build → deploy order
- Tests must pass before any deployment occurs
- No duplicate workflows (removed problematic `auto-version.yml`)
- All changes must go through: dev → PR → main (after CI passes)

## Database Maintenance (January 2025)

**Status**: All database security and performance issues resolved ✅

### Security Hardening Applied
- Database functions secured with `SET search_path = ''`
- Row Level Security enabled on all public tables
- RLS policies optimized for performance
- SECURITY DEFINER views removed/fixed

### Performance Optimizations Applied  
- Foreign key indexes added where missing
- Unused indexes removed (19 indexes cleaned up)
- RLS policies use `(SELECT auth.uid())` pattern for efficiency
- Overlapping policies consolidated

### Maintenance Files
- `migrations/database-maintenance-2025.sql` - Complete migration script
- `DATABASE_MAINTENANCE_SUMMARY.md` - Detailed summary
- `database-updates.patch` - Instructions for updating database.sql
- Updated `database.sql` includes all optimizations

### Database Linter Results
- **Before**: 2 errors, 30+ warnings
- **After**: 0 errors, 0 warnings ✅

### Future Deployments
All new Supabase environments will automatically include these optimizations when `database.sql` is applied.

## Project Overview

Doux is a personal conversational task manager built with Next.js, Supabase, and Claude AI. Users interact with Claude through natural language to manage their tasks.

## Development Commands

**Setup:**

```bash
npm install
cp .env.example .env.local  # Then fill in your environment variables
cp .env.example .env.test   # Then fill in test environment variables
```

**Development:**

```bash
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint
npm run typecheck    # Run TypeScript compiler check
```

**Testing:**

```bash
npm run test         # Run unit tests in watch mode
npm run test:ci      # Run tests with coverage for CI
npm run test:e2e     # Run end-to-end tests
npm run dev:test     # Start test server on port 3001
```

**Deployment:**

```bash
npm run deploy       # Automated deployment: dev → CI/CD → main → production
```

**Deployment URLs:**
- **Production**: https://doux.today (deployed from main branch via manual workflow)
- **Staging/Preview**: https://doux-staging.vercel.app (auto-deployed from main branch)
- **PR Previews**: Auto-generated URLs for each pull request

**IMPORTANT**: The staging alias `doux-staging.vercel.app` is automatically set in the CI pipeline when deploying to main branch. This is configured in `.github/workflows/ci.yml` (line 311). DO NOT modify or remove this alias configuration.

**Git Workflow:**

```bash
npm run git:setup           # Initial setup of branch protection and hooks
npm run git:start-feature   # Start new feature branch from dev
npm run git:finish-feature  # Merge feature branch to dev
npm run git:create-pr       # Create PR from dev to main
npm run git:sync            # Sync dev branch with main
npm run git:status          # Show workflow status and available commands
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
- **Testing**: Jest + React Testing Library + Playwright + MSW

### Key Components

**API Routes** (`src/app/api/`):

- `/auth` - Password authentication and session management
- `/chat` - Claude AI integration for natural language task processing
- `/tasks` - CRUD operations for tasks
- `/task/[id]` - Individual task operations
- `/task/[id]/quick-update` - Fast status/priority updates
- `/summary` - Task statistics and productivity metrics

**Core Components** (`src/components/`):

- `AppLayout` - Responsive chat-first layout with mobile tab navigation
- `TodayView` - Task dashboard (sidebar on desktop, full-screen on mobile)
- `TaskCard` - Individual task display with quick actions
- `TaskList` - Grouped task display (overdue, urgent, high, normal, completed)
- `ChatInterface` - Natural language task management interface (primary UI)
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
- **Safety limits**: Max 10 API calls per test run to prevent credit consumption

### OAuth Authentication

- **Google OAuth Client**: Single client supports both production and staging
- **Client ID**: `783838980025-cpellr9ho354tgivu29qqbua3r5fsrrf.apps.googleusercontent.com`
- **Authorized Origins**: 
  - Production: `https://doux.today`
  - Staging: `https://doux-staging.vercel.app`
- **Redirect URIs**:
  - Production: `https://doux.today/api/auth/callback/google`
  - Staging: `https://doux-staging.vercel.app/api/auth/callback/google`
- **Environment Variables**: All OAuth credentials configured in both Production and Preview environments on Vercel
- **IMPORTANT**: The staging URL must be added to Google Cloud Console OAuth client configuration

## Testing Strategy

### Test Infrastructure

- **Unit Tests**: Jest + React Testing Library for components and utilities
- **Integration Tests**: Playwright for full CRUD workflows
- **API Mocking**: MSW (Mock Service Worker) for reliable testing
- **Safety Mechanisms**: Request counting to prevent API credit abuse

### Test Data Isolation

**Isolation Strategy:**

- **Test Prefixes**: Tasks: `__test__[timestamp]_[title]`, Sessions: `test_session_[hash]`
- **Database**: Same Supabase project with logical separation via prefixes
- **Lifecycle**: Setup clears orphaned data, execution uses prefixes, teardown bulk deletes
- **Protection**: RLS policies hide test data, visual indicators, 24-hour auto-cleanup

### Test File Structure

```
src/
├── __tests__/          # Unit tests
│   ├── components/     # Component tests
│   ├── api/           # API route tests
│   └── lib/           # Library function tests
├── test/              # Test utilities
│   ├── mocks/         # MSW handlers
│   ├── fixtures/      # Test data
│   └── utils/         # Test helpers
e2e/                   # End-to-end tests
├── auth.spec.ts
├── task-crud.spec.ts
└── chat-integration.spec.ts
```

### Testing Requirements

- **Coverage**: >80% for new components
- **API Safety**: Max 10 Claude API calls per test run
- **CRUD Testing**: Create → Read → Update → Delete sequence (cleanup last)
- **Accessibility**: WCAG AAA compliance testing for all interactive elements

## Architecture Specifications

### Layout Component Integration

**Component Hierarchy:**

```
app/layout.tsx (Server Component)
├── Metadata handling, font loading, global styles
└── {children}
    └── AppLayout.tsx (Client Component)
        ├── Header
        ├── Navigation (mobile only)
        ├── Content wrapper
        └── {page-specific content}
```

**Responsibility Boundaries:**

- **app/layout.tsx**: Server-side metadata, fonts, HTML structure
- **components/AppLayout.tsx**: Client-side navigation, responsive layout, mobile tabs
- **Page Components**: Data fetching, content rendering, SEO metadata

### Mobile Navigation Architecture

**URL Structure:**

- `/` - Primary route (chat interface, default)
- `/tasks` - Dedicated tasks view for mobile/tablet
- Desktop (1024px+): Single route with split view, `/tasks` redirects

**Route Behavior by Device:**

- **Mobile (0-767px)**: Separate routes with bottom tab navigation
- **Tablet (768-1023px)**: Separate routes with enhanced spacing
- **Desktop (1024px+)**: Split view on `/` route only

### Responsive Design System

**Breakpoint Strategy:**

- **Mobile**: 0-767px (base styles, no prefix)
- **Tablet**: 768-1023px (`md:` prefix)
- **Desktop**: 1024px+ (`lg:` prefix)
- **Wide Desktop**: 1280px+ (`xl:` prefix)

**Layout Behavior:**

- **Mobile**: Single column, bottom tabs, fixed chat input, 44px touch targets
- **Tablet**: Single column with padding, larger touch targets
- **Desktop**: Two-column split (60/40), sidebar scrolls independently
- **Max content width**: 1280px

### Chat Input Positioning

**Mobile/Tablet**: `position: fixed` to viewport bottom with safe area padding
**Desktop**: `position: sticky` within chat container, bottom of chat column
**Mobile Keyboard**: Visual viewport API for iOS, window resize for Android

### Styling Specifications

**Text Contrast (WCAG AAA):**

- **Light Mode**: Gray 900 text, Gray 600 placeholder (12.6:1 ratio)
- **Dark Mode**: Gray 100 text, Gray 400 placeholder (12.6:1 ratio)

**Focus States:**

- Ring width: 2px, Blue 500/400 color, 2px offset
- Logical tab order, focus trap in modals

**Component Classes:**

- **Chat Input**: `min-h-[80px] md:min-h-[100px]`, `px-4 py-3 md:px-5 md:py-4`
- **Task Cards**: `p-3 md:p-4`, `min-h-[44px]` touch targets
- **Navigation Tabs**: `h-12 md:h-14`, `border-b-2` active indicator

## Environment Variables Required

```bash
# Development (.env.local) - Multi-Tenant with Google OAuth
NEXT_PUBLIC_SUPABASE_URL=https://[project].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[key]
SUPABASE_SERVICE_KEY=[key]
CLAUDE_API_KEY=sk-ant-[key]
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development

# NextAuth.js OAuth Configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=[32+ character random string]
GOOGLE_CLIENT_ID=[google-oauth-client-id]
GOOGLE_CLIENT_SECRET=[google-oauth-client-secret]

# Testing (.env.test)
NEXT_PUBLIC_SUPABASE_URL=https://test.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=test-anon-key
SUPABASE_SERVICE_KEY=test-service-key
CLAUDE_API_KEY=test-claude-key
NODE_ENV=test
TEST_MODE=true
MAX_TEST_API_CALLS=10

# NextAuth.js Testing
NEXTAUTH_URL=http://localhost:3001
NEXTAUTH_SECRET=test-nextauth-secret-32-chars-long
GOOGLE_CLIENT_ID=test-google-client-id
GOOGLE_CLIENT_SECRET=test-google-client-secret
```

## Development Workflow

### Automated CI/CD Pipeline

**Quality Gates System:**
- **Critical Jobs**: Test Suite + Build Application (must pass for any deployment)
- **Non-Critical Jobs**: Security, Performance, Accessibility (warnings only)
- **Deployment Blocking**: Failed critical jobs prevent all deployments
- **Branch Protection**: Main branch requires all status checks to pass

**Pipeline Jobs:**
1. **Test Suite** - Unit tests, integration tests, coverage reporting
2. **Build Application** - Next.js build with environment validation
3. **Security Scan** - npm audit for vulnerabilities  
4. **Performance Tests** - Bundle size analysis and optimization checks
5. **Accessibility Tests** - WCAG compliance validation
6. **Version Validation** - Smart versioning system
7. **Notification** - Job status aggregation and deployment gate control

### Git Branch Strategy

**Simplified Two-Branch Workflow:**
```
main ──────────► Production (doux.today) [STRICT QUALITY GATES]
↑ PR + ALL CHECKS PASS
dev ──────────► Preview Environment [BASIC QUALITY GATES]  
↑ Feature PRs
feature/* ────► Local Development
```

**Branches:**
- `main` - Production branch, auto-deploys to doux.today (strict requirements)
- `dev` - Development branch, auto-deploys to preview environment (basic requirements)  
- Feature branches: `feature/feature-name` for new features

**Workflow:**
1. Create feature branch from `dev`: `git checkout -b feature/my-feature`
2. Develop and test locally with pre-commit checks
3. Create PR to merge feature → `dev` (triggers preview deployment)
4. Test on preview environment
5. Create PR to merge `dev` → `main` (triggers production deployment if ALL checks pass)

### Automated Development Process

**Pre-Commit Validation:**
```bash
# Automatically runs before each commit
npm run typecheck  # TypeScript validation
npm run lint       # ESLint code quality
npm run test:ci    # Unit test suite
npm run build      # Build verification
```

**Development Branch (dev) Pipeline:**
- ✅ Test Suite must pass
- ✅ Build Application must pass  
- ⚠️ Security/Performance warnings allowed
- 🚀 Auto-deploy to preview environment

**Production Branch (main) Pipeline:**
- ✅ ALL jobs must pass (no exceptions)
- ✅ Version bump and release tagging
- ✅ Full deployment verification
- 🚀 Auto-deploy to production (doux.today)

**Failure Handling:**
- Build failures block ALL deployments immediately
- Test failures prevent progression to build stage
- Security issues generate warnings but don't block dev deployments
- Performance regressions trigger alerts but allow deployment

### Pipeline Monitoring & Auto-Fix

**Real-time Status Tracking:**
```bash
# Monitor current pipeline status
gh run list --limit 1 --json status,conclusion,workflowName

# Watch specific workflow run
gh run watch <run-id>

# View failed job logs
gh run view <run-id> --log-failed
```

**Common Build Failures & Auto-Fixes:**

1. **Environment Variable Issues:**
   - Problem: Empty/missing environment variables causing `Invalid URL` errors
   - Fix: Automatic fallback to `.env.production` placeholder values
   - Implementation: Build job validates and provides safe defaults

2. **Type Checking Failures:**
   - Problem: TypeScript compilation errors
   - Auto-Fix: Pre-commit hooks catch issues locally
   - Escalation: Detailed error reporting with file/line references

3. **Test Suite Failures:**
   - Problem: Unit test failures due to API changes
   - Monitoring: Coverage tracking and test result reporting
   - Auto-Fix: MSW mock updates and test isolation improvements

4. **Security Vulnerabilities:**
   - Problem: npm audit findings above threshold
   - Auto-Fix: Automated dependency updates (low/medium severity)
   - Escalation: Manual review required for high/critical issues

**Pipeline Health Metrics:**
- ✅ Build success rate tracking
- ⏱️ Average build time monitoring  
- 🔄 Auto-retry logic for transient failures
- 📊 Quality gate effectiveness reporting

### TDD Approach

1. **Write Tests First**: Create failing tests for new features
2. **Implement Minimum**: Write just enough code to pass tests
3. **Refactor**: Improve code while keeping tests green
4. **Safety Checks**: Ensure API usage stays within limits

### Standard Workflow

1. **Initial Setup**: Run `npm run git:setup` to configure branch protection
2. **Database Setup**: Set up Supabase and run `database.sql`
3. **Environment**: Copy `.env.example` to both `.env.local` and `.env.test`
4. **Start Feature**: `npm run git:start-feature my-feature-name`
5. **Development**: Make changes, commit to feature branch
6. **Finish Feature**: `npm run git:finish-feature` (merges to dev)
7. **Testing**: Run `npm run test:ci` and `npm run test:e2e`
8. **Type Safety**: Run `npm run typecheck` before PR
9. **Create PR**: `npm run git:create-pr` (dev → main)
10. **Production**: Merge PR to deploy to production

## Common Tasks

### Adding New Task Fields

1. Update database schema in `database.sql`
2. **Write tests first** for new field handling
3. Update TypeScript types in `src/types/index.ts`
4. Modify `TaskService` methods in `src/lib/db.ts`
5. Update UI components with tests
6. Run test suite to verify changes

### Modifying Claude Behavior

1. **Write integration tests** for new behavior
2. Edit system prompt template in `src/lib/claude.ts`
3. Update function schema for `task_operations`
4. Test with various natural language inputs
5. Verify API usage stays within safety limits

### Adding New API Endpoints

1. **Write API tests first** using MSW mocks
2. Create route file in `src/app/api/`
3. Add authentication middleware check
4. Implement rate limiting if needed
5. Add TypeScript types for request/response
6. Update integration tests

### UI Component Updates

1. **Write accessibility tests** for interactive elements
2. **Write unit tests** for component behavior
3. Implement component changes
4. Verify WCAG AA compliance
5. Test responsive behavior on mobile/desktop
6. Update visual regression tests if needed

## Performance Considerations

- Database queries optimized with indexes
- Claude API responses cached for 5 minutes on identical queries
- Real-time updates via Supabase subscriptions
- Optimistic UI updates for better responsiveness
- **API rate limiting** to prevent credit exhaustion during development

## Security Notes

- All API routes protected except `/auth`
- Rate limiting prevents abuse
- Passwords hashed with SHA256 + timestamp
- Security headers set via middleware
- SQL injection prevented by Supabase parameterized queries
- **Test isolation**: Separate database and API keys for testing

## Testing Safety Mechanisms

### API Usage Limits

- **Claude API**: Maximum 10 calls per test run
- **Request Counter**: Automatically tracks and enforces limits
- **Test Cleanup**: Always delete test data (CRUD tests end with delete)
- **Fail Fast**: Tests abort if limits exceeded

### Test Data Management

- All test tasks prefixed with `[TEST]` for easy identification
- Automatic cleanup in `afterEach` hooks
- Separate test database to prevent data pollution
- Mock responses for unit tests to avoid real API calls

## Success Criteria

- **Accessibility**: All interactive elements meet WCAG AA standards
- **Test Coverage**: >80% code coverage for new components (currently ~11% overall)
- **API Safety**: No test run exceeds 10 Claude API calls
- **Performance**: Chat input responds in <100ms
- **Mobile UX**: Touch targets ≥44x44px, smooth tab transitions
- **Stability**: All tests pass consistently in CI/CD

## Quick Reference

### Git Workflow Commands
```bash
# Setup (run once)
npm run git:setup

# Feature development
npm run git:start-feature my-feature    # Start new feature
# ... make changes and commit ...
npm run git:finish-feature              # Merge to dev

# Create PR and deploy
npm run git:create-pr                   # Create dev → main PR
# ... merge PR on GitHub for production deployment ...

# Maintenance
npm run git:sync                        # Sync dev with main
npm run git:status                      # Check workflow status
```

### Development Commands
```bash
# Run tests
npm run test:ci      # All tests with coverage
npm run typecheck    # TypeScript checks
npm run lint         # ESLint

# Local development
npm run dev          # Start development server
```

### Troubleshooting Git Workflow

**"Direct push to main blocked" error:**
- Expected behavior - hooks are working correctly
- Use `npm run git:create-pr` instead
- Emergency only: `git push --no-verify`

**Git hooks not working:**
- Re-run: `npm run git:setup`
- Check: `.git/hooks/pre-push` exists and is executable
- Manual copy: `cp .githooks/pre-push .git/hooks/pre-push`

**Feature branch conflicts:**
- Sync first: `npm run git:sync`
- Then start feature: `npm run git:start-feature`
- Or manually: `git checkout dev && git pull && git merge origin/main`

## 🚧 FUTURE FEATURE: Multi-Tenant Architecture

**Status**: Planned for implementation after current UI/testing phase
**Breaking Change**: Will require data migration (existing data will be wiped)

[Paste the entire Opus specification here]

## Deployment Configuration

### Environment Setup

**Production (`main` branch):**
- Auto-deploys to: `https://doux.today`
- Environment variables configured in Vercel dashboard
- Uses production Supabase project
- Real Claude API integration

**Preview (`dev` branch):**  
- Auto-deploys to: Preview URL (configured in Vercel)
- Uses same environment variables as production
- Shared Supabase project with environment isolation
- Real Claude API with rate limiting

**Development (local):**
- Runs on `http://localhost:3000`
- Uses `.env.local` configuration
- Shared Supabase project with test prefixes
- Claude API with safety limits

### Environment Isolation

Since preview and production share the same database:

1. **Task Prefixes**: Development tasks use `[DEV]` prefix
2. **Session Isolation**: Different session cookies by domain
3. **Rate Limiting**: Separate rate limit buckets by environment
4. **API Safety**: Test mode limits Claude API calls

### Deployment Commands

```bash
# Deploy to preview (dev branch)
git checkout dev
git merge feature/my-feature  # or develop directly on dev
git push

# Deploy to production (via PR)
# Create PR from dev → main
# Review and merge PR to deploy to production
```

## Implementation Priority

1. ✅ Current: UI improvements + testing infrastructure
2. 🔄 Next: Multi-tenant with Google OAuth + credit protection  
3. 📋 Future: Analytics dashboard, billing integration
