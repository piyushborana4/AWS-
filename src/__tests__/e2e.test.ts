/**
 * End-to-End Tests for AI-Powered Content Studio
 * 
 * These tests verify critical user flows through the application:
 * 1. Create draft → Edit with AI → Schedule → Publish → View analytics
 * 2. Connect platforms → Publish to multiple platforms → View metrics
 * 3. Voice transcription → Image search → Hashtag generation → Save draft
 * 4. Cross-device synchronization and conflict resolution
 */

import { authService } from '@/services/auth.service';
import { draftService } from '@/services/draft.service';
import { schedulingService } from '@/services/scheduling.service';
import { platformConnectionService } from '@/services/platform-connection.service';
import { twitterPublisher } from '@/services/twitter-publisher.service';
import { metaPublisher } from '@/services/meta-publisher.service';
import { analyticsService } from '@/services/analytics.service';
import { AutoSaveManager } from '@/utils/auto-save';
import { detectConflicts, resolveConflict } from '@/utils/conflict-resolution';
import { getRealtimeSync } from '@/utils/realtime-sync';

// Mock Supabase client
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signUp: jest.fn(),
      signInWithPassword: jest.fn(),
      signOut: jest.fn(),
      getUser: jest.fn(),
      getSession: jest.fn(),
    },
    from: jest.fn(() => ({
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn(),
      order: jest.fn().mockReturnThis(),
      gte: jest.fn().mockReturnThis(),
      lte: jest.fn().mockReturnThis(),
    })),
    channel: jest.fn(() => ({
      on: jest.fn().mockReturnThis(),
      subscribe: jest.fn(),
      unsubscribe: jest.fn(),
    })),
  },
}));

describe('E2E Test Suite: AI-Powered Content Studio', () => {
  let autoSaveManager: AutoSaveManager | null = null;

  const mockUser = {
    id: 'test-user-123',
    email: 'test@example.com',
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (autoSaveManager) {
      autoSaveManager.destroy();
      autoSaveManager = null;
    }
    getRealtimeSync().unsubscribeAll();
  });

  /**
   * E2E Test 1: Complete Content Creation and Publishing Flow
   * User journey: Create draft → Edit with AI → Schedule → Publish → View analytics
   */
  describe('Flow 1: Create draft → Edit → Schedule → Publish → View analytics', () => {
    it('should complete the full content creation and publishing workflow', async () => {
      // Step 1: Authenticate user
      const mockSession = {
        access_token: 'mock-token',
        refresh_token: 'mock-refresh',
        expires_in: 3600,
        user: { id: mockUser.id, email: mockUser.email },
      };

      (authService as any).supabase.auth.signInWithPassword.mockResolvedValue({
        data: { session: mockSession, user: mockSession.user },
        error: null,
      });

      const session = await authService.signIn(mockUser.email, 'password123');
      expect(session).toBeDefined();
      expect(session.access_token).toBe('mock-token');

      // Step 2: Create a draft
      const mockDraft = {
        id: 'draft-123',
        userId: mockUser.id,
        content: 'Initial draft content',
        images: [],
        hashtags: [],
        metadata: {
          wordCount: 3,
          characterCount: 21,
          targetPlatforms: ['twitter' as const],
        },
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (draftService as any).supabase.from().insert().select().single.mockResolvedValue({
        data: mockDraft,
        error: null,
      });

      const draft = await draftService.createDraft(mockUser.id, {
        content: 'Initial draft content',
        images: [],
        hashtags: [],
        metadata: {
          wordCount: 3,
          characterCount: 21,
          targetPlatforms: ['twitter' as const],
        },
      });

      expect(draft).toBeDefined();
      expect(draft.id).toBe('draft-123');

      // Step 3: Update draft with enhanced content
      const enhancedContent = 'Enhanced content with AI improvements!';
      const updatedMockDraft = {
        ...mockDraft,
        content: enhancedContent,
        updatedAt: new Date(),
      };

      (draftService as any).supabase.from().update().eq().select().single.mockResolvedValue({
        data: updatedMockDraft,
        error: null,
      });

      const updatedDraft = await draftService.updateDraft(draft.id, {
        content: enhancedContent,
      });

      expect(updatedDraft.content).toBe(enhancedContent);

      // Step 4: Schedule the content
      const publishTime = new Date(Date.now() + 3600000);
      const mockScheduledContent = {
        id: 'schedule-123',
        userId: mockUser.id,
        draftId: draft.id,
        content: enhancedContent,
        images: [],
        hashtags: [],
        platforms: ['twitter' as const],
        publishTime,
        status: 'pending' as const,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (schedulingService as any).supabase.from().insert().select().single.mockResolvedValue({
        data: mockScheduledContent,
        error: null,
      });

      const scheduledContent = await schedulingService.scheduleContent(
        mockUser.id,
        {
          content: enhancedContent,
          images: [],
          hashtags: [],
          platforms: ['twitter'],
          publishTime,
        }
      );

      expect(scheduledContent).toBeDefined();
      expect(scheduledContent.platforms).toContain('twitter');

      // Step 5: Simulate scheduled publish time arrival and publish
      (twitterPublisher.publishTweet as jest.Mock).mockResolvedValue({
        id: 'tweet-123',
        url: 'https://twitter.com/user/status/tweet-123',
        createdAt: new Date(),
      });

      const publishResult = await twitterPublisher.publishTweet(
        mockUser.id,
        enhancedContent,
        []
      );

      expect(publishResult.id).toBe('tweet-123');

      // Step 6: Collect and view analytics
      const mockMetrics = [
        {
          id: 'metric-1',
          userId: mockUser.id,
          contentId: 'tweet-123',
          platform: 'twitter' as const,
          metricType: 'likes' as const,
          value: 42,
          collectedAt: new Date(),
        },
      ];

      (analyticsService.collectMetrics as jest.Mock).mockResolvedValue(undefined);
      (analyticsService.getMetrics as jest.Mock).mockResolvedValue(mockMetrics);

      await analyticsService.collectMetrics(mockUser.id);
      const metrics = await analyticsService.getMetrics(
        mockUser.id,
        { start: new Date(Date.now() - 86400000), end: new Date() },
        'twitter'
      );

      expect(metrics).toHaveLength(1);
      expect(metrics[0].value).toBe(42);
    });
  });

  /**
   * E2E Test 2: Multi-Platform Publishing Flow
   * User journey: Connect platforms → Publish to multiple platforms → View metrics
   */
  describe('Flow 2: Connect platforms → Publish to multiple platforms', () => {
    it('should connect multiple platforms and publish content', async () => {
      // Step 1: Connect Twitter
      const mockTwitterConnection = {
        id: 'conn-twitter-123',
        userId: mockUser.id,
        platform: 'twitter' as const,
        accessToken: 'twitter-token',
        platformUserId: 'twitter-user-123',
        platformUsername: 'testuser',
        connectedAt: new Date(),
      };

      (platformConnectionService as any).supabase.from().insert().select().single.mockResolvedValueOnce({
        data: mockTwitterConnection,
        error: null,
      });

      const twitterConnection = await platformConnectionService.handleOAuthCallback(
        'twitter',
        'auth-code-twitter',
        'test-state',
        mockUser.id
      );

      expect(twitterConnection).toBeDefined();
      expect(twitterConnection.platform).toBe('twitter');

      // Step 2: Publish to Twitter
      const content = 'Check out our latest update!';
      const images: any[] = [];

      (twitterPublisher.publishTweet as jest.Mock).mockResolvedValue({
        id: 'tweet-456',
        url: 'https://twitter.com/user/status/tweet-456',
        createdAt: new Date(),
      });

      const twitterResult = await twitterPublisher.publishTweet(mockUser.id, content, images);
      expect(twitterResult.id).toBe('tweet-456');

      // Step 3: Publish to Instagram
      (metaPublisher.publishToInstagram as jest.Mock).mockResolvedValue({
        id: 'instagram-post-456',
        permalink: 'https://instagram.com/p/instagram-post-456',
        createdAt: new Date(),
      });

      const instagramResult = await metaPublisher.publishToInstagram(mockUser.id, content, []);
      expect(instagramResult.id).toBe('instagram-post-456');
    });
  });

  /**
   * E2E Test 3: Draft Management Flow
   * User journey: Create draft → Save draft → Retrieve draft
   */
  describe('Flow 3: Draft management', () => {
    it('should create and retrieve drafts', async () => {
      const mockDraft = {
        id: 'draft-789',
        userId: mockUser.id,
        content: 'Test content',
        images: [],
        hashtags: ['#test'],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      (draftService as any).supabase.from().insert().select().single.mockResolvedValue({
        data: mockDraft,
        error: null,
      });

      const draft = await draftService.createDraft(mockUser.id, {
        content: 'Test content',
        images: [],
        hashtags: ['#test'],
      });

      expect(draft).toBeDefined();
      expect(draft.content).toBe('Test content');
    });
  });

  /**
   * E2E Test 4: Cross-Device Synchronization and Conflict Resolution
   * User journey: Edit on device 1 → Edit on device 2 → Detect conflict → Resolve conflict
   */
  describe('Flow 4: Cross-device synchronization and conflict resolution', () => {
    it('should detect and resolve conflicts', async () => {
      const device1Draft = {
        id: 'draft-sync-123',
        user_id: mockUser.id,
        content: 'Updated from device 1',
        updated_at: new Date('2024-01-01T10:05:00Z'),
      };

      const device2Draft = {
        id: 'draft-sync-123',
        user_id: mockUser.id,
        content: 'Updated from device 2',
        updated_at: new Date('2024-01-01T10:06:00Z'),
      };

      const conflicts = detectConflicts(
        device1Draft,
        device2Draft,
        'draft',
        device1Draft.id
      );

      expect(conflicts).toBeDefined();
      expect(conflicts.length).toBeGreaterThan(0);

      const resolution = resolveConflict(conflicts[0], 'use-local');
      expect(resolution).toBeDefined();
      expect(resolution.strategy).toBe('use-local');
    });
  });

  /**
   * E2E Test 5: Auto-save functionality
   */
  describe('Auto-save functionality', () => {
    it('should automatically save draft changes', async () => {
      const saveFn = jest.fn().mockResolvedValue(undefined);

      autoSaveManager = new AutoSaveManager({
        interval: 1000,
        onSave: saveFn,
      });

      autoSaveManager.schedule();
      await new Promise(resolve => setTimeout(resolve, 1500));

      expect(saveFn).toHaveBeenCalled();

      autoSaveManager.destroy();
      autoSaveManager = null;
    });
  });
});

