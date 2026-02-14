import { Image, ValidationResult, ValidationError, ValidationWarning } from '@/types';
import { platformConnectionService } from './platform-connection.service';

/**
 * Twitter Publisher Service
 * Handles publishing content to Twitter using Twitter API v2
 */

export interface TweetResult {
  id: string;
  text: string;
  createdAt: Date;
}

export interface TwitterMetrics {
  tweetId: string;
  likes: number;
  retweets: number;
  replies: number;
  impressions: number;
  engagementRate: number;
}

export class TwitterPublisher {
  private readonly MAX_TEXT_LENGTH = 280;
  private readonly MAX_IMAGES = 4;

  /**
   * Publish a tweet to Twitter
   * @param userId - The user ID
   * @param content - The tweet text content
   * @param images - Optional array of images to attach
   * @returns Tweet result with ID and metadata
   */
  async publishTweet(userId: string, content: string, images: Image[] = []): Promise<TweetResult> {
    // Validate content before publishing
    const validation = this.validateContent(content, images);
    if (!validation.valid) {
      throw new Error(`Validation failed: ${validation.errors.map(e => e.message).join(', ')}`);
    }

    // Get user's Twitter connection
    const connection = await platformConnectionService.getConnection(userId, 'twitter');
    if (!connection) {
      throw new Error('Twitter account not connected. Please connect your Twitter account first.');
    }

    // Check if token is expired and refresh if needed
    if (connection.tokenExpiresAt && new Date() >= connection.tokenExpiresAt) {
      await platformConnectionService.refreshToken('twitter', userId);
      // Get updated connection
      const updatedConnection = await platformConnectionService.getConnection(userId, 'twitter');
      if (!updatedConnection) {
        throw new Error('Failed to refresh Twitter connection');
      }
    }

    try {
      // Upload images if provided
      let mediaIds: string[] = [];
      if (images.length > 0) {
        mediaIds = await this.uploadMedia(connection.accessToken, images);
      }

      // Create tweet
      const tweetData = await this.createTweet(connection.accessToken, content, mediaIds);

      return {
        id: tweetData.id,
        text: tweetData.text,
        createdAt: new Date(tweetData.created_at || new Date()),
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to publish tweet: ${error.message}`);
      }
      throw new Error('Failed to publish tweet: Unknown error');
    }
  }

  /**
   * Validate content against Twitter requirements
   * @param content - The tweet text content
   * @param images - Optional array of images
   * @returns Validation result with errors and warnings
   */
  validateContent(content: string, images: Image[] = []): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Validate text length
    if (!content || content.trim().length === 0) {
      errors.push({
        field: 'content',
        message: 'Tweet content cannot be empty',
        code: 'TWITTER_EMPTY_CONTENT',
      });
    }

    if (content.length > this.MAX_TEXT_LENGTH) {
      errors.push({
        field: 'content',
        message: `Tweet exceeds maximum length of ${this.MAX_TEXT_LENGTH} characters (current: ${content.length})`,
        code: 'TWITTER_TEXT_TOO_LONG',
      });
    }

    // Validate image count
    if (images.length > this.MAX_IMAGES) {
      errors.push({
        field: 'images',
        message: `Twitter allows a maximum of ${this.MAX_IMAGES} images per tweet (provided: ${images.length})`,
        code: 'TWITTER_TOO_MANY_IMAGES',
      });
    }

    // Warnings for optimal content
    if (content.length > 240) {
      warnings.push({
        field: 'content',
        message: 'Tweet is close to character limit',
        suggestion: 'Consider shortening your tweet for better readability',
      });
    }

    if (images.length === 0 && content.length < 100) {
      warnings.push({
        field: 'content',
        message: 'Short tweet without images',
        suggestion: 'Consider adding images or more content for better engagement',
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Get metrics for a published tweet
   * @param userId - The user ID
   * @param tweetId - The tweet ID
   * @returns Twitter metrics
   */
  async getMetrics(userId: string, tweetId: string): Promise<TwitterMetrics> {
    // Get user's Twitter connection
    const connection = await platformConnectionService.getConnection(userId, 'twitter');
    if (!connection) {
      throw new Error('Twitter account not connected');
    }

    try {
      const metrics = await this.fetchTweetMetrics(connection.accessToken, tweetId);

      return {
        tweetId,
        likes: metrics.public_metrics?.like_count || 0,
        retweets: metrics.public_metrics?.retweet_count || 0,
        replies: metrics.public_metrics?.reply_count || 0,
        impressions: metrics.public_metrics?.impression_count || 0,
        engagementRate: this.calculateEngagementRate(metrics.public_metrics),
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to get tweet metrics: ${error.message}`);
      }
      throw new Error('Failed to get tweet metrics: Unknown error');
    }
  }

  // Private helper methods

  private async uploadMedia(accessToken: string, images: Image[]): Promise<string[]> {
    const mediaIds: string[] = [];

    for (const image of images) {
      try {
        // Download image data
        const imageData = await this.downloadImage(image.url);

        // Upload to Twitter
        const mediaId = await this.uploadImageToTwitter(accessToken, imageData);
        mediaIds.push(mediaId);
      } catch (error) {
        console.error(`Failed to upload image ${image.id}:`, error);
        throw new Error(`Failed to upload image: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return mediaIds;
  }

  private async downloadImage(url: string): Promise<Buffer> {
    // In a real implementation, this would download the image
    // For now, we'll throw an error indicating this needs server-side implementation
    throw new Error('Image download requires server-side implementation');
  }

  private async uploadImageToTwitter(accessToken: string, imageData: Buffer): Promise<string> {
    // In a real implementation, this would upload to Twitter's media endpoint
    // Twitter API v2 media upload: POST https://upload.twitter.com/1.1/media/upload.json
    throw new Error('Twitter media upload requires server-side implementation');
  }

  private async createTweet(accessToken: string, text: string, mediaIds: string[]): Promise<any> {
    // In a real implementation, this would call Twitter API v2
    // POST https://api.twitter.com/2/tweets
    const endpoint = 'https://api.twitter.com/2/tweets';
    
    const body: any = { text };
    if (mediaIds.length > 0) {
      body.media = { media_ids: mediaIds };
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || errorData.title || `Twitter API error: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
  }

  private async fetchTweetMetrics(accessToken: string, tweetId: string): Promise<any> {
    // In a real implementation, this would call Twitter API v2
    // GET https://api.twitter.com/2/tweets/:id?tweet.fields=public_metrics
    const endpoint = `https://api.twitter.com/2/tweets/${tweetId}?tweet.fields=public_metrics`;

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.detail || errorData.title || `Twitter API error: ${response.status}`);
    }

    const data = await response.json();
    return data.data;
  }

  private calculateEngagementRate(publicMetrics: any): number {
    if (!publicMetrics) return 0;

    const { like_count = 0, retweet_count = 0, reply_count = 0, impression_count = 0 } = publicMetrics;
    
    if (impression_count === 0) return 0;

    const totalEngagements = like_count + retweet_count + reply_count;
    return (totalEngagements / impression_count) * 100;
  }
}

// Export singleton instance
export const twitterPublisher = new TwitterPublisher();
