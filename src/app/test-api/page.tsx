'use client';

import { useEffect, useState } from 'react';

export default function TestAPIPage() {
  const [apiKey, setApiKey] = useState<string>('');
  const [testResult, setTestResult] = useState<string>('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Check if API key is loaded
    const key = process.env.NEXT_PUBLIC_GOOGLE_GENERATIVE_AI_API_KEY || '';
    setApiKey(key ? `${key.substring(0, 20)}...` : 'NOT FOUND');
  }, []);

  const testAPI = async () => {
    setLoading(true);
    setTestResult('Testing...');

    try {
      const apiKey = process.env.NEXT_PUBLIC_GOOGLE_GENERATIVE_AI_API_KEY;
      
      if (!apiKey) {
        setTestResult('❌ API Key not found in environment variables');
        setLoading(false);
        return;
      }

      // First, list available models
      const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
      const listResponse = await fetch(listUrl);
      
      if (!listResponse.ok) {
        const errorData = await listResponse.json().catch(() => ({}));
        setTestResult(`❌ Failed to list models: ${listResponse.status} - ${errorData.error?.message || listResponse.statusText}`);
        setLoading(false);
        return;
      }

      const listData = await listResponse.json();
      const models = listData.models || [];
      
      if (models.length === 0) {
        setTestResult('❌ No models available with this API key. The API might not be enabled or the key is invalid.');
        setLoading(false);
        return;
      }

      // Find a model that supports generateContent
      const generateModel = models.find((m: any) => 
        m.supportedGenerationMethods?.includes('generateContent')
      );

      if (!generateModel) {
        setTestResult(`❌ No models support generateContent. Available models: ${models.map((m: any) => m.name).join(', ')}`);
        setLoading(false);
        return;
      }

      // Try to use the first available model
      const modelName = generateModel.name;
      const url = `https://generativelanguage.googleapis.com/v1beta/${modelName}:generateContent?key=${apiKey}`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: 'Say hello in one word'
            }]
          }]
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        setTestResult(`❌ API Error: ${response.status} - ${errorData.error?.message || response.statusText}\n\nAvailable models: ${models.map((m: any) => m.name).join(', ')}`);
      } else {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No response';
        setTestResult(`✅ API Working!\n\nModel used: ${modelName}\nResponse: ${text}\n\nAll available models:\n${models.map((m: any) => `- ${m.name}`).join('\n')}`);
      }
    } catch (error) {
      setTestResult(`❌ Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-2xl mx-auto bg-white rounded-lg shadow-md p-6">
        <h1 className="text-2xl font-bold mb-6">Google Gemini API Test</h1>
        
        <div className="space-y-4">
          <div className="p-4 bg-blue-50 rounded-md">
            <h2 className="font-semibold mb-2">Environment Variable Check</h2>
            <p className="text-sm">
              <span className="font-mono">NEXT_PUBLIC_GOOGLE_GENERATIVE_AI_API_KEY:</span>
              <br />
              <span className={apiKey === 'NOT FOUND' ? 'text-red-600' : 'text-green-600'}>
                {apiKey}
              </span>
            </p>
          </div>

          <button
            onClick={testAPI}
            disabled={loading}
            className="w-full px-4 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 font-medium"
          >
            {loading ? 'Testing API...' : 'Test Gemini API'}
          </button>

          {testResult && (
            <div className={`p-4 rounded-md ${
              testResult.startsWith('✅') ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
            }`}>
              <h3 className="font-semibold mb-2">Test Result:</h3>
              <p className="text-sm whitespace-pre-wrap">{testResult}</p>
            </div>
          )}

          <div className="mt-6 p-4 bg-yellow-50 rounded-md">
            <h3 className="font-semibold mb-2">Troubleshooting Steps:</h3>
            <ol className="text-sm space-y-2 list-decimal list-inside">
              <li>If API key shows "NOT FOUND", restart the dev server</li>
              <li>If you get 403 error, enable the API at:
                <br />
                <a 
                  href="https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com" 
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 underline break-all"
                >
                  https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com
                </a>
              </li>
              <li>If you get 400 error, the API key might be invalid</li>
              <li>Create a new API key at:
                <br />
                <a 
                  href="https://aistudio.google.com/app/apikey" 
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 underline"
                >
                  https://aistudio.google.com/app/apikey
                </a>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
