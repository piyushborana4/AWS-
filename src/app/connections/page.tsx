'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { platformConnectionService } from '@/services/platform-connection.service';
import { Connection, Platform, ConnectionHealth } from '@/types';
import { supabase } from '@/lib/supabase-client';

export default function ConnectionsPage() {
  const router = useRouter();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [healthStatus, setHealthStatus] = useState<Map<Platform, ConnectionHealth>>(new Map());
  const [loading, setLoading] = useState(true);
  const [testingPlatform, setTestingPlatform] = useState<Platform | null>(null);
  const [disconnectingPlatform, setDisconnectingPlatform] = useState<Platform | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const platforms: { platform: Platform; name: string; icon: string }[] = [
    { platform: 'twitter', name: 'Twitter', icon: '𝕏' },
    { platform: 'instagram', name: 'Instagram', icon: '📷' },
    { platform: 'facebook', name: 'Facebook', icon: '👥' },
    { platform: 'youtube', name: 'YouTube', icon: '▶️' },
  ];

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/login');
      return;
    }
    setUserId(user.id);
    loadConnections(user.id);
  };

  const loadConnections = async (uid: string) => {
    try {
      setLoading(true);
      setError(null);
      const conns = await platformConnectionService.getConnections(uid);
      setConnections(conns);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load connections');
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async (platform: Platform) => {
    if (!userId) return;

    try {
      setError(null);
      const { url } = await platformConnectionService.initiateOAuth(platform, userId);
      // Redirect to OAuth URL
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to connect to ${platform}`);
    }
  };

  const handleDisconnect = async (platform: Platform) => {
    if (!userId) return;

    const confirmed = window.confirm(
      `Are you sure you want to disconnect ${platform}? You will need to reconnect to publish content to this platform.`
    );

    if (!confirmed) return;

    try {
      setDisconnectingPlatform(platform);
      setError(null);
      await platformConnectionService.disconnectPlatform(platform, userId);
      await loadConnections(userId);
      
      // Clear health status for disconnected platform
      setHealthStatus(prev => {
        const newMap = new Map(prev);
        newMap.delete(platform);
        return newMap;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to disconnect ${platform}`);
    } finally {
      setDisconnectingPlatform(null);
    }
  };

  const handleTestConnection = async (platform: Platform) => {
    if (!userId) return;

    try {
      setTestingPlatform(platform);
      setError(null);
      const health = await platformConnectionService.testConnection(platform, userId);
      setHealthStatus(prev => new Map(prev).set(platform, health));
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to test ${platform} connection`);
    } finally {
      setTestingPlatform(null);
    }
  };

  const getConnectionForPlatform = (platform: Platform): Connection | undefined => {
    return connections.find(c => c.platform === platform);
  };

  const isConnected = (platform: Platform): boolean => {
    return !!getConnectionForPlatform(platform);
  };

  const getHealthForPlatform = (platform: Platform): ConnectionHealth | undefined => {
    return healthStatus.get(platform);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading connections...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Platform Connections</h1>
          <p className="mt-2 text-gray-600">
            Connect your social media accounts to publish content across multiple platforms
          </p>
        </div>

        {/* Error Message */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-800">{error}</p>
              </div>
            </div>
          </div>
        )}

        {/* Platform Cards */}
        <div className="space-y-4">
          {platforms.map(({ platform, name, icon }) => {
            const connection = getConnectionForPlatform(platform);
            const health = getHealthForPlatform(platform);
            const connected = isConnected(platform);

            return (
              <div
                key={platform}
                className="bg-white rounded-lg shadow-sm border border-gray-200 p-6"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-4">
                    <div className="text-4xl">{icon}</div>
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">{name}</h3>
                      {connected && connection ? (
                        <div className="mt-1 space-y-1">
                          <p className="text-sm text-gray-600">
                            Connected as <span className="font-medium">{connection.platformUsername}</span>
                          </p>
                          <p className="text-xs text-gray-500">
                            Connected on {connection.connectedAt.toLocaleDateString()}
                          </p>
                          {connection.lastUsedAt && (
                            <p className="text-xs text-gray-500">
                              Last used: {connection.lastUsedAt.toLocaleDateString()}
                            </p>
                          )}
                          {health && (
                            <div className="flex items-center space-x-2 mt-2">
                              <span
                                className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                  health.healthy
                                    ? 'bg-green-100 text-green-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {health.healthy ? '✓ Healthy' : '✗ Unhealthy'}
                              </span>
                              {health.error && (
                                <span className="text-xs text-red-600">{health.error}</span>
                              )}
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="mt-1 text-sm text-gray-500">Not connected</p>
                      )}
                    </div>
                  </div>

                  <div className="flex space-x-2">
                    {connected ? (
                      <>
                        <button
                          onClick={() => handleTestConnection(platform)}
                          disabled={testingPlatform === platform}
                          className="px-4 py-2 text-sm font-medium text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          {testingPlatform === platform ? 'Testing...' : 'Test'}
                        </button>
                        <button
                          onClick={() => handleDisconnect(platform)}
                          disabled={disconnectingPlatform === platform}
                          className="px-4 py-2 text-sm font-medium text-red-600 bg-red-50 rounded-md hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          {disconnectingPlatform === platform ? 'Disconnecting...' : 'Disconnect'}
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => handleConnect(platform)}
                        className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
                      >
                        Connect
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Back to Dashboard */}
        <div className="mt-8">
          <button
            onClick={() => router.push('/dashboard')}
            className="text-blue-600 hover:text-blue-700 font-medium"
          >
            ← Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}
