import { supabase } from '@/lib/supabase-client';
import { Connection, Platform, OAuthURL, ConnectionHealth } from '@/types';

/**
 * Platform Connection Service
 * Manages OAuth connections to social media platforms
 */
export class PlatformConnectionService {
  /**
   * Initiate OAuth flow for a platform
   * @param platform - The platform to connect
   * @param userId - The user ID
   * @returns OAuth URL and state for the flow
   */
  async initiateOAuth(platform: Platform, userId: string): Promise<OAuthURL> {
    // Generate a random state for CSRF protection
    const state = this.generateState();
    
    // Store state in session/local storage for verification
    // In a real implementation, this would be stored server-side
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(`oauth_state_${platform}`, state);
      sessionStorage.setItem(`oauth_user_${platform}`, userId);
    }

    // Get OAuth URL based on platform
    const url = this.getOAuthURL(platform, state);

    return { url, state };
  }

  /**
   * Handle OAuth callback after user authorizes
   * @param platform - The platform being connected
   * @param code - Authorization code from OAuth provider
   * @param state - State parameter for CSRF verification
   * @param userId - The user ID
   * @returns Connection object
   */
  async handleOAuthCallback(
    platform: Platform,
    code: string,
    state: string,
    userId: string
  ): Promise<Connection> {
    // Verify state to prevent CSRF attacks
    if (typeof window !== 'undefined') {
      const storedState = sessionStorage.getItem(`oauth_state_${platform}`);
      const storedUserId = sessionStorage.getItem(`oauth_user_${platform}`);
      
      if (storedState !== state || storedUserId !== userId) {
        throw new Error('Invalid OAuth state - possible CSRF attack');
      }

      // Clean up stored state
      sessionStorage.removeItem(`oauth_state_${platform}`);
      sessionStorage.removeItem(`oauth_user_${platform}`);
    }

    // Exchange code for access token
    const tokenData = await this.exchangeCodeForToken(platform, code);

    // Get platform user info
    const platformUserInfo = await this.getPlatformUserInfo(platform, tokenData.accessToken);

    // Store connection in database
    const connection = await this.storeConnection(userId, platform, {
      accessToken: tokenData.accessToken,
      refreshToken: tokenData.refreshToken,
      tokenExpiresAt: tokenData.expiresAt,
      platformUserId: platformUserInfo.id,
      platformUsername: platformUserInfo.username,
    });

    return connection;
  }

  /**
   * Disconnect a platform
   * @param platform - The platform to disconnect
   * @param userId - The user ID
   */
  async disconnectPlatform(platform: Platform, userId: string): Promise<void> {
    // Get connection to revoke token
    const connection = await this.getConnection(userId, platform);
    
    if (connection) {
      // Revoke access token with the platform
      try {
        await this.revokeToken(platform, connection.accessToken);
      } catch (error) {
        console.error(`Failed to revoke token for ${platform}:`, error);
        // Continue with deletion even if revocation fails
      }

      // Delete connection from database
      const { error } = await supabase
        .from('platform_connections')
        .delete()
        .eq('user_id', userId)
        .eq('platform', platform);

      if (error) {
        throw new Error(`Failed to disconnect ${platform}: ${error.message}`);
      }
    }
  }

  /**
   * Get all connections for a user
   * @param userId - The user ID
   * @returns Array of connections
   */
  async getConnections(userId: string): Promise<Connection[]> {
    const { data, error } = await supabase
      .from('platform_connections')
      .select('*')
      .eq('user_id', userId);

    if (error) {
      throw new Error(`Failed to get connections: ${error.message}`);
    }

    return (data || []).map(this.mapToConnection);
  }

  /**
   * Get a specific connection
   * @param userId - The user ID
   * @param platform - The platform
   * @returns Connection or null
   */
  async getConnection(userId: string, platform: Platform): Promise<Connection | null> {
    const { data, error } = await supabase
      .from('platform_connections')
      .select('*')
      .eq('user_id', userId)
      .eq('platform', platform)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No rows returned
        return null;
      }
      throw new Error(`Failed to get connection: ${error.message}`);
    }

    return this.mapToConnection(data);
  }

  /**
   * Test connection health
   * @param platform - The platform to test
   * @param userId - The user ID
   * @returns Connection health status
   */
  async testConnection(platform: Platform, userId: string): Promise<ConnectionHealth> {
    const connection = await this.getConnection(userId, platform);

    if (!connection) {
      return {
        platform,
        connected: false,
        healthy: false,
        lastChecked: new Date(),
        error: 'Not connected',
      };
    }

    try {
      // Check if token is expired
      if (connection.tokenExpiresAt && new Date() >= connection.tokenExpiresAt) {
        // Try to refresh token
        await this.refreshToken(platform, userId);
      }

      // Make a test API call to verify connection
      await this.testPlatformAPI(platform, connection.accessToken);

      // Update last_used_at
      await supabase
        .from('platform_connections')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', connection.id);

      return {
        platform,
        connected: true,
        healthy: true,
        lastChecked: new Date(),
      };
    } catch (error) {
      return {
        platform,
        connected: true,
        healthy: false,
        lastChecked: new Date(),
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Refresh access token
   * @param platform - The platform
   * @param userId - The user ID
   */
  async refreshToken(platform: Platform, userId: string): Promise<void> {
    const connection = await this.getConnection(userId, platform);

    if (!connection || !connection.refreshToken) {
      throw new Error('No refresh token available');
    }

    try {
      const tokenData = await this.refreshAccessToken(platform, connection.refreshToken);

      // Update connection with new tokens
      const { error } = await supabase
        .from('platform_connections')
        .update({
          access_token: tokenData.accessToken,
          refresh_token: tokenData.refreshToken || connection.refreshToken,
          token_expires_at: tokenData.expiresAt?.toISOString(),
        })
        .eq('id', connection.id);

      if (error) {
        throw new Error(`Failed to update tokens: ${error.message}`);
      }
    } catch (error) {
      throw new Error(`Failed to refresh token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Private helper methods

  private generateState(): string {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  }

  private getOAuthURL(platform: Platform, state: string): string {
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/oauth/callback/${platform}`;

    switch (platform) {
      case 'twitter':
        const twitterClientId = process.env.NEXT_PUBLIC_TWITTER_CLIENT_ID;
        const scopes = 'tweet.read tweet.write users.read offline.access';
        return `https://twitter.com/i/oauth2/authorize?response_type=code&client_id=${twitterClientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scopes)}&state=${state}&code_challenge=challenge&code_challenge_method=plain`;

      case 'instagram':
      case 'facebook':
        const metaClientId = process.env.NEXT_PUBLIC_META_CLIENT_ID;
        const metaScopes = platform === 'instagram' 
          ? 'instagram_basic,instagram_content_publish'
          : 'pages_manage_posts,pages_read_engagement';
        return `https://www.facebook.com/v18.0/dialog/oauth?client_id=${metaClientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(metaScopes)}&state=${state}`;

      case 'youtube':
        const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
        const youtubeScopes = 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube';
        return `https://accounts.google.com/o/oauth2/v2/auth?response_type=code&client_id=${googleClientId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(youtubeScopes)}&state=${state}&access_type=offline&prompt=consent`;

      default:
        throw new Error(`Unsupported platform: ${platform}`);
    }
  }

  private async exchangeCodeForToken(platform: Platform, code: string): Promise<{
    accessToken: string;
    refreshToken?: string;
    expiresAt?: Date;
  }> {
    // In a real implementation, this would make API calls to exchange the code
    // For now, we'll throw an error indicating this needs to be implemented
    throw new Error(`Token exchange not implemented for ${platform}. This requires server-side API calls with client secrets.`);
  }

  private async getPlatformUserInfo(platform: Platform, accessToken: string): Promise<{
    id: string;
    username: string;
  }> {
    // In a real implementation, this would make API calls to get user info
    throw new Error(`User info retrieval not implemented for ${platform}`);
  }

  private async revokeToken(platform: Platform, accessToken: string): Promise<void> {
    // In a real implementation, this would make API calls to revoke the token
    console.log(`Revoking token for ${platform}`);
  }

  private async testPlatformAPI(platform: Platform, accessToken: string): Promise<void> {
    // In a real implementation, this would make a simple API call to test the connection
    // For now, we'll just check if the token exists
    if (!accessToken) {
      throw new Error('No access token');
    }
  }

  private async refreshAccessToken(platform: Platform, refreshToken: string): Promise<{
    accessToken: string;
    refreshToken?: string;
    expiresAt?: Date;
  }> {
    // In a real implementation, this would make API calls to refresh the token
    throw new Error(`Token refresh not implemented for ${platform}`);
  }

  private async storeConnection(
    userId: string,
    platform: Platform,
    data: {
      accessToken: string;
      refreshToken?: string;
      tokenExpiresAt?: Date;
      platformUserId: string;
      platformUsername: string;
    }
  ): Promise<Connection> {
    const { data: result, error } = await supabase
      .from('platform_connections')
      .upsert({
        user_id: userId,
        platform,
        access_token: data.accessToken,
        refresh_token: data.refreshToken,
        token_expires_at: data.tokenExpiresAt?.toISOString(),
        platform_user_id: data.platformUserId,
        platform_username: data.platformUsername,
        connected_at: new Date().toISOString(),
        last_used_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to store connection: ${error.message}`);
    }

    return this.mapToConnection(result);
  }

  private mapToConnection(data: any): Connection {
    return {
      id: data.id,
      userId: data.user_id,
      platform: data.platform,
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      tokenExpiresAt: data.token_expires_at ? new Date(data.token_expires_at) : undefined,
      platformUserId: data.platform_user_id,
      platformUsername: data.platform_username,
      connectedAt: new Date(data.connected_at),
      lastUsedAt: data.last_used_at ? new Date(data.last_used_at) : undefined,
    };
  }
}

// Export singleton instance
export const platformConnectionService = new PlatformConnectionService();
