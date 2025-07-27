const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Load environment variables
require('dotenv').config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

async function cleanupTestUsers() {
  console.log(`${colors.cyan}🧹 Cleaning up test users...${colors.reset}`);
  
  const testUserIds = ['f47ac10b-58cc-4372-a567-0e02b2c3d479', '6ba7b810-9dad-11d1-80b4-00c04fd430c8'];
  
  // Clean up multi-tenant test users
  for (const userId of testUserIds) {
    const { error } = await supabase
      .from('user_credits')
      .delete()
      .eq('user_id', userId);
    
    if (error) {
      console.log(`${colors.red}❌ Error deleting ${userId}: ${error.message}${colors.reset}`);
    } else {
      console.log(`${colors.green}✅ Deleted: ${userId}${colors.reset}`);
    }
  }
  
  // Clean up single-user mode test data
  const { error: singleUserError } = await supabase
    .from('user_credits')
    .delete()
    .is('user_id', null);
  
  if (singleUserError) {
    console.log(`${colors.red}❌ Error deleting single-user data: ${singleUserError.message}${colors.reset}`);
  } else {
    console.log(`${colors.green}✅ Deleted: single-user test data${colors.reset}`);
  }
}

async function cleanupTestEvents() {
  console.log(`\n${colors.cyan}🗑️  Cleaning up test events...${colors.reset}`);
  
  // Get test events from last 24 hours
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  
  const { data: events, error: fetchError } = await supabase
    .from('subscription_events')
    .select('id, event_type, event_data')
    .gt('created_at', yesterday)
    .or(`event_data->data->id.like.test%,event_data->data->id.like.order_single%,event_data->data->id.like.sub_payment%`);
  
  if (fetchError) {
    console.log(`${colors.red}❌ Error fetching events: ${fetchError.message}${colors.reset}`);
    return;
  }
  
  if (!events || events.length === 0) {
    console.log(`${colors.yellow}No test events found${colors.reset}`);
    return;
  }
  
  console.log(`${colors.yellow}Found ${events.length} test events${colors.reset}`);
  
  // Delete test events
  const eventIds = events.map(e => e.id);
  const { error: deleteError } = await supabase
    .from('subscription_events')
    .delete()
    .in('id', eventIds);
  
  if (deleteError) {
    console.log(`${colors.red}❌ Error deleting events: ${deleteError.message}${colors.reset}`);
  } else {
    console.log(`${colors.green}✅ Deleted ${events.length} test events${colors.reset}`);
  }
}

async function restoreFromSnapshot() {
  console.log(`\n${colors.cyan}📸 Checking for state snapshot...${colors.reset}`);
  
  const statePath = path.join(process.cwd(), 'test', '.test-state.json');
  
  if (!fs.existsSync(statePath)) {
    console.log(`${colors.yellow}No snapshot found${colors.reset}`);
    return false;
  }
  
  const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  console.log(`${colors.blue}Snapshot from: ${state.timestamp}${colors.reset}`);
  
  // Optionally restore state
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  return new Promise(resolve => {
    rl.question(`${colors.cyan}Restore from snapshot? (y/n): ${colors.reset}`, async (answer) => {
      rl.close();
      
      if (answer.toLowerCase() === 'y') {
        console.log(`${colors.cyan}Restoring state...${colors.reset}`);
        
        for (const user of state.users) {
          const { error } = await supabase
            .from('user_credits')
            .upsert(user, { onConflict: 'user_id' });
          
          if (error) {
            console.log(`${colors.red}❌ Error restoring user: ${error.message}${colors.reset}`);
          } else {
            console.log(`${colors.green}✅ Restored: ${user.user_id || 'single-user'}${colors.reset}`);
          }
        }
      }
      
      resolve(true);
    });
  });
}

async function displayStats() {
  console.log(`\n${colors.cyan}📊 Current test data statistics:${colors.reset}`);
  
  // Count test users
  const { count: userCount } = await supabase
    .from('user_credits')
    .select('*', { count: 'exact', head: true })
    .or('user_id.eq.f47ac10b-58cc-4372-a567-0e02b2c3d479,user_id.eq.6ba7b810-9dad-11d1-80b4-00c04fd430c8,user_id.is.null');
  
  // Count recent test events
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count: eventCount } = await supabase
    .from('subscription_events')
    .select('*', { count: 'exact', head: true })
    .gt('created_at', yesterday)
    .or(`event_data->data->id.like.test%,event_data->data->id.like.order_single%`);
  
  console.log(`  Test users: ${colors.yellow}${userCount || 0}${colors.reset}`);
  console.log(`  Test events (24h): ${colors.yellow}${eventCount || 0}${colors.reset}`);
}

async function main() {
  console.log(`${colors.bright}${colors.magenta}🔄 Reset Payment Test Data${colors.reset}\n`);
  
  // Display current stats
  await displayStats();
  
  // Clean up test data
  console.log(`\n${colors.bright}Cleaning up test data...${colors.reset}`);
  await cleanupTestUsers();
  await cleanupTestEvents();
  
  // Offer to restore from snapshot
  await restoreFromSnapshot();
  
  // Display final stats
  await displayStats();
  
  console.log(`\n${colors.bright}${colors.green}✅ Reset complete!${colors.reset}`);
  console.log(`\n${colors.cyan}To set up fresh test data:${colors.reset}`);
  console.log(`  ${colors.blue}npm run test:payments:setup${colors.reset}`);
}

// Run reset
main().catch(error => {
  console.error(`${colors.red}Error: ${error.message}${colors.reset}`);
  process.exit(1);
});