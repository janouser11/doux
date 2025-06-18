import { createClient } from '@supabase/supabase-js';

// Environment-based database configuration
const getSupabaseConfig = () => {
  const env = process.env.NODE_ENV || 'development';

  // Validate required environment variables
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
    console.error('Missing required Supabase environment variables');
    console.error(
      'Required: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY'
    );
    throw new Error(
      `Database configuration error: Missing required environment variables for ${env}`
    );
  }

  // Validate URL format
  if (!supabaseUrl.startsWith('https://') || !supabaseUrl.includes('.supabase.co')) {
    throw new Error(`Invalid Supabase URL format: ${supabaseUrl}`);
  }

  console.log(`Connecting to database: ${supabaseUrl} (${env})`);

  return {
    url: supabaseUrl,
    anonKey: supabaseAnonKey,
    serviceKey: supabaseServiceKey,
  };
};

const config = getSupabaseConfig();

export const supabase = createClient(config.url, config.anonKey);

export const supabaseAdmin = createClient(config.url, config.serviceKey);
