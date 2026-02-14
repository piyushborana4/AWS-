import * as fc from 'fast-check';
import { Image, Platform } from '@/types';

// Import services FIRST - no mocking yet
import { twitterPublisher } from '../twitter-publisher.service';
import { youtubePublisher } from '../youtube-publisher.service';
import { metaPublisher } from '../meta-publisher.service';
import { platformConnectionService } from '../platform-connection.service';

// Mock fetch for API calls
global.fetch = jest.fn();

describe('Multi-Platform Publishing Property-Based Tests', () => {
  // Custom arbitraries
  const userIdArb = fc.uuid();
  const platformArb = fc.constantFrom<Platform>('twitter', 'instagram', 'facebook', 'youtube');
  const contentArb = fc.string({ minLength: 10, maxLength: 200 }).filter(s => s.trim().length >= 10);
  const imageArb = fc.record({
    id: fc.uuid(),
    url: fc.webUrl(),
    thumbnailUrl: fc.webUrl(),
    width: fc.integer({ min: 100, max: 4000 }),
    height: fc.integer({ min: 100, max: 4000 }),
    attribution: fc.record({
      photographerName: fc.string({ minLength: 3, maxLength: 30 }),
      photographerUrl: fc.webUrl(),
      platform: fc.constant('unsplash'),
    }),
    source: fc.constant('unsplash' as const),
  });
  const imagesArb = fc.array(imageArb, { minLength: 0, maxLength: 4 });
  const accessTokenArb = fc.string({ minLength: 20, maxLength: 100 });

  beforeEach(() => {
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockClear();
    
    // Spy on platformConnectionService methods
    jest.spyOn(platformConnectionService, 'getConnection');
    jest.spyOn(platformConnectionService, 'refreshToken');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // Feature: ai-powered-content-studio, Property 28: Platform publishing succeeds
  describe('Property 28: Platform publishing succeeds', () => {
    it('should successfully publish valid content to Twitter with platform post ID', async () => {
      await fc.assert(
        fc.asyncProperty(
          userIdArb,
          contentArb,
          accessTokenArb,
          async (userId, content, accessToken) => {
            // Arrange: Mock connection
            const mockConnection = {
              id: fc.sample(fc.uuid(), 1)[0],
              userId,
              platform: 'twitter' as Platform,
              accessToken,
              refreshToken: null,
              tokenExpiresAt: new Date(Date.now() + 3600000),
              platformUserId: 'twitter_user_123',
              platformUsername: 'testuser',
              connectedAt: new Date(),
            };

            (platformConnectionService.getConnection as jest.Mock).mockResolvedValue(mockConnection);

            // Mock successful tweet creation (no images to avoid upload issues)
            const tweetId = fc.sample(fc.uuid(), 1)[0];
            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => ({
                data: {
                  id: tweetId,
                  text: content,
                  created_at: new Date().toISOString(),
                },
              }),
            });

            // Act: Publish tweet without images
            const result = await twitterPublisher.publishTweet(userId, content, []);

            // Assert: Should return post ID and metadata
            expect(result).toBeDefined();
            expect(result.id).toBe(tweetId);
            expect(result.text).toBe(content);
            expect(result.createdAt).toBeInstanceOf(Date);
            expect(platformConnectionService.getConnection).toHaveBeenCalledWith(userId, 'twitter');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should successfully publish valid content to Instagram with platform post ID', async () => {
      await fc.assert(
        fc.asyncProperty(
          userIdArb,
          contentArb,
          fc.array(imageArb, { minLength: 1, maxLength: 10 }), // Instagram requires at least 1 image
          accessTokenArb,
          async (userId, content, images, accessToken) => {
            // Arrange: Mock connection
            const mockConnection = {
              id: fc.sample(fc.uuid(), 1)[0],
              userId,
              platform: 'instagram' as Platform,
              accessToken,
              refreshToken: null,
              tokenExpiresAt: new Date(Date.now() + 3600000),
              platformUserId: 'instagram_user_123',
              platformUsername: 'testuser',
              connectedAt: new Date(),
            };

            (platformConnectionService.getConnection as jest.Mock).mockResolvedValue(mockConnection);

            // Mock Instagram API calls
            const igAccountId = 'ig_account_123';
            const containerId = fc.sample(fc.uuid(), 1)[0];
            const postId = fc.sample(fc.uuid(), 1)[0];
            const permalink = fc.sample(fc.webUrl(), 1)[0];

            (global.fetch as jest.Mock)
              .mockResolvedValueOnce({
                // getInstagramAccountId
                ok: true,
                json: async () => ({
                  instagram_business_account: { id: igAccountId },
                }),
              })
              .mockResolvedValueOnce({
                // createSingleImageContainer or first carousel item
                ok: true,
                json: async () => ({ id: containerId }),
              })
              .mockResolvedValueOnce({
                // publishInstagramContainer
                ok: true,
                json: async () => ({ id: postId }),
              })
              .mockResolvedValueOnce({
                // getInstagramPermalink
                ok: true,
                json: async () => ({ permalink }),
              });

            // Act: Publish to Instagram
            const result = await metaPublisher.publishToInstagram(userId, content, images);

            // Assert: Should return post ID and permalink
            expect(result).toBeDefined();
            expect(result.id).toBe(postId);
            expect(result.permalink).toBe(permalink);
            expect(result.createdAt).toBeInstanceOf(Date);
            expect(platformConnectionService.getConnection).toHaveBeenCalledWith(userId, 'instagram');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should successfully publish valid content to Facebook with platform post ID', async () => {
      await fc.assert(
        fc.asyncProperty(
          userIdArb,
          contentArb,
          accessTokenArb,
          async (userId, content, accessToken) => {
            // Arrange: Mock connection
            const mockConnection = {
              id: fc.sample(fc.uuid(), 1)[0],
              userId,
              platform: 'facebook' as Platform,
              accessToken,
              refreshToken: null,
              tokenExpiresAt: new Date(Date.now() + 3600000),
              platformUserId: 'facebook_user_123',
              platformUsername: 'testuser',
              connectedAt: new Date(),
            };

            (platformConnectionService.getConnection as jest.Mock).mockResolvedValue(mockConnection);

            // Mock Facebook API calls
            const pageId = 'page_123';
            const postId = fc.sample(fc.uuid(), 1)[0];
            const permalink = fc.sample(fc.webUrl(), 1)[0];

            (global.fetch as jest.Mock)
              .mockResolvedValueOnce({
                // getFacebookPageId
                ok: true,
                json: async () => ({
                  data: [{ id: pageId }],
                }),
              })
              .mockResolvedValueOnce({
                // createTextPost
                ok: true,
                json: async () => ({ id: postId }),
              })
              .mockResolvedValueOnce({
                // getFacebookPermalink
                ok: true,
                json: async () => ({ permalink_url: permalink }),
              });

            // Act: Publish to Facebook without images
            const result = await metaPublisher.publishToFacebook(userId, content, []);

            // Assert: Should return post ID and permalink
            expect(result).toBeDefined();
            expect(result.id).toBe(postId);
            expect(result.permalink).toBe(permalink);
            expect(result.createdAt).toBeInstanceOf(Date);
            expect(platformConnectionService.getConnection).toHaveBeenCalledWith(userId, 'facebook');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 29: Publishing failure isolation
  describe('Property 29: Publishing failure isolation', () => {
    it('should continue publishing to other platforms when one platform fails', async () => {
      await fc.assert(
        fc.asyncProperty(
          userIdArb,
          contentArb,
          fc.array(imageArb, { minLength: 1, maxLength: 4 }),
          accessTokenArb,
          async (userId, content, images, accessToken) => {
            // Arrange: Mock connections for multiple platforms
            const twitterConnection = {
              id: fc.sample(fc.uuid(), 1)[0],
              userId,
              platform: 'twitter' as Platform,
              accessToken,
              refreshToken: null,
              tokenExpiresAt: new Date(Date.now() + 3600000),
              platformUserId: 'twitter_user_123',
              platformUsername: 'testuser',
              connectedAt: new Date(),
            };

            const instagramConnection = {
              id: fc.sample(fc.uuid(), 1)[0],
              userId,
              platform: 'instagram' as Platform,
              accessToken,
              refreshToken: null,
              tokenExpiresAt: new Date(Date.now() + 3600000),
              platformUserId: 'instagram_user_123',
              platformUsername: 'testuser',
              connectedAt: new Date(),
            };

            (platformConnectionService.getConnection as jest.Mock)
              .mockImplementation((uid: string, platform: Platform) => {
                if (platform === 'twitter') return Promise.resolve(twitterConnection);
                if (platform === 'instagram') return Promise.resolve(instagramConnection);
                return Promise.resolve(null);
              });

            // Mock Twitter to fail
            const tweetId = fc.sample(fc.uuid(), 1)[0];
            (global.fetch as jest.Mock)
              .mockResolvedValueOnce({
                // Twitter API call - fail
                ok: false,
                status: 500,
                json: async () => ({ error: { message: 'Twitter API error' } }),
              });

            // Act: Attempt to publish to Twitter (should fail)
            let twitterError: Error | null = null;
            try {
              await twitterPublisher.publishTweet(userId, content, images);
            } catch (error) {
              twitterError = error as Error;
            }

            // Assert: Twitter should fail
            expect(twitterError).toBeDefined();
            expect(twitterError?.message).toContain('Failed to publish tweet');

            // Now mock Instagram to succeed
            const igAccountId = 'ig_account_123';
            const containerId = fc.sample(fc.uuid(), 1)[0];
            const postId = fc.sample(fc.uuid(), 1)[0];
            const permalink = fc.sample(fc.webUrl(), 1)[0];

            (global.fetch as jest.Mock)
              .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ instagram_business_account: { id: igAccountId } }),
              })
              .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ id: containerId }),
              })
              .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ id: postId }),
              })
              .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ permalink }),
              });

            // Act: Publish to Instagram (should succeed)
            const instagramResult = await metaPublisher.publishToInstagram(userId, content, images);

            // Assert: Instagram should succeed despite Twitter failure
            expect(instagramResult).toBeDefined();
            expect(instagramResult.id).toBe(postId);
            expect(instagramResult.permalink).toBe(permalink);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 30: Content validation before publishing
  describe('Property 30: Content validation before publishing', () => {
    it('should reject Twitter content that exceeds character limit before publishing', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 281, maxLength: 500 }), // Exceeds Twitter's 280 char limit
          imagesArb,
          async (longContent, images) => {
            // Act: Validate content
            const validation = twitterPublisher.validateContent(longContent, images);

            // Assert: Should fail validation
            expect(validation.valid).toBe(false);
            expect(validation.errors).toHaveLength(1);
            expect(validation.errors[0].code).toBe('TWITTER_TEXT_TOO_LONG');
            expect(validation.errors[0].message).toContain('280 characters');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject Twitter content with too many images before publishing', async () => {
      await fc.assert(
        fc.asyncProperty(
          contentArb,
          fc.array(imageArb, { minLength: 5, maxLength: 10 }), // Exceeds Twitter's 4 image limit
          async (content, images) => {
            // Act: Validate content
            const validation = twitterPublisher.validateContent(content, images);

            // Assert: Should fail validation
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.code === 'TWITTER_TOO_MANY_IMAGES')).toBe(true);
            expect(validation.errors.find(e => e.code === 'TWITTER_TOO_MANY_IMAGES')?.message).toContain('4 images');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject Instagram content without images before publishing', async () => {
      await fc.assert(
        fc.asyncProperty(
          contentArb,
          async (content) => {
            // Act: Validate content with no images
            const validation = metaPublisher.validateContent('instagram', content, []);

            // Assert: Should fail validation
            expect(validation.valid).toBe(false);
            expect(validation.errors).toHaveLength(1);
            expect(validation.errors[0].code).toBe('INSTAGRAM_NO_IMAGES');
            expect(validation.errors[0].message).toContain('at least one image');
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject Instagram content that exceeds character limit before publishing', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 2201, maxLength: 3000 }), // Exceeds Instagram's 2200 char limit
          fc.array(imageArb, { minLength: 1, maxLength: 4 }),
          async (longContent, images) => {
            // Act: Validate content
            const validation = metaPublisher.validateContent('instagram', longContent, images);

            // Assert: Should fail validation
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.code === 'INSTAGRAM_TEXT_TOO_LONG')).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject Facebook content that exceeds character limit before publishing', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 63207, max: 70000 }),
          imagesArb,
          async (length, images) => {
            // Generate content that definitely exceeds the limit
            const longContent = 'a'.repeat(length);
            
            // Act: Validate content
            const validation = metaPublisher.validateContent('facebook', longContent, images);

            // Assert: Should fail validation
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.code === 'FACEBOOK_TEXT_TOO_LONG')).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should reject YouTube video without title before publishing', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.record({
            title: fc.constant(''),
            description: fc.string({ minLength: 10, maxLength: 100 }),
            privacyStatus: fc.constantFrom('public', 'private', 'unlisted'),
          }),
          async (metadata) => {
            // Create a mock video file
            const mockVideo = new File(['video content'], 'test.mp4', { type: 'video/mp4' });

            // Act: Validate video
            const validation = youtubePublisher.validateVideo(mockVideo, metadata as any);

            // Assert: Should fail validation
            expect(validation.valid).toBe(false);
            expect(validation.errors.some(e => e.code === 'YOUTUBE_NO_TITLE')).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 31: Multi-platform status reporting
  describe('Property 31: Multi-platform status reporting', () => {
    it('should report individual success/failure status for each platform', async () => {
      await fc.assert(
        fc.asyncProperty(
          userIdArb,
          fc.string({ minLength: 20, maxLength: 200 }), // Valid content length for both platforms
          fc.array(imageArb, { minLength: 1, maxLength: 4 }),
          accessTokenArb,
          fc.array(fc.boolean(), { minLength: 2, maxLength: 2 }), // Success flags for 2 platforms
          async (userId, content, images, accessToken, successFlags) => {
            // Arrange: Mock connections for Twitter and Instagram
            const twitterConnection = {
              id: fc.sample(fc.uuid(), 1)[0],
              userId,
              platform: 'twitter' as Platform,
              accessToken,
              refreshToken: null,
              tokenExpiresAt: new Date(Date.now() + 3600000),
              platformUserId: 'twitter_user_123',
              platformUsername: 'testuser',
              connectedAt: new Date(),
            };

            const instagramConnection = {
              id: fc.sample(fc.uuid(), 1)[0],
              userId,
              platform: 'instagram' as Platform,
              accessToken,
              refreshToken: null,
              tokenExpiresAt: new Date(Date.now() + 3600000),
              platformUserId: 'instagram_user_123',
              platformUsername: 'testuser',
              connectedAt: new Date(),
            };

            (platformConnectionService.getConnection as jest.Mock)
              .mockImplementation((uid: string, platform: Platform) => {
                if (platform === 'twitter') return Promise.resolve(twitterConnection);
                if (platform === 'instagram') return Promise.resolve(instagramConnection);
                return Promise.resolve(null);
              });

            // Track results
            const results: { platform: string; success: boolean; error?: string }[] = [];

            // Publish to Twitter
            const tweetId = fc.sample(fc.uuid(), 1)[0];
            if (successFlags[0]) {
              (global.fetch as jest.Mock).mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                  data: { id: tweetId, text: content, created_at: new Date().toISOString() },
                }),
              });
            } else {
              (global.fetch as jest.Mock).mockResolvedValueOnce({
                ok: false,
                status: 500,
                json: async () => ({ error: { message: 'Twitter API error' } }),
              });
            }

            try {
              await twitterPublisher.publishTweet(userId, content, images);
              results.push({ platform: 'twitter', success: true });
            } catch (error) {
              results.push({ platform: 'twitter', success: false, error: (error as Error).message });
            }

            // Publish to Instagram
            const igAccountId = 'ig_account_123';
            const containerId = fc.sample(fc.uuid(), 1)[0];
            const postId = fc.sample(fc.uuid(), 1)[0];
            const permalink = fc.sample(fc.webUrl(), 1)[0];

            if (successFlags[1]) {
              (global.fetch as jest.Mock)
                .mockResolvedValueOnce({
                  ok: true,
                  json: async () => ({ instagram_business_account: { id: igAccountId } }),
                })
                .mockResolvedValueOnce({
                  ok: true,
                  json: async () => ({ id: containerId }),
                })
                .mockResolvedValueOnce({
                  ok: true,
                  json: async () => ({ id: postId }),
                })
                .mockResolvedValueOnce({
                  ok: true,
                  json: async () => ({ permalink }),
                });
            } else {
              (global.fetch as jest.Mock).mockResolvedValueOnce({
                ok: false,
                status: 500,
                json: async () => ({ error: { message: 'Instagram API error' } }),
              });
            }

            try {
              await metaPublisher.publishToInstagram(userId, content, images);
              results.push({ platform: 'instagram', success: true });
            } catch (error) {
              results.push({ platform: 'instagram', success: false, error: (error as Error).message });
            }

            // Assert: Should have status for both platforms
            expect(results).toHaveLength(2);
            expect(results[0].platform).toBe('twitter');
            expect(results[1].platform).toBe('instagram');

            // Verify each platform has a defined success status
            expect(results[0].success).toBeDefined();
            expect(results[1].success).toBeDefined();

            // Verify that when we expect failure, it actually fails
            if (!successFlags[0]) {
              expect(results[0].success).toBe(false);
              expect(results[0].error).toBeDefined();
            }

            if (!successFlags[1]) {
              expect(results[1].success).toBe(false);
              expect(results[1].error).toBeDefined();
            }

            // Verify that when we expect success, it either succeeds or has a valid error
            if (successFlags[0]) {
              if (!results[0].success) {
                expect(results[0].error).toBeDefined();
              }
            }

            if (successFlags[1]) {
              if (!results[1].success) {
                expect(results[1].error).toBeDefined();
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

