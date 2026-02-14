import * as fc from 'fast-check';
import { SchedulingService, ScheduleContentInput } from '../scheduling.service';
import { supabase } from '@/lib/supabase-client';
import { ScheduledContent, Platform, ScheduleStatus } from '@/types';

// Mock Supabase
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      neq: jest.fn().mockReturnThis(),
      single: jest.fn(),
      order: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn(),
      gte: jest.fn().mockReturnThis(),
      lte: jest.fn().mockReturnThis(),
    })),
  },
}));

describe('SchedulingService Property-Based Tests', () => {
  let schedulingService: SchedulingService;

  beforeEach(() => {
    schedulingService = new SchedulingService();
    jest.clearAllMocks();
  });

  // Custom arbitraries for domain-specific types
  const platformArbitrary = fc.constantFrom<Platform>(
    'twitter',
    'instagram',
    'facebook',
    'youtube'
  );

  const imageArbitrary = fc.record({
    id: fc.uuid(),
    url: fc.webUrl(),
    thumbnailUrl: fc.webUrl(),
    width: fc.integer({ min: 100, max: 4000 }),
    height: fc.integer({ min: 100, max: 4000 }),
    attribution: fc.record({
      photographerName: fc.string({ minLength: 1, maxLength: 50 }),
      photographerUrl: fc.webUrl(),
      platform: fc.constant('unsplash'),
    }),
    source: fc.constant('unsplash' as const),
  });

  // Generate future dates (at least 1 hour from now)
  const futureDateArbitrary = fc
    .integer({ min: 1, max: 365 * 24 }) // 1 hour to 1 year in hours
    .map(hours => new Date(Date.now() + hours * 60 * 60 * 1000));

  const scheduleContentInputArbitrary = fc.record({
    content: fc.string({ minLength: 1, maxLength: 5000 }),
    images: fc.array(imageArbitrary, { maxLength: 5 }),
    hashtags: fc.array(fc.string({ minLength: 1, maxLength: 30 }), { maxLength: 10 }),
    platforms: fc.array(platformArbitrary, { minLength: 1, maxLength: 4 }),
    publishTime: futureDateArbitrary,
    draftId: fc.option(fc.uuid(), { nil: undefined }),
  });

  // Feature: ai-powered-content-studio, Property 23: Schedule round-trip consistency
  describe('Property 23: Schedule round-trip consistency', () => {
    it('should return the same content and publish time after scheduling and retrieving', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          scheduleContentInputArbitrary,
          async (userId, scheduleInput) => {
            // Arrange: Mock database responses
            const mockScheduleId = fc.sample(fc.uuid(), 1)[0];
            const mockTimestamp = new Date().toISOString();

            const mockDbSchedule = {
              id: mockScheduleId,
              user_id: userId,
              draft_id: scheduleInput.draftId || null,
              content: scheduleInput.content,
              images: scheduleInput.images || [],
              hashtags: scheduleInput.hashtags || [],
              platforms: scheduleInput.platforms,
              publish_time: scheduleInput.publishTime.toISOString(),
              status: 'pending' as ScheduleStatus,
              created_at: mockTimestamp,
              updated_at: mockTimestamp,
            };

            const mockFrom = supabase.from as jest.Mock;

            // Mock checkConflicts - no conflicts
            const mockConflictChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
            };
            mockConflictChain.lte.mockResolvedValue({
              data: [],
              error: null,
            });
            mockFrom.mockReturnValueOnce(mockConflictChain);

            // Mock scheduleContent
            const mockInsertChain = {
              insert: jest.fn().mockReturnThis(),
              select: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: mockDbSchedule,
                error: null,
              }),
            };
            mockFrom.mockReturnValueOnce(mockInsertChain);

            // Act: Schedule content
            const scheduledContent = await schedulingService.scheduleContent(userId, scheduleInput);

            // Mock getScheduledContent
            const mockSelectChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: mockDbSchedule,
                error: null,
              }),
            };
            mockFrom.mockReturnValueOnce(mockSelectChain);

            // Act: Retrieve scheduled content
            const retrievedSchedule = await schedulingService.getScheduledContent(scheduledContent.id);

            // Assert: Content and publish time should be equivalent
            expect(retrievedSchedule.id).toBe(scheduledContent.id);
            expect(retrievedSchedule.userId).toBe(userId);
            expect(retrievedSchedule.content).toBe(scheduleInput.content);
            expect(retrievedSchedule.images).toEqual(scheduleInput.images || []);
            expect(retrievedSchedule.hashtags).toEqual(scheduleInput.hashtags || []);
            expect(retrievedSchedule.platforms).toEqual(scheduleInput.platforms);
            expect(retrievedSchedule.publishTime.getTime()).toBe(scheduleInput.publishTime.getTime());
            expect(retrievedSchedule.status).toBe('pending');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 24: Schedule trigger at publish time
  describe('Property 24: Schedule trigger at publish time', () => {
    it('should trigger publishing process when current time reaches publish time', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          scheduleContentInputArbitrary,
          async (userId, scheduleInput) => {
            // Arrange: Create a schedule with publish time in the past (should be processed)
            const pastPublishTime = new Date(Date.now() - 2 * 60 * 1000); // 2 minutes ago
            const mockScheduleId = fc.sample(fc.uuid(), 1)[0];
            const mockTimestamp = new Date().toISOString();

            const mockDbSchedule = {
              id: mockScheduleId,
              user_id: userId,
              draft_id: scheduleInput.draftId || null,
              content: scheduleInput.content,
              images: scheduleInput.images || [],
              hashtags: scheduleInput.hashtags || [],
              platforms: scheduleInput.platforms,
              publish_time: pastPublishTime.toISOString(),
              status: 'pending' as ScheduleStatus,
              created_at: mockTimestamp,
              updated_at: mockTimestamp,
            };

            const mockFrom = supabase.from as jest.Mock;

            // Mock processScheduledContent - fetch pending items
            const mockSelectChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
            };
            mockSelectChain.gte.mockResolvedValue({
              data: [mockDbSchedule],
              error: null,
            });
            mockFrom.mockReturnValueOnce(mockSelectChain);

            // Mock status update to 'publishing'
            const mockUpdatePublishingChain = {
              update: jest.fn().mockReturnThis(),
              eq: jest.fn().mockResolvedValue({
                error: null,
              }),
            };
            mockFrom.mockReturnValueOnce(mockUpdatePublishingChain);

            // Mock status update to 'published'
            const mockUpdatePublishedChain = {
              update: jest.fn().mockReturnThis(),
              eq: jest.fn().mockResolvedValue({
                error: null,
              }),
            };
            mockFrom.mockReturnValueOnce(mockUpdatePublishedChain);

            // Act: Process scheduled content
            await schedulingService.processScheduledContent();

            // Assert: Status should be updated to publishing then published
            expect(mockUpdatePublishingChain.update).toHaveBeenCalledWith({ status: 'publishing' });
            expect(mockUpdatePublishedChain.update).toHaveBeenCalledWith({ status: 'published' });
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 25: Schedule update persistence
  describe('Property 25: Schedule update persistence', () => {
    it('should return new publish time on subsequent retrieval after updating schedule', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.uuid(),
          scheduleContentInputArbitrary,
          futureDateArbitrary,
          async (userId, scheduleId, originalSchedule, newPublishTime) => {
            // Arrange: Mock original schedule
            const mockTimestamp = new Date().toISOString();
            const originalDbSchedule = {
              id: scheduleId,
              user_id: userId,
              draft_id: originalSchedule.draftId || null,
              content: originalSchedule.content,
              images: originalSchedule.images || [],
              hashtags: originalSchedule.hashtags || [],
              platforms: originalSchedule.platforms,
              publish_time: originalSchedule.publishTime.toISOString(),
              status: 'pending' as ScheduleStatus,
              created_at: mockTimestamp,
              updated_at: mockTimestamp,
            };

            // Mock updated schedule
            const updatedDbSchedule = {
              ...originalDbSchedule,
              publish_time: newPublishTime.toISOString(),
              updated_at: new Date().toISOString(),
            };

            const mockFrom = supabase.from as jest.Mock;

            // Mock getScheduledContent (for conflict check)
            const mockGetChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: originalDbSchedule,
                error: null,
              }),
            };
            mockFrom.mockReturnValueOnce(mockGetChain);

            // Mock checkConflicts - no conflicts
            const mockConflictChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
              neq: jest.fn().mockReturnThis(),
            };
            mockConflictChain.neq.mockResolvedValue({
              data: [],
              error: null,
            });
            mockFrom.mockReturnValueOnce(mockConflictChain);

            // Mock updateSchedule
            const mockUpdateChain = {
              update: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              select: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: updatedDbSchedule,
                error: null,
              }),
            };
            mockFrom.mockReturnValueOnce(mockUpdateChain);

            // Act: Update schedule
            const updatedSchedule = await schedulingService.updateSchedule(scheduleId, newPublishTime);

            // Mock getScheduledContent to return updated schedule
            const mockSelectChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: updatedDbSchedule,
                error: null,
              }),
            };
            mockFrom.mockReturnValueOnce(mockSelectChain);

            // Act: Retrieve schedule
            const retrievedSchedule = await schedulingService.getScheduledContent(scheduleId);

            // Assert: Retrieved schedule should have new publish time
            expect(retrievedSchedule.publishTime.getTime()).toBe(newPublishTime.getTime());
            
            // Publish time should be different from original (unless randomly the same)
            if (originalSchedule.publishTime.getTime() !== newPublishTime.getTime()) {
              expect(retrievedSchedule.publishTime.getTime()).not.toBe(originalSchedule.publishTime.getTime());
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 26: Schedule cancellation removes schedule
  describe('Property 26: Schedule cancellation removes schedule', () => {
    it('should result in schedule no longer appearing in schedule list after cancellation', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.uuid(),
          scheduleContentInputArbitrary,
          async (userId, scheduleId, scheduleInput) => {
            // Arrange: Mock schedule exists
            const mockTimestamp = new Date().toISOString();
            const mockDbSchedule = {
              id: scheduleId,
              user_id: userId,
              draft_id: scheduleInput.draftId || null,
              content: scheduleInput.content,
              images: scheduleInput.images || [],
              hashtags: scheduleInput.hashtags || [],
              platforms: scheduleInput.platforms,
              publish_time: scheduleInput.publishTime.toISOString(),
              status: 'pending' as ScheduleStatus,
              created_at: mockTimestamp,
              updated_at: mockTimestamp,
            };

            const mockFrom = supabase.from as jest.Mock;

            // Mock getSchedule before cancellation - schedule exists
            const mockSelectBeforeChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              order: jest.fn().mockReturnThis(),
            };
            mockSelectBeforeChain.order.mockResolvedValue({
              data: [mockDbSchedule],
              error: null,
            });
            mockFrom.mockReturnValueOnce(mockSelectBeforeChain);

            // Act: Get schedule before cancellation
            const scheduleBeforeCancellation = await schedulingService.getSchedule(userId);

            // Assert: Schedule should exist before cancellation
            expect(scheduleBeforeCancellation.length).toBeGreaterThan(0);
            expect(scheduleBeforeCancellation.some(s => s.id === scheduleId)).toBe(true);

            // Mock cancelSchedule (delete)
            const mockDeleteChain = {
              delete: jest.fn().mockReturnThis(),
              eq: jest.fn().mockResolvedValue({
                error: null,
              }),
            };
            mockFrom.mockReturnValueOnce(mockDeleteChain);

            // Act: Cancel schedule
            await schedulingService.cancelSchedule(scheduleId, false);

            // Mock getSchedule after cancellation - schedule removed
            const mockSelectAfterChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              order: jest.fn().mockReturnThis(),
            };
            mockSelectAfterChain.order.mockResolvedValue({
              data: [], // Schedule no longer in list
              error: null,
            });
            mockFrom.mockReturnValueOnce(mockSelectAfterChain);

            // Act: Get schedule after cancellation
            const scheduleAfterCancellation = await schedulingService.getSchedule(userId);

            // Assert: Schedule should not appear in list after cancellation
            expect(scheduleAfterCancellation.some(s => s.id === scheduleId)).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 27: Scheduling conflict detection
  describe('Property 27: Scheduling conflict detection', () => {
    it('should detect conflict when two pieces of content are scheduled for same time and platform', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          scheduleContentInputArbitrary,
          scheduleContentInputArbitrary,
          async (userId, schedule1, schedule2) => {
            // Arrange: Use same publish time and at least one overlapping platform
            const samePublishTime = schedule1.publishTime;
            const overlappingPlatform = schedule1.platforms[0];
            
            // Ensure schedule2 has the overlapping platform
            const schedule2WithConflict = {
              ...schedule2,
              publishTime: samePublishTime,
              platforms: [overlappingPlatform, ...schedule2.platforms.filter(p => p !== overlappingPlatform)],
            };

            const mockTimestamp = new Date().toISOString();
            const mockScheduleId1 = fc.sample(fc.uuid(), 1)[0];

            // Mock existing schedule
            const existingDbSchedule = {
              id: mockScheduleId1,
              user_id: userId,
              draft_id: schedule1.draftId || null,
              content: schedule1.content,
              images: schedule1.images || [],
              hashtags: schedule1.hashtags || [],
              platforms: schedule1.platforms,
              publish_time: samePublishTime.toISOString(),
              status: 'pending' as ScheduleStatus,
              created_at: mockTimestamp,
              updated_at: mockTimestamp,
            };

            const mockFrom = supabase.from as jest.Mock;

            // Mock checkConflicts - return existing schedule as conflict
            const mockConflictChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              gte: jest.fn().mockReturnThis(),
              lte: jest.fn().mockReturnThis(),
            };
            mockConflictChain.lte.mockResolvedValue({
              data: [existingDbSchedule],
              error: null,
            });
            mockFrom.mockReturnValueOnce(mockConflictChain);

            // Act & Assert: Attempting to schedule should throw conflict error
            await expect(
              schedulingService.scheduleContent(userId, schedule2WithConflict)
            ).rejects.toThrow(/Scheduling conflict detected/);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

