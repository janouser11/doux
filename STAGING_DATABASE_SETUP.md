# Staging Database Setup Instructions

## Critical Issue
Staging environment is using the production database. This needs to be fixed immediately.

## Solution Options

### Option 1: Separate Supabase Project (Recommended)
1. Create a new Supabase project specifically for staging
2. Get the new project's credentials:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_KEY`
3. Run the `database.sql` schema in the new project
4. Update Vercel Preview environment variables

### Option 2: Use Different Schema in Same Project
1. Create a staging schema in your current Supabase project:
   ```sql
   CREATE SCHEMA IF NOT EXISTS staging;
   
   -- Copy tables to staging schema
   CREATE TABLE staging.tasks (LIKE public.tasks INCLUDING ALL);
   CREATE TABLE staging.conversations (LIKE public.conversations INCLUDING ALL);
   -- etc...
   ```
2. Update your app to use schema based on environment

### Option 3: Use Row-Level Security with Tenant Isolation
1. Add a `environment` column to all tables
2. Use RLS policies to separate staging/production data

## Update Vercel Environment Variables

Once you have separate database credentials, update them in Vercel:

```bash
# Remove existing preview variables
vercel env rm NEXT_PUBLIC_SUPABASE_URL preview
vercel env rm NEXT_PUBLIC_SUPABASE_ANON_KEY preview
vercel env rm SUPABASE_SERVICE_KEY preview

# Add new staging database variables
vercel env add NEXT_PUBLIC_SUPABASE_URL preview
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY preview
vercel env add SUPABASE_SERVICE_KEY preview
```

## Temporary Workaround

Until you set up a separate database, you can add an environment indicator to your staging site to warn users:

1. Set a staging-specific environment variable:
   ```bash
   vercel env add IS_STAGING preview
   # Value: true
   ```

2. Add a warning banner in your app when `IS_STAGING` is true

## Action Items

1. **Immediate**: Add warning banner to staging site
2. **Today**: Create separate Supabase project for staging
3. **Update**: All Preview environment variables in Vercel
4. **Test**: Verify staging uses separate database
5. **Document**: Update CLAUDE.md with staging database info