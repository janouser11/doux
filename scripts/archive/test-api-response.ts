#!/usr/bin/env npx tsx

/**
 * Test what the API would return for different tenant IDs
 * Run with: npx tsx scripts/test-api-response.ts
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { resolve } from 'path';
import { TaskService } from '../src/lib/db';

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing required environment variables');
  process.exit(1);
}

async function testAPIResponse() {
  console.log('🔍 Testing API Response for Different Tenants\n');

  // Test tenant IDs we found
  const tenantIds = [
    'ac373356-71fe-4811-af07-090586a7a1bc',
    '3c53f550-0c59-46af-b053-9772358a52e5',
    '67f632aa-754c-4539-b898-e968b541178f',
    null // Test without tenant ID
  ];

  for (const tenantId of tenantIds) {
    console.log(`\n🏢 Testing tenant: ${tenantId || 'null'}`);
    console.log('─'.repeat(50));

    try {
      // Simulate what the API would return
      const result = await TaskService.getTasks(
        {
          view: 'all',
          limit: 50,
          offset: 0
        },
        tenantId || undefined
      );

      console.log(`📊 Total tasks returned: ${result.tasks.length}`);
      console.log(`📈 Total in DB for this tenant: ${result.total}`);
      
      // Group by status
      const byStatus = result.tasks.reduce((acc, task) => {
        acc[task.status] = (acc[task.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      console.log('📋 Tasks by status:');
      Object.entries(byStatus).forEach(([status, count]) => {
        console.log(`   ${status}: ${count}`);
      });

      // Show sample tasks
      const activeTasks = result.tasks.filter(t => t.status === 'inbox' || t.status === 'active');
      if (activeTasks.length > 0) {
        console.log(`\n📝 Sample active tasks (first 3):`)
        activeTasks.slice(0, 3).forEach((task, i) => {
          console.log(`   ${i + 1}. [${task.status}] ${task.title}`);
        });
      }

    } catch (error) {
      console.error(`❌ Error for tenant ${tenantId}:`, error);
    }
  }

  console.log('\n\n💡 Key Insight:');
  console.log('The API filters tasks by tenant_id. If your current session is');
  console.log('associated with a different tenant than the one that owns the tasks,');
  console.log('you won\'t see them in the UI.');
}

testAPIResponse().catch(console.error);