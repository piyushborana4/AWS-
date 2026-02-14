import * as fc from 'fast-check';
import { NLPService } from '../nlp.service';

// Mock fetch globally
global.fetch = jest.fn();

describe('NLPService Property-Based Tests', () => {
  let service: NLPService;
  const mockApiKey = 'test-api-key-12345';

  beforeEach(() => {
    service = new NLPService(mockApiKey, {
      maxRetries: 2,
      initialDelay: 100,
      maxDelay: 500,
      backoffMultiplier: 2,
    });
    service.clearCache();
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockClear();
  });

  // Custom arbitrary for generating meaningful content with words
  const meaningfulContentArbitrary = fc
    .array(
      fc.oneof(
        fc.constantFrom(
          'technology', 'innovation', 'business', 'marketing', 'social', 'media',
          'content', 'digital', 'strategy', 'growth', 'development', 'design',
          'creative', 'analytics', 'engagement', 'audience', 'brand', 'community',
          'platform', 'network', 'communication', 'collaboration', 'productivity'
        ),
        fc.lorem({ maxCount: 1 })
      ),
      { minLength: 3, maxLength: 50 }
    )
    .map(words => words.join(' '));

  // Feature: ai-powered-content-studio, Property 18: Hashtag generation produces ranked list
  describe('Property 18: Hashtag generation produces ranked list', () => {
    it('should produce a non-empty list of hashtags ranked by relevance for any content with sufficient length', async () => {
      await fc.assert(
        fc.asyncProperty(
          meaningfulContentArbitrary.filter(s => s.trim().length >= 10),
          fc.integer({ min: 1, max: 20 }),
          async (content, maxCount) => {
            // Clear cache for each iteration
            service.clearCache();
            (global.fetch as jest.Mock).mockClear();

            // Arrange: Mock successful API response (not needed for hashtag generation as it uses local processing)
            // The service uses local keyword extraction and hashtag generation

            // Act: Generate hashtags
            const result = await service.generateHashtags(content, maxCount);

            // Assert: Should produce a non-empty list of hashtags
            expect(result).toBeDefined();
            expect(Array.isArray(result)).toBe(true);
            expect(result.length).toBeGreaterThan(0);

            // All items should be strings starting with #
            result.forEach(hashtag => {
              expect(typeof hashtag).toBe('string');
              expect(hashtag.startsWith('#')).toBe(true);
              expect(hashtag.length).toBeGreaterThan(1);
            });

            // Hashtags should be unique (ranked list implies no duplicates)
            const uniqueHashtags = new Set(result);
            expect(uniqueHashtags.size).toBe(result.length);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 19: Hashtag count limit
  describe('Property 19: Hashtag count limit', () => {
    it('should return no more than the specified maximum hashtag count', async () => {
      await fc.assert(
        fc.asyncProperty(
          meaningfulContentArbitrary.filter(s => s.trim().length >= 10),
          fc.integer({ min: 1, max: 20 }),
          async (content, maxCount) => {
            // Clear cache for each iteration
            service.clearCache();
            (global.fetch as jest.Mock).mockClear();

            // Act: Generate hashtags with maxCount limit
            const result = await service.generateHashtags(content, maxCount);

            // Assert: Should return no more than maxCount hashtags
            expect(result).toBeDefined();
            expect(Array.isArray(result)).toBe(true);
            expect(result.length).toBeLessThanOrEqual(maxCount);
            expect(result.length).toBeGreaterThan(0);

            // All items should be valid hashtags
            result.forEach(hashtag => {
              expect(typeof hashtag).toBe('string');
              expect(hashtag.startsWith('#')).toBe(true);
            });
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 35: Sentiment classification
  describe('Property 35: Sentiment classification', () => {
    it('should classify any text content as positive, negative, or neutral with a confidence score', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
          async (text) => {
            // Clear cache for each iteration
            service.clearCache();
            (global.fetch as jest.Mock).mockClear();

            // Arrange: Mock successful sentiment API response
            const mockSentimentData = fc.sample(
              fc.record({
                label: fc.constantFrom('POSITIVE', 'NEGATIVE'),
                score: fc.double({ min: 0.5, max: 1.0 }),
              }),
              2
            );

            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => [mockSentimentData],
            });

            // Act: Analyze sentiment
            const result = await service.analyzeSentiment(text);

            // Assert: Should classify sentiment with required properties
            expect(result).toBeDefined();
            expect(result.label).toBeDefined();
            expect(['positive', 'negative', 'neutral']).toContain(result.label);

            // Should have a score between 0 and 1
            expect(result.score).toBeDefined();
            expect(typeof result.score).toBe('number');
            expect(result.score).toBeGreaterThanOrEqual(0);
            expect(result.score).toBeLessThanOrEqual(1);

            // Should have a confidence score between 0 and 1
            expect(result.confidence).toBeDefined();
            expect(typeof result.confidence).toBe('number');
            expect(result.confidence).toBeGreaterThanOrEqual(0);
            expect(result.confidence).toBeLessThanOrEqual(1);

            // Verify API was called
            expect(global.fetch).toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

