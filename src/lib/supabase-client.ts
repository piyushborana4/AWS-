import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Validate environment variables
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. Please check your .env.local file.'
  );
}

// Create Supabase client with proper configuration
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce',
  },
  global: {
    headers: {
      'X-Client-Info': 'supabase-js-web',
    },
  },
  db: {
    schema: 'public',
  },
});

// Log configuration in development
if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
  console.log('🔧 Supabase Configuration:');
  console.log('  URL:', supabaseUrl);
  console.log('  Key length:', supabaseAnonKey.length);
  console.log('  Key starts with:', supabaseAnonKey.substring(0, 20) + '...');
}
