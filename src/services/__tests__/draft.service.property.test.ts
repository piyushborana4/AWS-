import * as fc from 'fast-check';
import { DraftService, DraftContent } from '../draft.service';
import { supabase } from '@/lib/supabase-client';
import { Draft, Tone, Platform } from '@/types';

// Mock Supabase
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => ({
      insert: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      single: jest.fn(),
      order: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn(),
    })),
  },
}));

describe('DraftService Property-Based Tests', () => {
  let draftService: DraftService;

  beforeEach(() => {
    draftService = new DraftService();
    jest.clearAllMocks();
  });

  // Custom arbitraries for domain-specific types
  const toneArbitrary = fc.constantFrom<Tone>(
    'professional',
    'casual',
    'humorous',
    'formal',
    'friendly',
    'inspirational'
  );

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

  const draftContentArbitrary = fc.record({
    content: fc.string({ minLength: 1, maxLength: 5000 }),
    images: fc.array(imageArbitrary, { maxLength: 5 }),
    hashtags: fc.array(fc.string({ minLength: 1, maxLength: 30 }), { maxLength: 10 }),
    tone: fc.option(toneArbitrary, { nil: undefined }),
    metadata: fc.option(
      fc.record({
        targetPlatforms: fc.array(platformArbitrary, { maxLength: 4 }),
      }),
      { nil: undefined }
    ),
  });

  // Feature: ai-powered-content-studio, Property 20: Draft round-trip consistency
  describe('Property 20: Draft round-trip consistency', () => {
    it('should return equivalent content and metadata after saving and retrieving a draft', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          draftContentArbitrary,
          async (userId, draftContent) => {
            // Arrange: Mock database responses
            const mockDraftId = fc.sample(fc.uuid(), 1)[0];
            const mockTimestamp = new Date().toISOString();

            const mockDbDraft = {
              id: mockDraftId,
              user_id: userId,
              content: draftContent.content,
              images: draftContent.images || [],
              hashtags: draftContent.hashtags || [],
              tone: draftContent.tone,
              metadata: {
                wordCount: draftContent.content.trim().split(/\s+/).filter(w => w.length > 0).length,
                characterCount: draftContent.content.length,
                targetPlatforms: draftContent.metadata?.targetPlatforms || [],
                audienceProfile: draftContent.metadata?.audienceProfile,
              },
              created_at: mockTimestamp,
              updated_at: mockTimestamp,
            };

            // Mock createDraft
            const mockFrom = supabase.from as jest.Mock;
            const mockInsertChain = {
              insert: jest.fn().mockReturnThis(),
              select: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: mockDbDraft,
                error: null,
              }),
            };
            mockFrom.mockReturnValue(mockInsertChain);

            // Act: Create draft
            const createdDraft = await draftService.createDraft(userId, draftContent);

            // Mock getDraft
            const mockSelectChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: mockDbDraft,
                error: null,
              }),
            };
            mockFrom.mockReturnValue(mockSelectChain);

            // Act: Retrieve draft
            const retrievedDraft = await draftService.getDraft(createdDraft.id);

            // Assert: Content and metadata should be equivalent
            expect(retrievedDraft.id).toBe(createdDraft.id);
            expect(retrievedDraft.userId).toBe(userId);
            expect(retrievedDraft.content).toBe(draftContent.content);
            expect(retrievedDraft.images).toEqual(draftContent.images || []);
            expect(retrievedDraft.hashtags).toEqual(draftContent.hashtags || []);
            expect(retrievedDraft.tone).toBe(draftContent.tone);
            expect(retrievedDraft.metadata.targetPlatforms).toEqual(
              draftContent.metadata?.targetPlatforms || []
            );
            expect(retrievedDraft.metadata.characterCount).toBe(draftContent.content.length);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 21: Draft update persistence
  describe('Property 21: Draft update persistence', () => {
    it('should return new content on subsequent retrieval after updating a draft', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.uuid(),
          draftContentArbitrary,
          draftContentArbitrary,
          async (userId, draftId, originalContent, updatedContent) => {
            // Arrange: Mock original draft
            const mockTimestamp = new Date().toISOString();
            const originalDbDraft = {
              id: draftId,
              user_id: userId,
              content: originalContent.content,
              images: originalContent.images || [],
              hashtags: originalContent.hashtags || [],
              tone: originalContent.tone,
              metadata: {
                wordCount: originalContent.content.trim().split(/\s+/).filter(w => w.length > 0).length,
                characterCount: originalContent.content.length,
                targetPlatforms: originalContent.metadata?.targetPlatforms || [],
              },
              created_at: mockTimestamp,
              updated_at: mockTimestamp,
            };

            // Mock updated draft
            const updatedDbDraft = {
              ...originalDbDraft,
              content: updatedContent.content,
              images: updatedContent.images || [],
              hashtags: updatedContent.hashtags || [],
              tone: updatedContent.tone,
              metadata: {
                wordCount: updatedContent.content.trim().split(/\s+/).filter(w => w.length > 0).length,
                characterCount: updatedContent.content.length,
                targetPlatforms: updatedContent.metadata?.targetPlatforms || [],
              },
              updated_at: new Date().toISOString(),
            };

            const mockFrom = supabase.from as jest.Mock;

            // Mock updateDraft
            const mockUpdateChain = {
              update: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              select: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: updatedDbDraft,
                error: null,
              }),
            };
            mockFrom.mockReturnValue(mockUpdateChain);

            // Act: Update draft
            const updatedDraft = await draftService.updateDraft(draftId, updatedContent);

            // Mock getDraft to return updated content
            const mockSelectChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              single: jest.fn().mockResolvedValue({
                data: updatedDbDraft,
                error: null,
              }),
            };
            mockFrom.mockReturnValue(mockSelectChain);

            // Act: Retrieve draft
            const retrievedDraft = await draftService.getDraft(draftId);

            // Assert: Retrieved draft should have updated content
            expect(retrievedDraft.content).toBe(updatedContent.content);
            expect(retrievedDraft.images).toEqual(updatedContent.images || []);
            expect(retrievedDraft.hashtags).toEqual(updatedContent.hashtags || []);
            expect(retrievedDraft.tone).toBe(updatedContent.tone);
            expect(retrievedDraft.metadata.characterCount).toBe(updatedContent.content.length);
            
            // Content should be different from original (unless randomly the same)
            if (originalContent.content !== updatedContent.content) {
              expect(retrievedDraft.content).not.toBe(originalContent.content);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 22: Draft deletion removes draft
  describe('Property 22: Draft deletion removes draft', () => {
    it('should result in draft no longer appearing in user draft list after deletion', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.uuid(),
          draftContentArbitrary,
          async (userId, draftId, draftContent) => {
            // Arrange: Mock draft exists
            const mockTimestamp = new Date().toISOString();
            const mockDbDraft = {
              id: draftId,
              user_id: userId,
              content: draftContent.content,
              images: draftContent.images || [],
              hashtags: draftContent.hashtags || [],
              tone: draftContent.tone,
              metadata: {
                wordCount: draftContent.content.trim().split(/\s+/).filter(w => w.length > 0).length,
                characterCount: draftContent.content.length,
                targetPlatforms: draftContent.metadata?.targetPlatforms || [],
              },
              created_at: mockTimestamp,
              updated_at: mockTimestamp,
            };

            const mockFrom = supabase.from as jest.Mock;

            // Mock getDrafts before deletion - draft exists
            const mockSelectBeforeChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              order: jest.fn().mockReturnThis(),
            };
            mockSelectBeforeChain.order.mockResolvedValue({
              data: [mockDbDraft],
              error: null,
            });
            mockFrom.mockReturnValue(mockSelectBeforeChain);

            // Act: Get drafts before deletion
            const draftsBeforeDeletion = await draftService.getDrafts(userId);

            // Assert: Draft should exist before deletion
            expect(draftsBeforeDeletion.length).toBeGreaterThan(0);
            expect(draftsBeforeDeletion.some(d => d.id === draftId)).toBe(true);

            // Mock deleteDraft
            const mockDeleteChain = {
              delete: jest.fn().mockReturnThis(),
              eq: jest.fn().mockResolvedValue({
                error: null,
              }),
            };
            mockFrom.mockReturnValue(mockDeleteChain);

            // Act: Delete draft
            await draftService.deleteDraft(draftId);

            // Mock getDrafts after deletion - draft removed
            const mockSelectAfterChain = {
              select: jest.fn().mockReturnThis(),
              eq: jest.fn().mockReturnThis(),
              order: jest.fn().mockReturnThis(),
            };
            mockSelectAfterChain.order.mockResolvedValue({
              data: [], // Draft no longer in list
              error: null,
            });
            mockFrom.mockReturnValue(mockSelectAfterChain);

            // Act: Get drafts after deletion
            const draftsAfterDeletion = await draftService.getDrafts(userId);

            // Assert: Draft should not appear in list after deletion
            expect(draftsAfterDeletion.some(d => d.id === draftId)).toBe(false);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

