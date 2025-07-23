#!/usr/bin/env npx tsx

/**
 * Find which tenant/user to log in as to see the tasks
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(process.cwd(), '.env.local') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

async function findCorrectTenant() {
  console.log('🔍 Finding the correct tenant to see your tasks\n');

  // Get task distribution
  const { data: tasks } = await supabase
    .from('tasks')
    .select('tenant_id, status');

  if (!tasks) return;

  // Count active tasks per tenant
  const tenantStats = tasks.reduce((acc, task) => {
    const tid = task.tenant_id || 'no-tenant';
    if (!acc[tid]) acc[tid] = { total: 0, active: 0, completed: 0 };
    acc[tid].total++;
    if (task.status === 'inbox' || task.status === 'active') acc[tid].active++;
    if (task.status === 'completed') acc[tid].completed++;
    return acc;
  }, {} as Record<string, any>);

  // Find tenant with most active tasks
  let bestTenant = { id: '', active: 0 };
  Object.entries(tenantStats).forEach(([tid, stats]: [string, any]) => {
    if (stats.active > bestTenant.active) {
      bestTenant = { id: tid, active: stats.active };
    }
  });

  console.log('📊 Active tasks by tenant:');
  Object.entries(tenantStats)
    .sort(([, a]: any, [, b]: any) => b.active - a.active)
    .forEach(([tid, stats]: [string, any]) => {
      const marker = tid === bestTenant.id ? '👉' : '  ';
      console.log(`${marker} ${tid}: ${stats.active} active tasks (${stats.total} total)`);
    });

  console.log(`\n✅ You should log in with a user from tenant: ${bestTenant.id}`);
  console.log(`   This tenant has ${bestTenant.active} active tasks that will be visible in the UI`);

  // Try to find users for this tenant in NextAuth tables
  const { data: authUsers } = await supabase
    .from('next_auth.users')
    .select('email, tenant_id')
    .eq('tenant_id', bestTenant.id)
    .limit(5);

  if (authUsers && authUsers.length > 0) {
    console.log(`\n👤 Users in this tenant:`);
    authUsers.forEach(u => {
      console.log(`   - ${u.email}`);
    });
  } else {
    console.log(`\n⚠️  Could not find users table or users for this tenant.`);
    console.log(`   You may need to check your NextAuth configuration.`);
  }

  console.log('\n🔧 Next Steps:');
  console.log('1. Log out of your current session');
  console.log('2. Log in with a user that belongs to the tenant shown above');
  console.log('3. The tasks should then appear in the UI');
}

findCorrectTenant().catch(console.error);