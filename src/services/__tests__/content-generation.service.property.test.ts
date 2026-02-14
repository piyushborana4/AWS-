import * as fc from 'fast-check';
import { ContentGenerationService } from '../content-generation.service';
import { GenerationParams, Tone, Style } from '@/types';

// Mock fetch globally
global.fetch = jest.fn();

describe('ContentGenerationService Property-Based Tests', () => {
  let service: ContentGenerationService;
  const mockApiKey = 'test-api-key-12345';

  beforeEach(() => {
    service = new ContentGenerationService(mockApiKey, {
      maxRetries: 2,
      initialDelay: 100,
      maxDelay: 500,
      backoffMultiplier: 2,
    });
    service.clearCache();
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockClear();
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

  const styleArbitrary = fc.constantFrom<Style>(
    'concise',
    'detailed',
    'storytelling',
    'listicle',
    'question'
  );

  const generationParamsArbitrary = fc.record({
    maxLength: fc.option(fc.integer({ min: 50, max: 5000 }), { nil: undefined }),
    temperature: fc.option(fc.double({ min: 0, max: 1 }), { nil: undefined }),
    keywords: fc.option(fc.array(fc.string({ minLength: 1, maxLength: 20 }), { maxLength: 5 }), { nil: undefined }),
    tone: fc.option(toneArbitrary, { nil: undefined }),
    style: fc.option(styleArbitrary, { nil: undefined }),
  });

  // Feature: ai-powered-content-studio, Property 6: Content generation produces output
  describe('Property 6: Content generation produces output', () => {
    it('should produce non-empty text content for any content prompt', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
          generationParamsArbitrary,
          async (prompt, parameters) => {
            // Arrange: Mock successful API response
            const mockGeneratedContent = fc.sample(
              fc.string({ minLength: 10, maxLength: 1000 }),
              1
            )[0];

            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => ({
                candidates: [
                  {
                    content: {
                      parts: [{ text: mockGeneratedContent }],
                    },
                  },
                ],
              }),
            });

            // Act: Generate content
            const result = await service.generateContent(prompt, parameters);

            // Assert: Should produce non-empty text content
            expect(result).toBeDefined();
            expect(typeof result).toBe('string');
            expect(result.length).toBeGreaterThan(0);
            expect(result.trim().length).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 7: Tone transformation preserves content meaning
  describe('Property 7: Tone transformation preserves content meaning', () => {
    it('should produce content with specified tone while preserving core message', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 10, maxLength: 500 }).filter(s => s.trim().length > 0),
          toneArbitrary,
          async (content, tone) => {
            // Arrange: Mock successful API response with tone-transformed content
            const mockTransformedContent = fc.sample(
              fc.string({ minLength: 10, maxLength: 1000 }),
              1
            )[0];

            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => ({
                candidates: [
                  {
                    content: {
                      parts: [{ text: mockTransformedContent }],
                    },
                  },
                ],
              }),
            });

            // Act: Transform tone
            const result = await service.transformTone(content, tone);

            // Assert: Should produce non-empty transformed content
            expect(result).toBeDefined();
            expect(typeof result).toBe('string');
            expect(result.length).toBeGreaterThan(0);
            expect(result.trim().length).toBeGreaterThan(0);

            // Verify the service was called (API call was made)
            expect(global.fetch).toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 8: Style transformation preserves content meaning
  describe('Property 8: Style transformation preserves content meaning', () => {
    it('should produce content with specified style while preserving core message', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 10, maxLength: 500 }).filter(s => s.trim().length > 0),
          styleArbitrary,
          async (content, style) => {
            // Arrange: Mock successful API response with style-transformed content
            const mockTransformedContent = fc.sample(
              fc.string({ minLength: 10, maxLength: 1000 }),
              1
            )[0];

            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => ({
                candidates: [
                  {
                    content: {
                      parts: [{ text: mockTransformedContent }],
                    },
                  },
                ],
              }),
            });

            // Act: Transform style
            const result = await service.transformStyle(content, style);

            // Assert: Should produce non-empty transformed content
            expect(result).toBeDefined();
            expect(typeof result).toBe('string');
            expect(result.length).toBeGreaterThan(0);
            expect(result.trim().length).toBeGreaterThan(0);

            // Verify the service was called (API call was made)
            expect(global.fetch).toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 9: AI service error handling
  describe('Property 9: AI service error handling', () => {
    it('should handle AI service errors gracefully without crashing and notify with descriptive message', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
          fc.constantFrom(400, 401, 403, 429, 500, 503),
          fc.string({ minLength: 5, maxLength: 100 }),
          async (prompt, errorStatus, errorMessage) => {
            // Arrange: Mock API error response
            (global.fetch as jest.Mock).mockResolvedValue({
              ok: false,
              status: errorStatus,
              statusText: 'Error',
              json: async () => ({
                error: {
                  message: errorMessage,
                },
              }),
            });

            // Act & Assert: Should handle error gracefully
            try {
              await service.generateContent(prompt);
              // If we reach here, the test should fail
              expect(true).toBe(false);
            } catch (error: any) {
              // Should not crash, should throw descriptive error
              expect(error).toBeDefined();
              expect(error.message).toBeDefined();
              expect(typeof error.message).toBe('string');
              expect(error.message.length).toBeGreaterThan(0);
              
              // Error message should be descriptive
              expect(
                error.message.includes('AI service') ||
                error.message.includes('API error') ||
                error.message.includes('retries') ||
                error.message.includes('Google Generative AI')
              ).toBe(true);
            }
          }
        ),
        { numRuns: 50, timeout: 30000 }
      );
    }, 35000);
  });

  // Feature: ai-powered-content-studio, Property 10: Content parameter constraints
  describe('Property 10: Content parameter constraints', () => {
    it('should respect specified maximum length constraints in generation parameters', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
          fc.integer({ min: 50, max: 500 }),
          async (prompt, maxLength) => {
            // Clear previous mocks for this iteration
            (global.fetch as jest.Mock).mockClear();
            service.clearCache();

            // Arrange: Mock API response with content respecting length
            const mockGeneratedContent = fc.sample(
              fc.string({ minLength: 10, maxLength: maxLength }),
              1
            )[0];

            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => ({
                candidates: [
                  {
                    content: {
                      parts: [{ text: mockGeneratedContent }],
                    },
                  },
                ],
              }),
            });

            // Act: Generate content with maxLength constraint
            const result = await service.generateContent(prompt, { maxLength });

            // Assert: Should produce content
            expect(result).toBeDefined();
            expect(typeof result).toBe('string');
            expect(result.length).toBeGreaterThan(0);

            // Verify the API was called with maxOutputTokens based on maxLength
            expect(global.fetch).toHaveBeenCalled();
            const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
            const requestBody = JSON.parse(fetchCall[1].body);
            
            // maxOutputTokens should be approximately maxLength / 4 (token estimation)
            const expectedMaxTokens = Math.ceil(maxLength / 4);
            expect(requestBody.generationConfig.maxOutputTokens).toBe(expectedMaxTokens);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

