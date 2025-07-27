require('dotenv').config({ path: '.env.local' });
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function checkPaymentDatabase() {
  console.log('Checking payment database setup...\n');

  try {
    // Check if update_subscription_status function exists
    const { data: functions, error: funcError } = await supabase
      .rpc('pg_catalog.pg_proc', {})
      .select('proname')
      .eq('proname', 'update_subscription_status');

    if (funcError) {
      // Try a simpler check
      console.log('Checking functions with direct query...');
      const { data, error } = await supabase.rpc('update_subscription_status', {
        p_user_id: '00000000-0000-0000-0000-000000000000',
        p_subscription_id: 'test',
        p_customer_id: 'test',
        p_status: 'active',
        p_event_type: 'test',
        p_event_data: {}
      });

      if (error && error.message.includes('function') && error.message.includes('does not exist')) {
        console.error('❌ update_subscription_status function NOT FOUND');
        console.log('\nTo fix this, run the payment migration SQL:');
        console.log('1. Go to your Supabase dashboard');
        console.log('2. Navigate to SQL Editor');
        console.log('3. Run the contents of sql/payment-system-migration.sql');
        return false;
      } else if (error) {
        console.log('✅ update_subscription_status function exists (got expected error for test data)');
      } else {
        console.log('✅ update_subscription_status function exists');
      }
    } else {
      console.log('✅ update_subscription_status function found');
    }

    // Check if user_credits table exists
    const { data: credits, error: creditsError } = await supabase
      .from('user_credits')
      .select('*')
      .limit(1);

    if (creditsError && creditsError.message.includes('relation') && creditsError.message.includes('does not exist')) {
      console.error('❌ user_credits table NOT FOUND');
      return false;
    } else {
      console.log('✅ user_credits table exists');
    }

    // Check if subscription_events table exists
    const { data: events, error: eventsError } = await supabase
      .from('subscription_events')
      .select('*')
      .limit(1);

    if (eventsError && eventsError.message.includes('relation') && eventsError.message.includes('does not exist')) {
      console.error('❌ subscription_events table NOT FOUND');
      return false;
    } else {
      console.log('✅ subscription_events table exists');
    }

    console.log('\n✅ Payment database is properly set up!');
    return true;

  } catch (error) {
    console.error('Error checking database:', error);
    return false;
  }
}

checkPaymentDatabase().then(success => {
  if (!success) {
    console.log('\n⚠️  Payment database is not fully set up.');
    console.log('Please run the migration script in your Supabase SQL Editor.');
    process.exit(1);
  }
});