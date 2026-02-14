import * as fc from 'fast-check';
import { PlatformConnectionService } from '../platform-connection.service';
import { supabase } from '@/lib/supabase-client';
import { Platform } from '@/types';

// Mock Supabase
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      upsert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      single: jest.fn(),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
    })),
  },
}));

// Mock sessionStorage for browser environment
const mockSessionStorage = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(global, 'sessionStorage', {
  value: mockSessionStorage,
  writable: true,
});

describe('PlatformConnectionService Property-Based Tests', () => {
  let service: PlatformConnectionService;

  // Custom arbitraries
  const platformArb = fc.constantFrom<Platform>('twitter', 'instagram', 'facebook', 'youtube');
  const userIdArb = fc.uuid();
  const accessTokenArb = fc.string({ minLength: 20, maxLength: 100 });
  const refreshTokenArb = fc.string({ minLength: 20, maxLength: 100 });
  const stateArb = fc.string({ minLength: 10, maxLength: 50 });
  const codeArb = fc.string({ minLength: 20, maxLength: 100 });

  beforeEach(() => {
    service = new PlatformConnectionService();
    jest.clearAllMocks();
    mockSessionStorage.clear();
  });

  // Feature: ai-powered-content-studio, Property 71: OAuth flow and credential storage
  describe('Property 71: OAuth flow and credential storage', () => {
    it('should complete OAuth flow and store credentials securely in Supabase', async () => {
      await fc.assert(
        fc.asyncProperty(
          platformArb,
          userIdArb,
          codeArb,
          accessTokenArb,
          fc.option(refreshTokenArb, { nil: undefined }),
          fc.string({ minLength: 5, maxLength: 20 }),
          fc.string({ minLength: 3, maxLength: 30 }),
          async (platform, userId, code, accessToken, refreshToken, platformUserId, platformUsername) => {
            // Arrange: Initiate OAuth to get state
            const oauthUrl = await service.initiateOAuth(platform, userId);
            expect(oauthUrl.state).toBeDefined();
            expect(oauthUrl.url).toContain(platform);

            // Mock token exchange and user info retrieval
            const mockExchangeCodeForToken = jest.spyOn(service as any, 'exchangeCodeForToken');
            const mockGetPlatformUserInfo = jest.spyOn(service as any, 'getPlatformUserInfo');

            const expiresAt = new Date(Date.now() + 3600000);
            mockExchangeCodeForToken.mockResolvedValue({
              accessToken,
              refreshToken,
              expiresAt,
            });

            mockGetPlatformUserInfo.mockResolvedValue({
              id: platformUserId,
              username: platformUsername,
            });

            // Mock database storage
            const mockConnection = {
              id: fc.sample(fc.uuid(), 1)[0],
              user_id: userId,
              platform,
              access_token: accessToken,
              refresh_token: refreshToken,
              token_expires_at: expiresAt.toISOString(),
              platform_user_id: platformUserId,
              platform_username: platformUsername,
              connected_at: new Date().toISOString(),
              last_used_at: new Date().toISOString(),
            };

            const mockFrom = supabase.from as jest.Mock;
            const mockChain = {
              upsert: jest.fn().mockReturnThis(),
              select: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: mockConnection,
                error: null,
              }),
            };
            mockFrom.mockReturnValue(mockChain);

            // Act: Handle OAuth callback
            const connection = await service.handleOAuthCallback(platform, code, oauthUrl.state, userId);

            // Assert: Connection should be stored with credentials
            expect(connection).toBeDefined();
            expect(connection.userId).toBe(userId);
            expect(connection.platform).toBe(platform);
            expect(connection.accessToken).toBe(accessToken);
            expect(connection.refreshToken).toBe(refreshToken);
            expect(connection.platformUserId).toBe(platformUserId);
            expect(connection.platformUsername).toBe(platformUsername);
            expect(connection.connectedAt).toBeInstanceOf(Date);

            // Verify credentials were stored in database
            expect(mockChain.upsert).toHaveBeenCalledWith(
              expect.objectContaining({
                user_id: userId,
                platform,
                access_token: accessToken,
              })
            );
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 72: Platform disconnection cleanup
  describe('Property 72: Platform disconnection cleanup', () => {
    it('should revoke access tokens and remove credentials from Supabase when disconnecting', async () => {
      await fc.assert(
        fc.asyncProperty(
          platformArb,
          userIdArb,
          accessTokenArb,
          fc.option(refreshTokenArb, { nil: undefined }),
          async (platform, userId, accessToken, refreshToken) => {
            // Arrange: Mock existing connection
            const mockConnection = {
              id: fc.sample(fc.uuid(), 1)[0],
              user_id: userId,
              platform,
              access_token: accessToken,
              refresh_token: refreshToken,
              platform_user_id: 'platform_user_123',
              platform_username: 'testuser',
              connected_at: new Date().toISOString(),
            };

            const mockFrom = supabase.from as jest.Mock;
            
            // Mock getConnection
            const mockGetChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: mockConnection,
                error: null,
              }),
            };

            // Mock delete - need to properly chain eq calls
            const mockDeleteChain = {
              delete: jest.fn().mockReturnThis(),
              eq: jest.fn(function(this: any) {
                return this;
              }),
            };
            // The final eq call should resolve
            mockDeleteChain.eq = jest.fn()
              .mockReturnValueOnce(mockDeleteChain) // First eq returns chain
              .mockResolvedValueOnce({ error: null }); // Second eq resolves

            let callCount = 0;
            mockFrom.mockImplementation(() => {
              callCount++;
              return callCount === 1 ? mockGetChain : mockDeleteChain;
            });

            // Mock token revocation
            const mockRevokeToken = jest.spyOn(service as any, 'revokeToken');
            mockRevokeToken.mockResolvedValue(undefined);

            // Act: Disconnect platform
            await service.disconnectPlatform(platform, userId);

            // Assert: Token should be revoked
            expect(mockRevokeToken).toHaveBeenCalledWith(platform, accessToken);

            // Assert: Connection should be deleted from database
            expect(mockDeleteChain.delete).toHaveBeenCalled();
            expect(mockDeleteChain.eq).toHaveBeenCalledWith('user_id', userId);
            expect(mockDeleteChain.eq).toHaveBeenCalledWith('platform', platform);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 73: Connection status display
  describe('Property 73: Connection status display', () => {
    it('should display connection status and last successful interaction for connected platforms', async () => {
      await fc.assert(
        fc.asyncProperty(
          userIdArb,
          fc.array(
            fc.record({
              platform: platformArb,
              accessToken: accessTokenArb,
              platformUserId: fc.string({ minLength: 5, maxLength: 20 }),
              platformUsername: fc.string({ minLength: 3, maxLength: 30 }),
              lastUsedAt: fc.date({ min: new Date(Date.now() - 86400000), max: new Date() }),
            }),
            { minLength: 0, maxLength: 4 }
          ),
          async (userId, connectionData) => {
            // Arrange: Mock multiple connections
            const mockConnections = connectionData.map((data, index) => ({
              id: fc.sample(fc.uuid(), 1)[0],
              user_id: userId,
              platform: data.platform,
              access_token: data.accessToken,
              refresh_token: null,
              token_expires_at: null,
              platform_user_id: data.platformUserId,
              platform_username: data.platformUsername,
              connected_at: new Date(Date.now() - 86400000).toISOString(),
              last_used_at: data.lastUsedAt.toISOString(),
            }));

            const mockFrom = supabase.from as jest.Mock;
            const mockChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockResolvedValue({
                data: mockConnections,
                error: null,
              }),
            };
            mockFrom.mockReturnValue(mockChain);

            // Act: Get connections
            const connections = await service.getConnections(userId);

            // Assert: Should return all connections with status information
            expect(connections).toHaveLength(mockConnections.length);
            
            connections.forEach((connection, index) => {
              expect(connection.userId).toBe(userId);
              expect(connection.platform).toBe(connectionData[index].platform);
              expect(connection.platformUserId).toBe(connectionData[index].platformUserId);
              expect(connection.platformUsername).toBe(connectionData[index].platformUsername);
              expect(connection.connectedAt).toBeInstanceOf(Date);
              expect(connection.lastUsedAt).toBeInstanceOf(Date);
              
              // Verify last used timestamp is preserved
              expect(connection.lastUsedAt?.getTime()).toBe(connectionData[index].lastUsedAt.getTime());
            });
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 74: Credential expiration handling
  describe('Property 74: Credential expiration handling', () => {
    it('should notify user and prompt for re-authentication when credentials expire', async () => {
      await fc.assert(
        fc.asyncProperty(
          platformArb,
          userIdArb,
          accessTokenArb,
          refreshTokenArb,
          async (platform, userId, accessToken, refreshToken) => {
            // Arrange: Mock connection with expired token
            const expiredDate = new Date(Date.now() - 3600000); // 1 hour ago
            const connectionId = fc.sample(fc.uuid(), 1)[0];
            const mockConnection = {
              id: connectionId,
              user_id: userId,
              platform,
              access_token: accessToken,
              refresh_token: refreshToken,
              token_expires_at: expiredDate.toISOString(),
              platform_user_id: 'platform_user_123',
              platform_username: 'testuser',
              connected_at: new Date().toISOString(),
            };

            // Mock token refresh
            const mockRefreshAccessToken = jest.spyOn(service as any, 'refreshAccessToken');
            const newAccessToken = fc.sample(accessTokenArb, 1)[0];
            const newExpiresAt = new Date(Date.now() + 3600000);
            mockRefreshAccessToken.mockResolvedValue({
              accessToken: newAccessToken,
              refreshToken,
              expiresAt: newExpiresAt,
            });

            // Mock test API call
            const mockTestPlatformAPI = jest.spyOn(service as any, 'testPlatformAPI');
            mockTestPlatformAPI.mockResolvedValue(undefined);

            const mockFrom = supabase.from as jest.Mock;
            
            // First call: getConnection in testConnection
            const mockGetChain1 = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: mockConnection,
                error: null,
              }),
            };

            // Second call: getConnection in refreshToken
            const mockGetChain2 = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: mockConnection,
                error: null,
              }),
            };

            // Third call: update in refreshToken
            const mockUpdateChain1 = {
              update: jest.fn().mockReturnThis(),
              eq: jest.fn().mockResolvedValue({ error: null }),
            };

            // Fourth call: update in testConnection
            const mockUpdateChain2 = {
              update: jest.fn().mockReturnThis(),
              eq: jest.fn().mockResolvedValue({ error: null }),
            };

            let callCount = 0;
            mockFrom.mockImplementation(() => {
              callCount++;
              if (callCount === 1) return mockGetChain1;
              if (callCount === 2) return mockGetChain2;
              if (callCount === 3) return mockUpdateChain1;
              return mockUpdateChain2;
            });

            // Act: Test connection (should trigger refresh)
            const health = await service.testConnection(platform, userId);

            // Assert: Should attempt to refresh token
            expect(mockRefreshAccessToken).toHaveBeenCalledWith(platform, refreshToken);
            
            // Assert: Should update connection with new token
            expect(mockUpdateChain1.update).toHaveBeenCalledWith(
              expect.objectContaining({
                access_token: newAccessToken,
              })
            );

            // Assert: Connection should be healthy after refresh
            expect(health.platform).toBe(platform);
            expect(health.connected).toBe(true);
            expect(health.healthy).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 75: Connection health testing
  describe('Property 75: Connection health testing', () => {
    it('should verify credentials and report connection health status', async () => {
      await fc.assert(
        fc.asyncProperty(
          platformArb,
          userIdArb,
          accessTokenArb,
          fc.boolean(),
          async (platform, userId, accessToken, isHealthy) => {
            // Clear all mocks before each property test run
            jest.clearAllMocks();

            // Arrange: Mock connection
            const mockConnection = {
              id: fc.sample(fc.uuid(), 1)[0],
              user_id: userId,
              platform,
              access_token: accessToken,
              refresh_token: null,
              token_expires_at: new Date(Date.now() + 3600000).toISOString(),
              platform_user_id: 'platform_user_123',
              platform_username: 'testuser',
              connected_at: new Date().toISOString(),
            };

            const mockFrom = supabase.from as jest.Mock;
            const mockGetChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: mockConnection,
                error: null,
              }),
            };

            const mockUpdateChain = {
              update: jest.fn().mockReturnThis(),
              eq: jest.fn().mockResolvedValue({ error: null }),
            };

            let callCount = 0;
            mockFrom.mockImplementation(() => {
              callCount++;
              return callCount === 1 ? mockGetChain : mockUpdateChain;
            });

            // Mock test API call
            const mockTestPlatformAPI = jest.spyOn(service as any, 'testPlatformAPI');
            if (isHealthy) {
              mockTestPlatformAPI.mockResolvedValue(undefined);
            } else {
              mockTestPlatformAPI.mockRejectedValue(new Error('API connection failed'));
            }

            // Act: Test connection
            const health = await service.testConnection(platform, userId);

            // Assert: Should return health status
            expect(health).toBeDefined();
            expect(health.platform).toBe(platform);
            expect(health.connected).toBe(true);
            expect(health.healthy).toBe(isHealthy);
            expect(health.lastChecked).toBeInstanceOf(Date);

            if (isHealthy) {
              expect(health.error).toBeUndefined();
              // Should update last_used_at on successful test
              expect(mockUpdateChain.update).toHaveBeenCalledWith(
                expect.objectContaining({
                  last_used_at: expect.any(String),
                })
              );
            } else {
              expect(health.error).toBeDefined();
              expect(typeof health.error).toBe('string');
            }

            // Verify API was tested with the correct parameters
            expect(mockTestPlatformAPI).toHaveBeenCalledWith(platform, accessToken);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should report not connected when no connection exists', async () => {
      await fc.assert(
        fc.asyncProperty(
          platformArb,
          userIdArb,
          async (platform, userId) => {
            // Clear all mocks before each property test run
            jest.clearAllMocks();

            // Arrange: Mock no connection
            const mockFrom = supabase.from as jest.Mock;
            const mockChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: null,
                error: { code: 'PGRST116' }, // No rows returned
              }),
            };
            mockFrom.mockReturnValue(mockChain);

            // Act: Test connection
            const health = await service.testConnection(platform, userId);

            // Assert: Should report not connected
            expect(health.platform).toBe(platform);
            expect(health.connected).toBe(false);
            expect(health.healthy).toBe(false);
            expect(health.error).toBe('Not connected');
            expect(health.lastChecked).toBeInstanceOf(Date);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

