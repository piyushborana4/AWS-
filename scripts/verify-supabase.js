/**
 * Supabase Connection Verification Script
 * Run this to verify your Supabase setup is working correctly
 */

const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

console.log('🔍 Verifying Supabase Connection...\n');

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Error: Missing Supabase credentials in .env.local');
  console.error('   Please check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY');
  process.exit(1);
}

console.log('📋 Configuration:');
console.log(`   URL: ${supabaseUrl}`);
console.log(`   Key: ${supabaseKey.substring(0, 20)}...`);
console.log('');

const supabase = createClient(supabaseUrl, supabaseKey);

async function verifyConnection() {
  try {
    // Test 1: Check connection
    console.log('✓ Testing connection...');
    const { data: healthCheck, error: healthError } = await supabase
      .from('profiles')
      .select('count')
      .limit(0);
    
    if (healthError && healthError.code !== 'PGRST116') {
      throw healthError;
    }
    console.log('  ✅ Connection successful!\n');

    // Test 2: Check if tables exist
    console.log('✓ Checking database tables...');
    const tables = ['profiles', 'drafts', 'scheduled_content', 'analytics', 'platform_connections'];
    
    for (const table of tables) {
      const { error } = await supabase
        .from(table)
        .select('count')
        .limit(0);
      
      if (error) {
        if (error.code === '42P01') {
          console.log(`  ❌ Table "${table}" does not exist`);
          console.log(`     Please run the SQL schema from supabase/schema.sql`);
        } else {
          console.log(`  ⚠️  Table "${table}": ${error.message}`);
        }
      } else {
        console.log(`  ✅ Table "${table}" exists`);
      }
    }
    console.log('');

    // Test 3: Check authentication
    console.log('✓ Testing authentication...');
    const { data: { session }, error: authError } = await supabase.auth.getSession();
    
    if (authError) {
      console.log(`  ⚠️  Auth check: ${authError.message}`);
    } else {
      console.log('  ✅ Authentication system is working');
      if (session) {
        console.log(`     Current user: ${session.user.email}`);
      } else {
        console.log('     No active session (this is normal)');
      }
    }
    console.log('');

    console.log('🎉 Verification Complete!\n');
    console.log('Next steps:');
    console.log('1. If any tables are missing, run the SQL schema in Supabase dashboard');
    console.log('2. Start the dev server: npm run dev');
    console.log('3. Visit http://localhost:3000 to test the application');
    
  } catch (error) {
    console.error('\n❌ Verification failed:');
    console.error(`   ${error.message}`);
    console.error('\nPlease check:');
    console.error('1. Your Supabase project is active');
    console.error('2. The API keys are correct in .env.local');
    console.error('3. You have run the SQL schema from supabase/schema.sql');
    process.exit(1);
  }
}

verifyConnection();
