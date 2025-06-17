# Database Split Migration Guide

## Critical Infrastructure Change: Separate Staging and Production Databases

This guide outlines the step-by-step process to split the shared Supabase database into separate staging and production instances.

## Prerequisites

- Supabase CLI access
- Vercel CLI access  
- Admin access to current database
- Backup access to production data

## Phase 1: Create Staging Database

### 1.1 Create New Supabase Project
```bash
# Manual step: Create new Supabase project at https://supabase.com/dashboard
# Project name: doux-staging
# Region: Same as production (for consistency)
# Save the new credentials:
# - Project URL: https://[new-staging-id].supabase.co
# - Anon Key: [staging-anon-key]
# - Service Key: [staging-service-key]
```

### 1.2 Apply Schema to Staging Database
```bash
# Copy the entire content of database.sql
# Run in new staging project's SQL Editor
# This creates: tasks, conversations, feedback tables + all indexes/triggers
```

### 1.3 Export Development Data from Current Database
```sql
-- Run in current shared database to export staging/dev data
-- Export tasks with [DEV] prefix
COPY (
  SELECT * FROM tasks 
  WHERE title LIKE '%[DEV]%' 
    OR title LIKE '__test__%'
) TO '/tmp/staging_tasks.csv' WITH CSV HEADER;

-- Export related conversations
COPY (
  SELECT * FROM conversations 
  WHERE messages::text LIKE '%test_session_%'
    OR messages::text LIKE '%[DEV]%'
) TO '/tmp/staging_conversations.csv' WITH CSV HEADER;
```

### 1.4 Clean and Import Data to Staging
```sql
-- In staging database, import cleaned data
-- Remove all prefixes during import
COPY tasks (id, title, description, due_date, priority, status, created_at, updated_at, completed_at, metadata)
FROM '/tmp/staging_tasks_cleaned.csv' WITH CSV HEADER;

-- Process to remove [DEV] prefixes and __test__ prefixes from titles
UPDATE tasks SET title = REPLACE(REPLACE(title, '[DEV]', ''), '__test__', '') WHERE title LIKE '%[DEV]%' OR title LIKE '%__test__%';
```

## Phase 2: Update Environment Configuration

### 2.1 Vercel Environment Variables

**For Staging Environment (dev branch deployments):**
```bash
vercel env add NEXT_PUBLIC_SUPABASE_URL
# Value: https://[staging-project-id].supabase.co

vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY  
# Value: [staging-anon-key]

vercel env add SUPABASE_SERVICE_KEY
# Value: [staging-service-key]

# Set environment scope: Preview (for dev branch)
```

**For Production Environment (main branch deployments):**
```bash
vercel env add NEXT_PUBLIC_SUPABASE_URL
# Value: https://vtrdgiajikidmnmezgjs.supabase.co (current production)

vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
# Value: [production-anon-key] (current)

vercel env add SUPABASE_SERVICE_KEY  
# Value: [production-service-key] (current)

# Set environment scope: Production (for main branch)
```

### 2.2 Local Development Configuration
```bash
# Update .env.local to use staging database
NEXT_PUBLIC_SUPABASE_URL=https://[staging-project-id].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[staging-anon-key]
SUPABASE_SERVICE_KEY=[staging-service-key]
NODE_ENV=development
```

### 2.3 Test Environment Configuration
```bash
# Update .env.test to use staging database
NEXT_PUBLIC_SUPABASE_URL=https://[staging-project-id].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[staging-anon-key]  
SUPABASE_SERVICE_KEY=[staging-service-key]
NODE_ENV=test
```

## Phase 3: Code Deployment

### 3.1 Database Configuration Update
✅ COMPLETED: Updated `src/lib/supabase.ts` with environment validation

### 3.2 Remove Prefix Logic
```bash
# Files to update (remove [DEV] and test_ prefix logic):
# - Remove test table creation logic
# - Update test utilities to use staging database directly
# - Remove [DEV] filtering from queries
```

### 3.3 Test Configuration Update
✅ CREATED: New test setup that uses staging database directly

## Phase 4: Deployment Strategy

### 4.1 Feature Branch Testing
```bash
# Create feature branch for database split
git checkout -b feature/database-split
git push -u origin feature/database-split

# This will deploy to staging environment with new database
```

### 4.2 Staging Validation
- [ ] Verify staging deployment connects to staging database
- [ ] Test all CRUD operations work
- [ ] Verify no cross-contamination with production
- [ ] Run full test suite against staging

### 4.3 Production Deployment
```bash
# Create PR: feature/database-split → dev → main
# Production will continue using current database (no change needed)
```

## Phase 5: Verification Checklist

### 5.1 Environment Isolation
- [ ] Development/local uses staging database
- [ ] Staging deploys use staging database  
- [ ] Production deploys use production database
- [ ] Tests run against staging database only

### 5.2 Data Integrity
- [ ] Production data unchanged and isolated
- [ ] Staging has clean development data
- [ ] No test artifacts in production
- [ ] Proper connection validation working

### 5.3 Functionality Verification
- [ ] All API endpoints work in both environments
- [ ] Claude AI integration works with both databases
- [ ] Real-time features work with both databases
- [ ] Authentication works across environments

## Rollback Plan

If issues occur, rollback is simple:
1. Revert environment variables to shared database
2. Deploy previous version of supabase.ts
3. All environments will use shared database again

## Success Criteria

✅ **Complete Isolation**: Staging and production databases are completely separate
✅ **Zero Downtime**: Production continues working throughout migration  
✅ **Clean Architecture**: No prefix-based logic remaining in codebase
✅ **Environment Safety**: Clear validation prevents wrong database connections
✅ **Test Reliability**: Tests run against staging database with proper cleanup

## Next Steps After Migration

1. Monitor both databases for performance
2. Set up separate database backups
3. Consider database-specific optimizations
4. Plan for multi-tenant architecture (next phase)

## Important Notes

⚠️ **Critical**: Never run production deployments against staging database
⚠️ **Backup**: Export production data before any changes
⚠️ **Validation**: Always verify environment before database operations
⚠️ **Testing**: Extensive testing in staging before production deployment