import { createClient } from '@supabase/supabase-js';
import { Task } from '../src/types';

// Production data from CSV
const prodTasks = [
  {
    id: "0a891c35-101e-4818-8432-5842f27a6ba2",
    tenant_id: "28392078-658f-4ba9-9824-737a42fd11a6",
    title: "Wire up AutoGen debater between multiple LLMS",
    description: "Set up AutoGen framework to enable debate functionality between multiple large language models",
    status: "inbox",
    priority: "medium",
    due_date: null,
    completed_at: null,
    created_at: "2025-07-01 18:42:43.358457+00",
    updated_at: "2025-07-01 18:42:43.358457+00",
    metadata: {}
  },
  {
    id: "ce9babd1-4edf-4051-860f-28da0d624b75",
    tenant_id: "28392078-658f-4ba9-9824-737a42fd11a6",
    title: "Test task",
    description: "This is a test task to verify the system is working properly",
    status: "inbox",
    priority: "medium",
    due_date: null,
    completed_at: null,
    created_at: "2025-06-30 23:50:58.364481+00",
    updated_at: "2025-06-30 23:50:58.364481+00",
    metadata: {}
  },
  // Add all other tasks here for brevity, I'll focus on key ones
  {
    id: "cbdcb7ee-26b6-48fc-a957-c721d36b1d37",
    tenant_id: "28392078-658f-4ba9-9824-737a42fd11a6",
    title: "Email leasing office about 60 day notice",
    description: "Send 60 day notice email to leasing office",
    status: "inbox",
    priority: "urgent",
    due_date: "2025-06-27 23:59:59+00",
    completed_at: null,
    created_at: "2025-06-27 18:05:25.744056+00",
    updated_at: "2025-06-27 18:05:25.744056+00",
    metadata: {}
  },
  {
    id: "0a567dd2-a19b-4bc3-b7f0-3fae0a242ff4",
    tenant_id: "28392078-658f-4ba9-9824-737a42fd11a6",
    title: "Set up Monarch and link accounts",
    description: "Configure Monarch financial management tool and connect all accounts",
    status: "inbox",
    priority: "high",
    due_date: "2025-07-02 23:59:59+00",
    completed_at: null,
    created_at: "2025-06-25 17:14:01.643459+00",
    updated_at: "2025-06-25 17:14:01.643459+00",
    metadata: {}
  },
  {
    id: "9b89a596-e449-4f75-b746-51c9c68cd282",
    tenant_id: "28392078-658f-4ba9-9824-737a42fd11a6",
    title: "Rebalance portfolio",
    description: "Review and rebalance investment portfolio",
    status: "active",
    priority: "high",
    due_date: null,
    completed_at: null,
    created_at: "2025-06-30 14:47:39.797905+00",
    updated_at: "2025-06-30 14:47:39.797905+00",
    metadata: {}
  },
  {
    id: "f82b5c0d-8bed-4df1-b421-9cc55b00b7f1",
    tenant_id: "28392078-658f-4ba9-9824-737a42fd11a6",
    title: "GSA work",
    description: "Complete GSA-related work tasks",
    status: "active",
    priority: "high",
    due_date: null,
    completed_at: null,
    created_at: "2025-06-30 14:47:39.71693+00",
    updated_at: "2025-06-30 14:47:39.71693+00",
    metadata: {}
  }
];

async function debugTaskQueries() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_KEY!
  );

  console.log('Testing getTasks query with production data...\n');

  // First, let's see what the basic query returns
  const { data: allTasks, error: allError } = await supabase
    .from('tasks')
    .select('*')
    .eq('tenant_id', '28392078-658f-4ba9-9824-737a42fd11a6')
    .order('created_at', { ascending: false });

  console.log(`Total tasks in DB: ${allTasks?.length || 0}`);

  // Now test the today view query
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startOfToday = today.toISOString();
  
  today.setHours(23, 59, 59, 999);
  const endOfToday = today.toISOString();

  console.log(`\nToday's date range: ${startOfToday} to ${endOfToday}`);

  // Test the original problematic query
  let query = supabase
    .from('tasks')
    .select('*')
    .eq('tenant_id', '28392078-658f-4ba9-9824-737a42fd11a6');

  // This is the problematic filter from the getTasks method
  query = query.or(
    `and(due_date.gte.${startOfToday},due_date.lte.${endOfToday},status.neq.archived),and(status.eq.completed,completed_at.gte.${startOfToday},completed_at.lte.${endOfToday})`
  );

  const { data: todayTasks, error: todayError } = await query
    .order('created_at', { ascending: false });

  if (todayError) {
    console.error('Error with today query:', todayError);
  }

  console.log(`\nTasks returned by 'today' view: ${todayTasks?.length || 0}`);
  todayTasks?.forEach(task => {
    console.log(`- ${task.title} (status: ${task.status}, due: ${task.due_date})`);
  });

  // Now let's test what happens without the filter
  const { data: noFilterTasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('tenant_id', '28392078-658f-4ba9-9824-737a42fd11a6')
    .neq('status', 'archived')
    .neq('status', 'completed')
    .order('created_at', { ascending: false });

  console.log(`\nTasks without date filter (non-archived, non-completed): ${noFilterTasks?.length || 0}`);

  // Test individual filter conditions
  const { data: dueTodayTasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('tenant_id', '28392078-658f-4ba9-9824-737a42fd11a6')
    .gte('due_date', startOfToday)
    .lte('due_date', endOfToday);

  console.log(`\nTasks due today: ${dueTodayTasks?.length || 0}`);
  dueTodayTasks?.forEach(task => {
    console.log(`- ${task.title} (due: ${task.due_date})`);
  });

  const { data: completedTodayTasks } = await supabase
    .from('tasks')
    .select('*')
    .eq('tenant_id', '28392078-658f-4ba9-9824-737a42fd11a6')
    .eq('status', 'completed')
    .gte('completed_at', startOfToday)
    .lte('completed_at', endOfToday);

  console.log(`\nTasks completed today: ${completedTodayTasks?.length || 0}`);
}

// Run the debug script
debugTaskQueries().catch(console.error);