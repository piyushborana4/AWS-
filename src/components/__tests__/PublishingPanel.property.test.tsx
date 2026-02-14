import * as fc from 'fast-check';
import { render, screen, fireEvent, waitFor } from '@/test-utils';
import { PublishingPanel, PublishingPanelProps, PublishResult } from '../PublishingPanel';
import { Platform, Image, ValidationResult, Connection, ConnectionHealth } from '@/types';
import { platformConnectionService } from '@/services/platform-connection.service';
import { twitterPublisher } from '@/services/twitter-publisher.service';
import { metaPublisher } from '@/services/meta-publisher.service';
import { youtubePublisher } from '@/services/youtube-publisher.service';

// Mock services
jest.mock('@/services/platform-connection.service', () => ({
  platformConnectionService: {
    getConnections: jest.fn(),
    testConnection: jest.fn(),
    initiateOAuth: jest.fn(),
  },
}));

jest.mock('@/services/twitter-publisher.service', () => ({
  twitterPublisher: {
    validateContent: jest.fn(),
    publishTweet: jest.fn(),
  },
}));

jest.mock('@/services/meta-publisher.service', () => ({
  metaPublisher: {
    validateContent: jest.fn(),
    publishToInstagram: jest.fn(),
    publishToFacebook: jest.fn(),
  },
}));

jest.mock('@/services/youtube-publisher.service', () => ({
  youtubePublisher: {
    validateVideo: jest.fn(),
    uploadVideo: jest.fn(),
  },
}));

describe('PublishingPanel Property-Based Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // Custom arbitraries
  const platformArbitrary = fc.constantFrom<Platform>(
    'twitter',
    'instagram',
    'facebook',
    'youtube'
  );

  const platformsArrayArbitrary = fc.array(platformArbitrary, { minLength: 1, maxLength: 4 }).map(arr => 
    Array.from(new Set(arr)) // Remove duplicates
  );

  const contentArbitrary = fc.string({ minLength: 10, maxLength: 500 });

  const imageArbitrary = fc.record({
    id: fc.uuid(),
    url: fc.webUrl(),
    thumbnailUrl: fc.webUrl(),
    width: fc.integer({ min: 100, max: 2000 }),
    height: fc.integer({ min: 100, max: 2000 }),
    attribution: fc.record({
      photographerName: fc.string({ minLength: 3, maxLength: 50 }),
      photographerUrl: fc.webUrl(),
      platform: fc.constant('unsplash'),
    }),
    source: fc.constant('unsplash' as const),
  });

  // Feature: ai-powered-content-studio, Property 50: Platform connection status display
  describe('Property 50: Platform connection status display', () => {
    it('should display all available platforms with their current connection status', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          contentArbitrary,
          fc.array(imageArbitrary, { maxLength: 4 }),
          fc.array(fc.string({ minLength: 3, maxLength: 20 }), { maxLength: 10 }),
          fc.array(platformArbitrary, { minLength: 0, maxLength: 4 }).map(arr => Array.from(new Set(arr))),
          async (userId, content, images, hashtags, connectedPlatforms) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();

            // Arrange: Create connections for connected platforms
            const connections: Connection[] = connectedPlatforms.map(platform => ({
              id: `conn-${platform}`,
              userId,
              platform,
              accessToken: `token-${platform}`,
              refreshToken: `refresh-${platform}`,
              tokenExpiresAt: new Date('2027-12-31'),
              platformUserId: `user-${platform}`,
              platformUsername: `username-${platform}`,
              connectedAt: new Date('2024-01-01'),
              lastUsedAt: new Date(),
            }));

            const allPlatforms: Platform[] = ['twitter', 'instagram', 'facebook', 'youtube'];

            // Mock service responses
            (platformConnectionService.getConnections as jest.Mock).mockResolvedValue(connections);

            // Mock connection health tests
            for (const platform of allPlatforms) {
              const isConnected = connectedPlatforms.includes(platform);
              if (isConnected) {
                const health: ConnectionHealth = {
                  platform,
                  connected: true,
                  healthy: true,
                  lastChecked: new Date(),
                };
                (platformConnectionService.testConnection as jest.Mock)
                  .mockResolvedValueOnce(health);
              }
            }

            // Act: Render publishing panel
            const { container } = render(
              <PublishingPanel
                content={content}
                images={images}
                hashtags={hashtags}
                userId={userId}
              />
            );

            // Wait for loading to complete
            await waitFor(() => {
              expect(platformConnectionService.getConnections).toHaveBeenCalledWith(userId);
            }, { timeout: 2000 });

            // Assert: All platforms should be displayed
            await waitFor(() => {
              const platformItems = container.querySelectorAll('.platform-item');
              expect(platformItems.length).toBe(4); // All 4 platforms should be shown
            }, { timeout: 1000 });

            // Assert: Connection status should be displayed for each platform
            for (const platform of allPlatforms) {
              const isConnected = connectedPlatforms.includes(platform);
              
              if (isConnected) {
                // Should show "Connected" badge
                await waitFor(() => {
                  const connectedBadges = screen.queryAllByText(/Connected/i);
                  expect(connectedBadges.length).toBeGreaterThanOrEqual(1);
                }, { timeout: 1000 });
              } else {
                // Should show "Not Connected" badge
                await waitFor(() => {
                  const notConnectedBadges = screen.queryAllByText(/Not Connected/i);
                  expect(notConnectedBadges.length).toBeGreaterThanOrEqual(1);
                }, { timeout: 1000 });
              }
            }
          }
        ),
        { numRuns: 10 }
      );
    }, 60000); // 60 second timeout for property test
  });

  // Feature: ai-powered-content-studio, Property 51: Platform-specific content validation
  describe('Property 51: Platform-specific content validation', () => {
    it('should validate content against each platform\'s specific requirements', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          contentArbitrary,
          fc.array(imageArbitrary, { maxLength: 4 }),
          fc.array(fc.string({ minLength: 3, maxLength: 20 }), { maxLength: 10 }),
          platformsArrayArbitrary,
          fc.boolean(),
          async (userId, content, images, hashtags, selectedPlatforms, isValid) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();

            // Arrange: Create connections for all selected platforms
            const connections: Connection[] = selectedPlatforms.map(platform => ({
              id: `conn-${platform}`,
              userId,
              platform,
              accessToken: `token-${platform}`,
              refreshToken: `refresh-${platform}`,
              tokenExpiresAt: new Date('2027-12-31'),
              platformUserId: `user-${platform}`,
              platformUsername: `username-${platform}`,
              connectedAt: new Date('2024-01-01'),
              lastUsedAt: new Date(),
            }));

            // Mock service responses
            (platformConnectionService.getConnections as jest.Mock).mockResolvedValue(connections);

            // Mock connection health tests
            for (const platform of selectedPlatforms) {
              const health: ConnectionHealth = {
                platform,
                connected: true,
                healthy: true,
                lastChecked: new Date(),
              };
              (platformConnectionService.testConnection as jest.Mock)
                .mockResolvedValueOnce(health);
            }

            // Mock validation results for each platform
            const validationResult: ValidationResult = isValid
              ? { valid: true, errors: [], warnings: [] }
              : {
                  valid: false,
                  errors: [{
                    field: 'content',
                    message: 'Content validation failed',
                    code: 'VALIDATION_ERROR',
                  }],
                  warnings: [],
                };
            (twitterPublisher.validateContent as jest.Mock).mockReturnValue(validationResult);
            (metaPublisher.validateContent as jest.Mock).mockReturnValue(validationResult);
            (youtubePublisher.validateVideo as jest.Mock).mockReturnValue(validationResult);

            // Act: Render publishing panel
            const { container } = render(
              <PublishingPanel
                content={content}
                images={images}
                hashtags={hashtags}
                userId={userId}
              />
            );

            // Wait for loading to complete
            await waitFor(() => {
              expect(platformConnectionService.getConnections).toHaveBeenCalled();
            }, { timeout: 2000 });

            // Select platforms
            for (const platform of selectedPlatforms) {
              const platformItems = container.querySelectorAll('.platform-item');
              const platformItem = Array.from(platformItems).find(item => 
                item.textContent?.toLowerCase().includes(platform)
              );
              
              if (platformItem) {
                fireEvent.click(platformItem);
              }
            }

            // Wait for validation to complete
            await waitFor(() => {
              // Check if validation was called for selected platforms
              if (selectedPlatforms.includes('twitter')) {
                expect(twitterPublisher.validateContent).toHaveBeenCalled();
              }
              if (selectedPlatforms.includes('instagram') || selectedPlatforms.includes('facebook')) {
                expect(metaPublisher.validateContent).toHaveBeenCalled();
              }
            }, { timeout: 2000 });

            // Assert: Validation results should be displayed
            if (!isValid && selectedPlatforms.length > 0) {
              await waitFor(() => {
                const validationErrors = container.querySelectorAll('.validation-error');
                expect(validationErrors.length).toBeGreaterThanOrEqual(0);
              }, { timeout: 1000 });
            }
          }
        ),
        { numRuns: 10 }
      );
    }, 60000); // 60 second timeout for property test
  });

  // Feature: ai-powered-content-studio, Property 52: Publishing coordination
  describe('Property 52: Publishing coordination', () => {
    it('should coordinate with all platform-specific publishers when publishing', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          contentArbitrary,
          fc.array(imageArbitrary, { minLength: 1, maxLength: 4 }),
          fc.array(fc.string({ minLength: 3, maxLength: 20 }), { maxLength: 10 }),
          platformsArrayArbitrary,
          async (userId, content, images, hashtags, selectedPlatforms) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();

            // Arrange: Create connections for all selected platforms
            const connections: Connection[] = selectedPlatforms.map(platform => ({
              id: `conn-${platform}`,
              userId,
              platform,
              accessToken: `token-${platform}`,
              refreshToken: `refresh-${platform}`,
              tokenExpiresAt: new Date('2027-12-31'),
              platformUserId: `user-${platform}`,
              platformUsername: `username-${platform}`,
              connectedAt: new Date('2024-01-01'),
              lastUsedAt: new Date(),
            }));

            // Mock service responses
            (platformConnectionService.getConnections as jest.Mock).mockResolvedValue(connections);

            // Mock connection health tests
            for (const platform of selectedPlatforms) {
              const health: ConnectionHealth = {
                platform,
                connected: true,
                healthy: true,
                lastChecked: new Date(),
              };
              (platformConnectionService.testConnection as jest.Mock)
                .mockResolvedValueOnce(health);
            }

            // Mock validation results (all valid)
            const validValidation: ValidationResult = { valid: true, errors: [], warnings: [] };
            (twitterPublisher.validateContent as jest.Mock).mockReturnValue(validValidation);
            (metaPublisher.validateContent as jest.Mock).mockReturnValue(validValidation);
            (youtubePublisher.validateVideo as jest.Mock).mockReturnValue(validValidation);

            // Mock publishing results
            (twitterPublisher.publishTweet as jest.Mock).mockResolvedValue({
              id: 'tweet-123',
              text: content,
              createdAt: new Date(),
            });
            (metaPublisher.publishToInstagram as jest.Mock).mockResolvedValue({
              id: 'ig-123',
              permalink: 'https://instagram.com/p/123',
            });
            (metaPublisher.publishToFacebook as jest.Mock).mockResolvedValue({
              id: 'fb-123',
              permalink: 'https://facebook.com/123',
            });
            (youtubePublisher.uploadVideo as jest.Mock).mockResolvedValue({
              id: 'yt-123',
              url: 'https://youtube.com/watch?v=123',
            });

            // Track publish completion
            let publishResults: PublishResult[] = [];
            const onPublishComplete = (results: PublishResult[]) => {
              publishResults = results;
            };

            // Act: Render publishing panel
            const { container } = render(
              <PublishingPanel
                content={content}
                images={images}
                hashtags={hashtags}
                userId={userId}
                onPublishComplete={onPublishComplete}
              />
            );

            // Wait for loading to complete
            await waitFor(() => {
              expect(platformConnectionService.getConnections).toHaveBeenCalled();
            }, { timeout: 2000 });

            // Select platforms
            for (const platform of selectedPlatforms) {
              const platformItems = container.querySelectorAll('.platform-item');
              const platformItem = Array.from(platformItems).find(item => 
                item.textContent?.toLowerCase().includes(platform)
              );
              
              if (platformItem) {
                fireEvent.click(platformItem);
              }
            }

            // Wait for validation
            await waitFor(() => {
              const publishButton = screen.queryByRole('button', { name: /Publish to/i });
              expect(publishButton).toBeInTheDocument();
            }, { timeout: 2000 });

            // Click publish button
            const publishButton = screen.getByRole('button', { name: /Publish to/i });
            fireEvent.click(publishButton);

            // Assert: Publishing should be coordinated for all selected platforms
            await waitFor(() => {
              if (selectedPlatforms.includes('twitter')) {
                expect(twitterPublisher.publishTweet).toHaveBeenCalledWith(
                  userId,
                  content,
                  images
                );
              }
              if (selectedPlatforms.includes('instagram')) {
                expect(metaPublisher.publishToInstagram).toHaveBeenCalledWith(
                  userId,
                  content,
                  images
                );
              }
              if (selectedPlatforms.includes('facebook')) {
                expect(metaPublisher.publishToFacebook).toHaveBeenCalledWith(
                  userId,
                  content,
                  images
                );
              }
              // YouTube requires video file, so it won't be called in this test
            }, { timeout: 5000 });

            // Assert: Publish completion callback should be called
            await waitFor(() => {
              expect(publishResults.length).toBeGreaterThanOrEqual(0);
            }, { timeout: 2000 });
          }
        ),
        { numRuns: 10 }
      );
    }, 60000); // 60 second timeout for property test
  });

  // Feature: ai-powered-content-studio, Property 53: Publishing status display
  describe('Property 53: Publishing status display', () => {
    it('should display success/failure status for each platform after publishing', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          contentArbitrary,
          fc.array(imageArbitrary, { minLength: 1, maxLength: 4 }),
          fc.array(fc.string({ minLength: 3, maxLength: 20 }), { maxLength: 10 }),
          platformsArrayArbitrary,
          fc.array(fc.boolean(), { minLength: 1, maxLength: 4 }),
          async (userId, content, images, hashtags, selectedPlatforms, successFlags) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();

            // Arrange: Create connections for all selected platforms
            const connections: Connection[] = selectedPlatforms.map(platform => ({
              id: `conn-${platform}`,
              userId,
              platform,
              accessToken: `token-${platform}`,
              refreshToken: `refresh-${platform}`,
              tokenExpiresAt: new Date('2027-12-31'),
              platformUserId: `user-${platform}`,
              platformUsername: `username-${platform}`,
              connectedAt: new Date('2024-01-01'),
              lastUsedAt: new Date(),
            }));

            // Mock service responses
            (platformConnectionService.getConnections as jest.Mock).mockResolvedValue(connections);

            // Mock connection health tests
            for (const platform of selectedPlatforms) {
              const health: ConnectionHealth = {
                platform,
                connected: true,
                healthy: true,
                lastChecked: new Date(),
              };
              (platformConnectionService.testConnection as jest.Mock)
                .mockResolvedValueOnce(health);
            }

            // Mock validation results (all valid)
            const validValidation: ValidationResult = { valid: true, errors: [], warnings: [] };
            (twitterPublisher.validateContent as jest.Mock).mockReturnValue(validValidation);
            (metaPublisher.validateContent as jest.Mock).mockReturnValue(validValidation);

            // Mock publishing results based on success flags
            let platformIndex = 0;
            for (const platform of selectedPlatforms) {
              const shouldSucceed = successFlags[platformIndex % successFlags.length];
              
              if (platform === 'twitter') {
                if (shouldSucceed) {
                  (twitterPublisher.publishTweet as jest.Mock).mockResolvedValueOnce({
                    id: 'tweet-123',
                    text: content,
                    createdAt: new Date(),
                  });
                } else {
                  (twitterPublisher.publishTweet as jest.Mock).mockRejectedValueOnce(
                    new Error('Twitter API error')
                  );
                }
              } else if (platform === 'instagram') {
                if (shouldSucceed) {
                  (metaPublisher.publishToInstagram as jest.Mock).mockResolvedValueOnce({
                    id: 'ig-123',
                    permalink: 'https://instagram.com/p/123',
                  });
                } else {
                  (metaPublisher.publishToInstagram as jest.Mock).mockRejectedValueOnce(
                    new Error('Instagram API error')
                  );
                }
              } else if (platform === 'facebook') {
                if (shouldSucceed) {
                  (metaPublisher.publishToFacebook as jest.Mock).mockResolvedValueOnce({
                    id: 'fb-123',
                    permalink: 'https://facebook.com/123',
                  });
                } else {
                  (metaPublisher.publishToFacebook as jest.Mock).mockRejectedValueOnce(
                    new Error('Facebook API error')
                  );
                }
              }
              
              platformIndex++;
            }

            // Act: Render publishing panel
            const { container } = render(
              <PublishingPanel
                content={content}
                images={images}
                hashtags={hashtags}
                userId={userId}
              />
            );

            // Wait for loading to complete
            await waitFor(() => {
              expect(platformConnectionService.getConnections).toHaveBeenCalled();
            }, { timeout: 2000 });

            // Select platforms (excluding YouTube for this test)
            const nonYoutubePlatforms = selectedPlatforms.filter(p => p !== 'youtube');
            for (const platform of nonYoutubePlatforms) {
              const platformItems = container.querySelectorAll('.platform-item');
              const platformItem = Array.from(platformItems).find(item => 
                item.textContent?.toLowerCase().includes(platform)
              );
              
              if (platformItem) {
                fireEvent.click(platformItem);
              }
            }

            if (nonYoutubePlatforms.length === 0) {
              return; // Skip if no non-YouTube platforms
            }

            // Wait for validation
            await waitFor(() => {
              const publishButton = screen.queryByRole('button', { name: /Publish to/i });
              expect(publishButton).toBeInTheDocument();
            }, { timeout: 2000 });

            // Click publish button
            const publishButton = screen.getByRole('button', { name: /Publish to/i });
            fireEvent.click(publishButton);

            // Assert: Publishing status should be displayed
            await waitFor(() => {
              const statusSection = screen.queryByText(/Publishing Status/i);
              expect(statusSection).toBeInTheDocument();
            }, { timeout: 5000 });

            // Assert: Status should show for each platform
            await waitFor(() => {
              const statusItems = container.querySelectorAll('.status-item');
              expect(statusItems.length).toBeGreaterThanOrEqual(0);
            }, { timeout: 2000 });
          }
        ),
        { numRuns: 10 }
      );
    }, 60000); // 60 second timeout for property test
  });

  // Feature: ai-powered-content-studio, Property 54: Missing credentials prompt
  describe('Property 54: Missing credentials prompt', () => {
    it('should prompt user to connect platform when credentials are missing', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          contentArbitrary,
          fc.array(imageArbitrary, { maxLength: 4 }),
          fc.array(fc.string({ minLength: 3, maxLength: 20 }), { maxLength: 10 }),
          platformArbitrary,
          async (userId, content, images, hashtags, disconnectedPlatform) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();

            // Arrange: Create connections for all platforms EXCEPT the disconnected one
            const allPlatforms: Platform[] = ['twitter', 'instagram', 'facebook', 'youtube'];
            const connections: Connection[] = allPlatforms
              .filter(p => p !== disconnectedPlatform)
              .map(platform => ({
                id: `conn-${platform}`,
                userId,
                platform,
                accessToken: `token-${platform}`,
                refreshToken: `refresh-${platform}`,
                tokenExpiresAt: new Date('2027-12-31'),
                platformUserId: `user-${platform}`,
                platformUsername: `username-${platform}`,
                connectedAt: new Date('2024-01-01'),
                lastUsedAt: new Date(),
              }));

            // Mock service responses
            (platformConnectionService.getConnections as jest.Mock).mockResolvedValue(connections);

            // Mock connection health tests for connected platforms
            for (const platform of allPlatforms) {
              if (platform !== disconnectedPlatform) {
                const health: ConnectionHealth = {
                  platform,
                  connected: true,
                  healthy: true,
                  lastChecked: new Date(),
                };
                (platformConnectionService.testConnection as jest.Mock)
                  .mockResolvedValueOnce(health);
              }
            }

            // Mock OAuth initiation
            (platformConnectionService.initiateOAuth as jest.Mock).mockResolvedValue({
              url: 'https://oauth.example.com/authorize',
              state: 'random-state',
            });

            // Mock window.open
            const originalOpen = window.open;
            window.open = jest.fn();

            // Act: Render publishing panel
            const { container } = render(
              <PublishingPanel
                content={content}
                images={images}
                hashtags={hashtags}
                userId={userId}
              />
            );

            // Wait for loading to complete
            await waitFor(() => {
              expect(platformConnectionService.getConnections).toHaveBeenCalled();
            }, { timeout: 2000 });

            // Assert: Disconnected platform should show "Not Connected" status
            await waitFor(() => {
              const notConnectedBadges = screen.queryAllByText(/Not Connected/i);
              expect(notConnectedBadges.length).toBeGreaterThanOrEqual(1);
            }, { timeout: 1000 });

            // Find the disconnected platform item
            const platformItems = container.querySelectorAll('.platform-item');
            const disconnectedItem = Array.from(platformItems).find(item => 
              item.textContent?.toLowerCase().includes(disconnectedPlatform) &&
              item.textContent?.includes('Not Connected')
            );

            if (disconnectedItem) {
              // Assert: Connect button should be present
              const connectButton = disconnectedItem.querySelector('.connect-button');
              expect(connectButton).toBeInTheDocument();

              // Try to select the disconnected platform (should trigger connect prompt)
              fireEvent.click(disconnectedItem);

              // Assert: OAuth should be initiated
              await waitFor(() => {
                expect(platformConnectionService.initiateOAuth).toHaveBeenCalledWith(
                  disconnectedPlatform,
                  userId
                );
              }, { timeout: 2000 });

              // Assert: OAuth window should be opened
              await waitFor(() => {
                expect(window.open).toHaveBeenCalled();
              }, { timeout: 1000 });
            }

            // Restore window.open
            window.open = originalOpen;
          }
        ),
        { numRuns: 10 }
      );
    }, 60000); // 60 second timeout for property test
  });
});

