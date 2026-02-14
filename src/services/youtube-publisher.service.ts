import { ValidationResult, ValidationError, ValidationWarning } from '@/types';
import { platformConnectionService } from './platform-connection.service';

/**
 * YouTube Publisher Service
 * Handles uploading videos to YouTube using YouTube Data API v3
 */

export interface VideoMetadata {
  title: string;
  description: string;
  tags?: string[];
  categoryId?: string;
  privacyStatus: 'public' | 'private' | 'unlisted';
  thumbnail?: string;
}

export interface YouTubeResult {
  id: string;
  url: string;
  uploadedAt: Date;
}

export interface YouTubeMetrics {
  videoId: string;
  views: number;
  likes: number;
  dislikes: number;
  comments: number;
  shares: number;
  watchTime: number;
  averageViewDuration: number;
  engagementRate: number;
}

export class YouTubePublisher {
  private readonly MAX_TITLE_LENGTH = 100;
  private readonly MAX_DESCRIPTION_LENGTH = 5000;
  private readonly MAX_TAGS = 500;
  private readonly MAX_TAG_LENGTH = 30;
  private readonly MAX_VIDEO_SIZE = 256 * 1024 * 1024 * 1024; // 256 GB
  private readonly SUPPORTED_VIDEO_FORMATS = [
    'video/mp4',
    'video/mpeg',
    'video/quicktime',
    'video/x-msvideo',
    'video/x-ms-wmv',
    'video/x-flv',
    'video/webm',
    'video/3gpp',
  ];
  private readonly API_VERSION = 'v3';

  /**
   * Upload video to YouTube
   * @param userId - The user ID
   * @param video - The video file
   * @param metadata - Video metadata (title, description, tags, etc.)
   * @returns YouTube result with video ID and URL
   */
  async uploadVideo(userId: string, video: File, metadata: VideoMetadata): Promise<YouTubeResult> {
    // Validate video before uploading
    const validation = this.validateVideo(video, metadata);
    if (!validation.valid) {
      throw new Error(`Validation failed: ${validation.errors.map(e => e.message).join(', ')}`);
    }

    // Get user's YouTube connection
    const connection = await platformConnectionService.getConnection(userId, 'youtube');
    if (!connection) {
      throw new Error('YouTube account not connected. Please connect your YouTube account first.');
    }

    try {
      // Initialize resumable upload
      const uploadUrl = await this.initializeResumableUpload(
        connection.accessToken,
        metadata
      );

      // Upload video file using resumable upload
      const videoId = await this.uploadVideoFile(uploadUrl, video);

      // Set thumbnail if provided
      if (metadata.thumbnail) {
        await this.setThumbnail(connection.accessToken, videoId, metadata.thumbnail);
      }

      return {
        id: videoId,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        uploadedAt: new Date(),
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to upload to YouTube: ${error.message}`);
      }
      throw new Error('Failed to upload to YouTube: Unknown error');
    }
  }

  /**
   * Validate video file and metadata
   * @param video - The video file
   * @param metadata - Video metadata
   * @returns Validation result with errors and warnings
   */
  validateVideo(video: File, metadata: VideoMetadata): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Validate video file
    if (!video) {
      errors.push({
        field: 'video',
        message: 'Video file is required',
        code: 'YOUTUBE_NO_VIDEO',
      });
    } else {
      // Validate file type
      if (!this.SUPPORTED_VIDEO_FORMATS.includes(video.type)) {
        errors.push({
          field: 'video',
          message: `Unsupported video format: ${video.type}. Supported formats: ${this.SUPPORTED_VIDEO_FORMATS.join(', ')}`,
          code: 'YOUTUBE_INVALID_FORMAT',
        });
      }

      // Validate file size
      if (video.size > this.MAX_VIDEO_SIZE) {
        errors.push({
          field: 'video',
          message: `Video file exceeds maximum size of ${this.MAX_VIDEO_SIZE / (1024 * 1024 * 1024)} GB (current: ${(video.size / (1024 * 1024 * 1024)).toFixed(2)} GB)`,
          code: 'YOUTUBE_FILE_TOO_LARGE',
        });
      }

      // Warning for large files
      if (video.size > 2 * 1024 * 1024 * 1024) { // 2 GB
        warnings.push({
          field: 'video',
          message: 'Large video file',
          suggestion: 'Upload may take a long time. Consider compressing the video.',
        });
      }
    }

    // Validate metadata
    if (!metadata.title || metadata.title.trim().length === 0) {
      errors.push({
        field: 'title',
        message: 'Video title is required',
        code: 'YOUTUBE_NO_TITLE',
      });
    } else if (metadata.title.length > this.MAX_TITLE_LENGTH) {
      errors.push({
        field: 'title',
        message: `Title exceeds maximum length of ${this.MAX_TITLE_LENGTH} characters (current: ${metadata.title.length})`,
        code: 'YOUTUBE_TITLE_TOO_LONG',
      });
    }

    if (!metadata.description || metadata.description.trim().length === 0) {
      warnings.push({
        field: 'description',
        message: 'No description provided',
        suggestion: 'Adding a description helps with discoverability',
      });
    } else if (metadata.description.length > this.MAX_DESCRIPTION_LENGTH) {
      errors.push({
        field: 'description',
        message: `Description exceeds maximum length of ${this.MAX_DESCRIPTION_LENGTH} characters (current: ${metadata.description.length})`,
        code: 'YOUTUBE_DESCRIPTION_TOO_LONG',
      });
    }

    // Validate tags
    if (metadata.tags && metadata.tags.length > 0) {
      const totalTagsLength = metadata.tags.join('').length;
      if (totalTagsLength > this.MAX_TAGS) {
        errors.push({
          field: 'tags',
          message: `Total tags length exceeds maximum of ${this.MAX_TAGS} characters (current: ${totalTagsLength})`,
          code: 'YOUTUBE_TAGS_TOO_LONG',
        });
      }

      const longTags = metadata.tags.filter(tag => tag.length > this.MAX_TAG_LENGTH);
      if (longTags.length > 0) {
        errors.push({
          field: 'tags',
          message: `Some tags exceed maximum length of ${this.MAX_TAG_LENGTH} characters: ${longTags.join(', ')}`,
          code: 'YOUTUBE_TAG_TOO_LONG',
        });
      }
    } else {
      warnings.push({
        field: 'tags',
        message: 'No tags provided',
        suggestion: 'Adding tags helps with discoverability',
      });
    }

    if (!metadata.privacyStatus) {
      warnings.push({
        field: 'privacyStatus',
        message: 'No privacy status specified',
        suggestion: 'Privacy status will default to "public"',
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Get video statistics from YouTube
   * @param userId - The user ID
   * @param videoId - The YouTube video ID
   * @returns YouTube metrics
   */
  async getVideoStatistics(userId: string, videoId: string): Promise<YouTubeMetrics> {
    const connection = await platformConnectionService.getConnection(userId, 'youtube');
    if (!connection) {
      throw new Error('YouTube account not connected');
    }

    try {
      const statistics = await this.fetchVideoStatistics(connection.accessToken, videoId);

      return {
        videoId,
        views: parseInt(statistics.viewCount || '0', 10),
        likes: parseInt(statistics.likeCount || '0', 10),
        dislikes: parseInt(statistics.dislikeCount || '0', 10),
        comments: parseInt(statistics.commentCount || '0', 10),
        shares: 0, // YouTube API doesn't provide share count directly
        watchTime: 0, // Requires YouTube Analytics API
        averageViewDuration: 0, // Requires YouTube Analytics API
        engagementRate: this.calculateEngagementRate(
          parseInt(statistics.likeCount || '0', 10) + parseInt(statistics.commentCount || '0', 10),
          parseInt(statistics.viewCount || '0', 10)
        ),
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to get YouTube statistics: ${error.message}`);
      }
      throw new Error('Failed to get YouTube statistics: Unknown error');
    }
  }

  // Private helper methods

  private async initializeResumableUpload(
    accessToken: string,
    metadata: VideoMetadata
  ): Promise<string> {
    // POST https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status
    const endpoint = `https://www.googleapis.com/upload/youtube/${this.API_VERSION}/videos?uploadType=resumable&part=snippet,status`;

    const body = {
      snippet: {
        title: metadata.title,
        description: metadata.description || '',
        tags: metadata.tags || [],
        categoryId: metadata.categoryId || '22', // Default to "People & Blogs"
      },
      status: {
        privacyStatus: metadata.privacyStatus || 'public',
      },
    };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Upload-Content-Type': 'video/*',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `Failed to initialize upload: ${response.status}`);
    }

    // Get upload URL from Location header
    const uploadUrl = response.headers.get('Location');
    if (!uploadUrl) {
      throw new Error('No upload URL returned from YouTube API');
    }

    return uploadUrl;
  }

  private async uploadVideoFile(uploadUrl: string, video: File): Promise<string> {
    // Upload video file in chunks for resumable upload
    const chunkSize = 256 * 1024; // 256 KB chunks
    let offset = 0;

    while (offset < video.size) {
      const chunk = video.slice(offset, offset + chunkSize);
      const isLastChunk = offset + chunkSize >= video.size;

      const response = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Length': chunk.size.toString(),
          'Content-Range': `bytes ${offset}-${offset + chunk.size - 1}/${video.size}`,
        },
        body: chunk,
      });

      if (isLastChunk) {
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(errorData.error?.message || `Failed to upload video: ${response.status}`);
        }

        const data = await response.json();
        return data.id;
      } else {
        // Check for resumable upload status (308 Resume Incomplete)
        if (response.status !== 308) {
          throw new Error(`Unexpected response during upload: ${response.status}`);
        }
      }

      offset += chunkSize;
    }

    throw new Error('Upload completed but no video ID returned');
  }

  private async setThumbnail(
    accessToken: string,
    videoId: string,
    thumbnailUrl: string
  ): Promise<void> {
    // Download thumbnail
    const thumbnailResponse = await fetch(thumbnailUrl);
    if (!thumbnailResponse.ok) {
      throw new Error('Failed to download thumbnail');
    }

    const thumbnailBlob = await thumbnailResponse.blob();

    // POST https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId={videoId}
    const endpoint = `https://www.googleapis.com/upload/youtube/${this.API_VERSION}/thumbnails/set?videoId=${videoId}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': thumbnailBlob.type,
      },
      body: thumbnailBlob,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `Failed to set thumbnail: ${response.status}`);
    }
  }

  private async fetchVideoStatistics(accessToken: string, videoId: string): Promise<any> {
    // GET https://www.googleapis.com/youtube/v3/videos?part=statistics&id={videoId}
    const endpoint = `https://www.googleapis.com/youtube/${this.API_VERSION}/videos?part=statistics&id=${videoId}`;

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `Failed to fetch video statistics: ${response.status}`);
    }

    const data = await response.json();
    if (!data.items || data.items.length === 0) {
      throw new Error('Video not found');
    }

    return data.items[0].statistics;
  }

  private calculateEngagementRate(engagements: number, views: number): number {
    if (views === 0) return 0;
    return (engagements / views) * 100;
  }
}

// Export singleton instance
export const youtubePublisher = new YouTubePublisher();
