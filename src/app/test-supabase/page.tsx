'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase-client';

export default function TestSupabasePage() {
  const [result, setResult] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const testConnection = async () => {
    setLoading(true);
    setResult('Testing connection...\n');
    
    try {
      // Test 1: Basic connection
      setResult(prev => prev + '✓ Supabase client initialized\n');
      
      // Test 2: Check environment variables
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      setResult(prev => prev + `✓ URL: ${url}\n`);
      setResult(prev => prev + `✓ Key length: ${key?.length || 0}\n`);
      
      // Test 3: Try to fetch from profiles table
      setResult(prev => prev + '\nTesting database connection...\n');
      const { data, error } = await supabase
        .from('profiles')
        .select('count')
        .limit(0);
      
      if (error) {
        setResult(prev => prev + `❌ Database error: ${error.message}\n`);
        setResult(prev => prev + `   Code: ${error.code}\n`);
        setResult(prev => prev + `   Details: ${JSON.stringify(error.details)}\n`);
      } else {
        setResult(prev => prev + '✅ Database connection successful!\n');
      }
      
      // Test 4: Try auth signup
      setResult(prev => prev + '\nTesting auth signup...\n');
      const testEmail = `test${Date.now()}@example.com`;
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: testEmail,
        password: 'testpassword123',
      });
      
      if (authError) {
        setResult(prev => prev + `❌ Auth error: ${authError.message}\n`);
        setResult(prev => prev + `   Status: ${authError.status}\n`);
        setResult(prev => prev + `   Name: ${authError.name}\n`);
      } else {
        setResult(prev => prev + '✅ Auth signup successful!\n');
        setResult(prev => prev + `   User ID: ${authData.user?.id}\n`);
      }
      
    } catch (err) {
      setResult(prev => prev + `\n❌ Unexpected error: ${err}\n`);
      if (err instanceof Error) {
        setResult(prev => prev + `   Message: ${err.message}\n`);
        setResult(prev => prev + `   Stack: ${err.stack}\n`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Supabase Connection Test</h1>
        
        <button
          onClick={testConnection}
          disabled={loading}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 mb-6"
        >
          {loading ? 'Testing...' : 'Run Connection Test'}
        </button>
        
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Test Results:</h2>
          <pre className="bg-gray-900 text-green-400 p-4 rounded overflow-auto whitespace-pre-wrap font-mono text-sm">
            {result || 'Click "Run Connection Test" to start...'}
          </pre>
        </div>
        
        <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <h3 className="font-semibold text-yellow-800 mb-2">Debug Info:</h3>
          <p className="text-sm text-yellow-700">
            This page tests your Supabase connection and helps diagnose issues.
            Check the console (F12) for additional debug information.
          </p>
        </div>
      </div>
    </div>
  );
}
