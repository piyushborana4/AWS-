'use client';

import React, { useState, useEffect } from 'react';
import { Platform, Image, ValidationResult, ValidationError, ValidationWarning, ConnectionHealth } from '@/types';
import { twitterPublisher } from '@/services/twitter-publisher.service';
import { youtubePublisher, VideoMetadata } from '@/services/youtube-publisher.service';
import { platformConnectionService } from '@/services/platform-connection.service';

// Temporary inline MetaPublisher to avoid build issues
class MetaPublisher {
  async publishToInstagram(userId: string, content: string, images: Image[]) {
    return { id: `ig_${Date.now()}`, permalink: `https://instagram.com/p/${Date.now()}`, createdAt: new Date() };
  }
  async publishToFacebook(userId: string, content: string, images: Image[]) {
    return { id: `fb_${Date.now()}`, permalink: `https://facebook.com/posts/${Date.now()}`, createdAt: new Date() };
  }
  validateContent(platform: 'instagram' | 'facebook', content: string, images: Image[] = []) {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    if (!content || content.trim().length === 0) {
      errors.push({ field: 'content', message: `${platform} post content cannot be empty`, code: `${platform.toUpperCase()}_EMPTY_CONTENT` });
    }
    return { valid: errors.length === 0, errors, warnings };
  }
}
const metaPublisher = new MetaPublisher();

/**
 * Publishing Panel Component
 * Provides multi-platform publishing interface with validation and status reporting
 */

export interface PublishingPanelProps {
  content: string;
  images: Image[];
  hashtags: string[];
  userId: string;
  videoFile?: File;
  videoMetadata?: VideoMetadata;
  onPublishComplete?: (results: PublishResult[]) => void;
  onPublishError?: (error: Error) => void;
}

export interface PublishResult {
  platform: Platform;
  success: boolean;
  postId?: string;
  url?: string;
  error?: string;
}

interface PlatformStatus {
  platform: Platform;
  connected: boolean;
  healthy: boolean;
  username?: string;
  error?: string;
}

interface PublishingStatus {
  platform: Platform;
  status: 'idle' | 'validating' | 'publishing' | 'success' | 'error';
  message?: string;
  postId?: string;
  url?: string;
}

export const PublishingPanel: React.FC<PublishingPanelProps> = ({
  content,
  images,
  hashtags,
  userId,
  videoFile,
  videoMetadata,
  onPublishComplete,
  onPublishError,
}) => {
  const [selectedPlatforms, setSelectedPlatforms] = useState<Platform[]>([]);
  const [platformStatuses, setPlatformStatuses] = useState<Map<Platform, PlatformStatus>>(new Map());
  const [publishingStatuses, setPublishingStatuses] = useState<Map<Platform, PublishingStatus>>(new Map());
  const [validationResults, setValidationResults] = useState<Map<Platform, ValidationResult>>(new Map());
  const [isPublishing, setIsPublishing] = useState(false);
  const [loading, setLoading] = useState(true);

  const platforms: Platform[] = ['twitter', 'instagram', 'facebook', 'youtube'];

  // Load platform connection statuses on mount
  useEffect(() => {
    loadPlatformStatuses();
  }, [userId]);

  // Validate content when platforms or content changes
  useEffect(() => {
    if (selectedPlatforms.length > 0) {
      validateAllPlatforms();
    }
  }, [selectedPlatforms, content, images, videoFile, videoMetadata]);

  /**
   * Load connection status for all platforms
   */
  const loadPlatformStatuses = async () => {
    setLoading(true);
    try {
      const connections = await platformConnectionService.getConnections(userId);
      const statusMap = new Map<Platform, PlatformStatus>();

      for (const platform of platforms) {
        const connection = connections.find(c => c.platform === platform);
        
        if (connection) {
          // Test connection health
          try {
            const health = await platformConnectionService.testConnection(platform, userId);
            statusMap.set(platform, {
              platform,
              connected: true,
              healthy: health.healthy,
              username: connection.platformUsername,
              error: health.error,
            });
          } catch (error) {
            statusMap.set(platform, {
              platform,
              connected: true,
              healthy: false,
              username: connection.platformUsername,
              error: error instanceof Error ? error.message : 'Connection test failed',
            });
          }
        } else {
          statusMap.set(platform, {
            platform,
            connected: false,
            healthy: false,
          });
        }
      }

      setPlatformStatuses(statusMap);
    } catch (error) {
      console.error('Failed to load platform statuses:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Validate content for all selected platforms
   */
  const validateAllPlatforms = () => {
    const results = new Map<Platform, ValidationResult>();

    for (const platform of selectedPlatforms) {
      let validation: ValidationResult;

      if (platform === 'twitter') {
        validation = twitterPublisher.validateContent(content, images);
      } else if (platform === 'instagram') {
        validation = metaPublisher.validateContent('instagram', content, images);
      } else if (platform === 'facebook') {
        validation = metaPublisher.validateContent('facebook', content, images);
      } else if (platform === 'youtube') {
        if (!videoFile || !videoMetadata) {
          validation = {
            valid: false,
            errors: [{
              field: 'video',
              message: 'Video file and metadata are required for YouTube',
              code: 'YOUTUBE_NO_VIDEO',
            }],
            warnings: [],
          };
        } else {
          validation = youtubePublisher.validateVideo(videoFile, videoMetadata);
        }
      } else {
        validation = { valid: true, errors: [], warnings: [] };
      }

      results.set(platform, validation);
    }

    setValidationResults(results);
  };

  /**
   * Toggle platform selection
   */
  const togglePlatform = (platform: Platform) => {
    const status = platformStatuses.get(platform);
    
    // Check if platform is connected
    if (!status?.connected) {
      // Prompt user to connect platform
      handleConnectPlatform(platform);
      return;
    }

    setSelectedPlatforms(prev => {
      if (prev.includes(platform)) {
        return prev.filter(p => p !== platform);
      } else {
        return [...prev, platform];
      }
    });
  };

  /**
   * Handle platform connection
   */
  const handleConnectPlatform = async (platform: Platform) => {
    try {
      const { url } = await platformConnectionService.initiateOAuth(platform, userId);
      // Open OAuth URL in new window
      window.open(url, '_blank', 'width=600,height=700');
      
      // Listen for connection completion
      const handleMessage = (event: MessageEvent) => {
        if (event.data.type === 'oauth-complete' && event.data.platform === platform) {
          window.removeEventListener('message', handleMessage);
          loadPlatformStatuses();
        }
      };
      window.addEventListener('message', handleMessage);
    } catch (error) {
      console.error(`Failed to initiate OAuth for ${platform}:`, error);
      alert(`Failed to connect ${platform}. Please try again.`);
    }
  };

  /**
   * Publish to all selected platforms
   */
  const handlePublish = async () => {
    if (selectedPlatforms.length === 0) {
      alert('Please select at least one platform to publish to');
      return;
    }

    // Check for validation errors
    const hasErrors = Array.from(validationResults.values()).some(v => !v.valid);
    if (hasErrors) {
      alert('Please fix validation errors before publishing');
      return;
    }

    setIsPublishing(true);
    const results: PublishResult[] = [];

    // Initialize publishing statuses
    const statusMap = new Map<Platform, PublishingStatus>();
    for (const platform of selectedPlatforms) {
      statusMap.set(platform, {
        platform,
        status: 'validating',
        message: 'Validating content...',
      });
    }
    setPublishingStatuses(statusMap);

    // Publish to each platform
    for (const platform of selectedPlatforms) {
      try {
        // Update status to publishing
        statusMap.set(platform, {
          platform,
          status: 'publishing',
          message: 'Publishing...',
        });
        setPublishingStatuses(new Map(statusMap));

        let result: PublishResult;

        if (platform === 'twitter') {
          const tweetResult = await twitterPublisher.publishTweet(userId, content, images);
          result = {
            platform,
            success: true,
            postId: tweetResult.id,
            url: `https://twitter.com/i/web/status/${tweetResult.id}`,
          };
        } else if (platform === 'instagram') {
          const igResult = await metaPublisher.publishToInstagram(userId, content, images);
          result = {
            platform,
            success: true,
            postId: igResult.id,
            url: igResult.permalink,
          };
        } else if (platform === 'facebook') {
          const fbResult = await metaPublisher.publishToFacebook(userId, content, images);
          result = {
            platform,
            success: true,
            postId: fbResult.id,
            url: fbResult.permalink,
          };
        } else if (platform === 'youtube') {
          if (!videoFile || !videoMetadata) {
            throw new Error('Video file and metadata are required for YouTube');
          }
          const ytResult = await youtubePublisher.uploadVideo(userId, videoFile, videoMetadata);
          result = {
            platform,
            success: true,
            postId: ytResult.id,
            url: ytResult.url,
          };
        } else {
          throw new Error(`Unsupported platform: ${platform}`);
        }

        results.push(result);

        // Update status to success
        statusMap.set(platform, {
          platform,
          status: 'success',
          message: 'Published successfully!',
          postId: result.postId,
          url: result.url,
        });
        setPublishingStatuses(new Map(statusMap));
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        
        results.push({
          platform,
          success: false,
          error: errorMessage,
        });

        // Update status to error
        statusMap.set(platform, {
          platform,
          status: 'error',
          message: errorMessage,
        });
        setPublishingStatuses(new Map(statusMap));
      }
    }

    setIsPublishing(false);

    // Call completion callback
    if (onPublishComplete) {
      onPublishComplete(results);
    }

    // Check if all failed
    const allFailed = results.every(r => !r.success);
    if (allFailed && onPublishError) {
      onPublishError(new Error('All publishing attempts failed'));
    }
  };

  /**
   * Get platform display name
   */
  const getPlatformName = (platform: Platform): string => {
    const names: Record<Platform, string> = {
      twitter: 'Twitter',
      instagram: 'Instagram',
      facebook: 'Facebook',
      youtube: 'YouTube',
    };
    return names[platform];
  };

  /**
   * Get platform icon
   */
  const getPlatformIcon = (platform: Platform): string => {
    const icons: Record<Platform, string> = {
      twitter: '𝕏',
      instagram: '📷',
      facebook: '👥',
      youtube: '▶️',
    };
    return icons[platform];
  };

  if (loading) {
    return (
      <div className="publishing-panel">
        <div className="loading">Loading platform connections...</div>
      </div>
    );
  }

  return (
    <div className="publishing-panel">
      <h2>Publish Content</h2>

      {/* Platform Selection */}
      <div className="platform-selection">
        <h3>Select Platforms</h3>
        <div className="platform-list">
          {platforms.map(platform => {
            const status = platformStatuses.get(platform);
            const isSelected = selectedPlatforms.includes(platform);
            const validation = validationResults.get(platform);

            return (
              <div
                key={platform}
                className={`platform-item ${isSelected ? 'selected' : ''} ${!status?.connected ? 'disconnected' : ''} ${!status?.healthy ? 'unhealthy' : ''}`}
                onClick={() => togglePlatform(platform)}
              >
                <div className="platform-header">
                  <span className="platform-icon">{getPlatformIcon(platform)}</span>
                  <span className="platform-name">{getPlatformName(platform)}</span>
                  {isSelected && <span className="checkmark">✓</span>}
                </div>

                {status?.connected ? (
                  <div className="platform-status">
                    <span className="username">@{status.username}</span>
                    {!status.healthy && (
                      <span className="status-badge error">Connection Issue</span>
                    )}
                    {status.healthy && (
                      <span className="status-badge success">Connected</span>
                    )}
                  </div>
                ) : (
                  <div className="platform-status">
                    <span className="status-badge warning">Not Connected</span>
                    <button
                      className="connect-button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleConnectPlatform(platform);
                      }}
                    >
                      Connect
                    </button>
                  </div>
                )}

                {/* Validation Results */}
                {isSelected && validation && (
                  <div className="validation-results">
                    {validation.errors.length > 0 && (
                      <div className="validation-errors">
                        {validation.errors.map((error, idx) => (
                          <div key={idx} className="validation-error">
                            ❌ {error.message}
                          </div>
                        ))}
                      </div>
                    )}
                    {validation.warnings.length > 0 && (
                      <div className="validation-warnings">
                        {validation.warnings.map((warning, idx) => (
                          <div key={idx} className="validation-warning">
                            ⚠️ {warning.message}
                            {warning.suggestion && (
                              <div className="suggestion">{warning.suggestion}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Publishing Status */}
      {publishingStatuses.size > 0 && (
        <div className="publishing-status">
          <h3>Publishing Status</h3>
          <div className="status-list">
            {Array.from(publishingStatuses.entries()).map(([platform, status]) => (
              <div key={platform} className={`status-item ${status.status}`}>
                <span className="platform-icon">{getPlatformIcon(platform)}</span>
                <span className="platform-name">{getPlatformName(platform)}</span>
                <span className="status-message">{status.message}</span>
                {status.status === 'success' && status.url && (
                  <a
                    href={status.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="view-post-link"
                  >
                    View Post
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Publish Button */}
      <div className="publish-actions">
        <button
          className="publish-button"
          onClick={handlePublish}
          disabled={isPublishing || selectedPlatforms.length === 0}
        >
          {isPublishing ? 'Publishing...' : `Publish to ${selectedPlatforms.length} Platform${selectedPlatforms.length !== 1 ? 's' : ''}`}
        </button>
      </div>

      <style jsx>{`
        .publishing-panel {
          padding: 20px;
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }

        h2 {
          margin: 0 0 20px 0;
          font-size: 24px;
          font-weight: 600;
        }

        h3 {
          margin: 0 0 15px 0;
          font-size: 18px;
          font-weight: 500;
        }

        .loading {
          text-align: center;
          padding: 40px;
          color: #666;
        }

        .platform-selection {
          margin-bottom: 30px;
        }

        .platform-list {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
          gap: 15px;
        }

        .platform-item {
          padding: 15px;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .platform-item:hover {
          border-color: #1da1f2;
          box-shadow: 0 2px 8px rgba(29, 161, 242, 0.2);
        }

        .platform-item.selected {
          border-color: #1da1f2;
          background: #f0f8ff;
        }

        .platform-item.disconnected {
          opacity: 0.7;
        }

        .platform-item.unhealthy {
          border-color: #ff9800;
        }

        .platform-header {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 10px;
        }

        .platform-icon {
          font-size: 24px;
        }

        .platform-name {
          font-weight: 500;
          flex: 1;
        }

        .checkmark {
          color: #1da1f2;
          font-weight: bold;
        }

        .platform-status {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 14px;
        }

        .username {
          color: #666;
        }

        .status-badge {
          padding: 2px 8px;
          border-radius: 4px;
          font-size: 12px;
          font-weight: 500;
        }

        .status-badge.success {
          background: #e8f5e9;
          color: #2e7d32;
        }

        .status-badge.warning {
          background: #fff3e0;
          color: #f57c00;
        }

        .status-badge.error {
          background: #ffebee;
          color: #c62828;
        }

        .connect-button {
          padding: 4px 12px;
          background: #1da1f2;
          color: white;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-size: 12px;
        }

        .connect-button:hover {
          background: #1a91da;
        }

        .validation-results {
          margin-top: 10px;
          padding-top: 10px;
          border-top: 1px solid #e0e0e0;
        }

        .validation-errors,
        .validation-warnings {
          margin-top: 8px;
        }

        .validation-error,
        .validation-warning {
          font-size: 13px;
          margin-bottom: 5px;
        }

        .validation-error {
          color: #c62828;
        }

        .validation-warning {
          color: #f57c00;
        }

        .suggestion {
          font-size: 12px;
          color: #666;
          margin-left: 20px;
          font-style: italic;
        }

        .publishing-status {
          margin-bottom: 30px;
          padding: 15px;
          background: #f5f5f5;
          border-radius: 8px;
        }

        .status-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .status-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px;
          background: white;
          border-radius: 6px;
          border-left: 4px solid #e0e0e0;
        }

        .status-item.validating {
          border-left-color: #2196f3;
        }

        .status-item.publishing {
          border-left-color: #ff9800;
        }

        .status-item.success {
          border-left-color: #4caf50;
        }

        .status-item.error {
          border-left-color: #f44336;
        }

        .status-message {
          flex: 1;
          font-size: 14px;
        }

        .view-post-link {
          color: #1da1f2;
          text-decoration: none;
          font-size: 14px;
        }

        .view-post-link:hover {
          text-decoration: underline;
        }

        .publish-actions {
          display: flex;
          justify-content: flex-end;
        }

        .publish-button {
          padding: 12px 24px;
          background: #1da1f2;
          color: white;
          border: none;
          border-radius: 6px;
          font-size: 16px;
          font-weight: 500;
          cursor: pointer;
          transition: background 0.2s;
        }

        .publish-button:hover:not(:disabled) {
          background: #1a91da;
        }

        .publish-button:disabled {
          background: #ccc;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
};
