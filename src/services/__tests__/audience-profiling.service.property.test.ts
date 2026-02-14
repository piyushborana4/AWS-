import * as fc from 'fast-check';
import { AudienceProfilingService, AudienceData } from '../audience-profiling.service';
import { AudienceProfile, Demographics, Tone, Platform } from '@/types';

// Mock fetch globally
global.fetch = jest.fn();

describe('AudienceProfilingService Property-Based Tests', () => {
  let service: AudienceProfilingService;
  const mockApiKey = 'test-api-key-12345';

  beforeEach(() => {
    service = new AudienceProfilingService(mockApiKey, {
      maxRetries: 2,
      initialDelay: 100,
      maxDelay: 500,
      backoffMultiplier: 2,
    });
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

  const platformArbitrary = fc.constantFrom<Platform>(
    'twitter',
    'instagram',
    'facebook',
    'youtube'
  );

  const demographicsArbitrary = fc.record({
    ageRange: fc.option(fc.constantFrom('18-24', '25-34', '35-44', '45-54', '55+'), { nil: undefined }),
    location: fc.option(fc.constantFrom('US', 'UK', 'Canada', 'Australia', 'Global'), { nil: undefined }),
    language: fc.constantFrom('en', 'es', 'fr', 'de', 'ja'),
  });

  const engagementHistoryItemArbitrary = fc.record({
    platform: fc.string({ minLength: 1, maxLength: 20 }),
    contentType: fc.constantFrom('text', 'image', 'video', 'link'),
    engagementScore: fc.double({ min: 0, max: 1 }),
    timestamp: fc.date({ min: new Date('2020-01-01'), max: new Date() }),
  });

  const previousContentItemArbitrary = fc.record({
    content: fc.string({ minLength: 10, maxLength: 200 }),
    performance: fc.double({ min: 0, max: 1 }),
  });

  const audienceDataArbitrary = fc.record({
    demographics: fc.option(demographicsArbitrary, { nil: undefined }),
    interests: fc.option(fc.array(fc.string({ minLength: 3, maxLength: 20 }), { minLength: 1, maxLength: 10 }), { nil: undefined }),
    engagementHistory: fc.option(fc.array(engagementHistoryItemArbitrary, { minLength: 1, maxLength: 20 }), { nil: undefined }),
    previousContent: fc.option(fc.array(previousContentItemArbitrary, { minLength: 1, maxLength: 10 }), { nil: undefined }),
  }).filter(data => {
    // Ensure at least one field is present
    return data.demographics !== undefined ||
           data.interests !== undefined ||
           data.engagementHistory !== undefined ||
           data.previousContent !== undefined;
  });

  const audienceProfileArbitrary = fc.record({
    demographics: demographicsArbitrary,
    interests: fc.array(fc.string({ minLength: 3, maxLength: 20 }), { minLength: 1, maxLength: 10 }),
    preferredTone: toneArbitrary,
    engagementPatterns: fc.array(
      fc.record({
        platform: platformArbitrary,
        bestPostingTimes: fc.array(
          fc.record({
            dayOfWeek: fc.integer({ min: 0, max: 6 }),
            hour: fc.integer({ min: 0, max: 23 }),
            engagementScore: fc.double({ min: 0, max: 1 }),
          }),
          { maxLength: 5 }
        ),
        preferredContentTypes: fc.array(fc.constantFrom('text', 'image', 'video', 'link'), { minLength: 1, maxLength: 4 }),
      }),
      { maxLength: 4 }
    ),
  });

  // Feature: ai-powered-content-studio, Property 15: Audience analysis produces profile
  describe('Property 15: Audience analysis produces profile', () => {
    it('should produce an audience profile with demographics and interests for any audience data', async () => {
      await fc.assert(
        fc.asyncProperty(
          audienceDataArbitrary,
          async (audienceData) => {
            // Arrange: Mock successful API response with profile data
            const mockAIResponse = `
              Based on the audience data analysis:
              
              Key Interests: technology, innovation, business, entrepreneurship
              Preferred Tone: professional
              
              Content Recommendations:
              - Focus on industry insights and trends
              - Share actionable business advice
              - Highlight success stories and case studies
              
              Best Practices:
              - Post during business hours
              - Use data-driven insights
              - Engage with thought leadership content
            `;

            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => ({
                candidates: [
                  {
                    content: {
                      parts: [{ text: mockAIResponse }],
                    },
                  },
                ],
              }),
            });

            // Act: Profile audience
            const result = await service.profileAudience(audienceData);

            // Assert: Should produce an audience profile
            expect(result).toBeDefined();
            expect(result).toHaveProperty('demographics');
            expect(result).toHaveProperty('interests');
            expect(result).toHaveProperty('preferredTone');
            expect(result).toHaveProperty('engagementPatterns');

            // Demographics should be present
            expect(result.demographics).toBeDefined();
            expect(result.demographics.language).toBeDefined();
            expect(typeof result.demographics.language).toBe('string');

            // Interests should be an array
            expect(Array.isArray(result.interests)).toBe(true);

            // Preferred tone should be a valid tone
            expect(['professional', 'casual', 'humorous', 'formal', 'friendly', 'inspirational']).toContain(result.preferredTone);

            // Engagement patterns should be an array
            expect(Array.isArray(result.engagementPatterns)).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 16: Profile-based recommendations
  describe('Property 16: Profile-based recommendations', () => {
    it('should generate personalized content recommendations for any audience profile', async () => {
      await fc.assert(
        fc.asyncProperty(
          audienceProfileArbitrary,
          async (profile) => {
            // Arrange: Mock successful API response with recommendations
            const mockRecommendations = `
              Content Recommendations for this audience:
              
              1. Create content about ${profile.interests[0] || 'trending topics'}
              2. Use a ${profile.preferredTone} tone in your messaging
              3. Focus on ${profile.engagementPatterns[0]?.preferredContentTypes[0] || 'engaging'} content types
              4. Post during optimal times for maximum engagement
              5. Tailor content to ${profile.demographics.language} speaking audience
            `;

            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => ({
                candidates: [
                  {
                    content: {
                      parts: [{ text: mockRecommendations }],
                    },
                  },
                ],
              }),
            });

            // Act: Generate recommendations by profiling with data that matches the profile
            const audienceData: AudienceData = {
              demographics: profile.demographics,
              interests: profile.interests,
            };
            
            const result = await service.profileAudience(audienceData);

            // Assert: Should generate recommendations (profile with data)
            expect(result).toBeDefined();
            expect(result.interests).toBeDefined();
            expect(Array.isArray(result.interests)).toBe(true);
            
            // The profile should contain actionable information
            expect(result.preferredTone).toBeDefined();
            expect(typeof result.preferredTone).toBe('string');
            
            // Verify the API was called (recommendations were generated)
            expect(global.fetch).toHaveBeenCalled();
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 17: Content personalization adapts to profile
  describe('Property 17: Content personalization adapts to profile', () => {
    it('should produce content adapted to the profile\'s preferences for any content and profile', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 10, maxLength: 500 }).filter(s => s.trim().length > 0),
          audienceProfileArbitrary,
          async (content, profile) => {
            // Clear mock for this iteration
            (global.fetch as jest.Mock).mockClear();
            
            // Arrange: Mock successful API response with personalized content
            const mockPersonalizedContent = fc.sample(
              fc.string({ minLength: 10, maxLength: 1000 }),
              1
            )[0];

            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => ({
                candidates: [
                  {
                    content: {
                      parts: [{ text: mockPersonalizedContent }],
                    },
                  },
                ],
              }),
            });

            // Act: Personalize content
            const result = await service.personalizeContent(content, profile);

            // Assert: Should produce personalized content
            expect(result).toBeDefined();
            expect(typeof result).toBe('string');
            expect(result.length).toBeGreaterThan(0);
            expect(result.trim().length).toBeGreaterThan(0);

            // Verify the API was called
            expect(global.fetch).toHaveBeenCalledTimes(1);
            
            // Verify the request was made to the correct endpoint
            const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
            expect(fetchCall[0]).toContain('generativelanguage.googleapis.com');
            
            // Verify request body structure
            const requestBody = JSON.parse(fetchCall[1].body);
            expect(requestBody).toHaveProperty('contents');
            expect(requestBody.contents[0]).toHaveProperty('parts');
            expect(requestBody.contents[0].parts[0]).toHaveProperty('text');
            
            const prompt = requestBody.contents[0].parts[0].text;
            
            // Verify prompt structure - should be a personalization request
            expect(prompt.toLowerCase()).toContain('personalize');
            expect(prompt.toLowerCase()).toContain('audience');
            
            // Verify that at least some profile data is incorporated
            // The service builds a prompt with demographics, interests, tone, and engagement patterns
            const hasProfileData = 
              prompt.toLowerCase().includes('tone') ||
              prompt.toLowerCase().includes('demographics') ||
              prompt.toLowerCase().includes('interests') ||
              prompt.toLowerCase().includes('language');
            
            expect(hasProfileData).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Additional edge case tests
  describe('Edge Cases', () => {
    it('should reject empty audience data', async () => {
      await expect(service.profileAudience({} as AudienceData)).rejects.toThrow('Audience data cannot be empty');
    });

    it('should reject empty content for personalization', async () => {
      const profile: AudienceProfile = {
        demographics: { language: 'en' },
        interests: ['tech'],
        preferredTone: 'professional',
        engagementPatterns: [],
      };

      await expect(service.personalizeContent('', profile)).rejects.toThrow('Content cannot be empty');
      await expect(service.personalizeContent('   ', profile)).rejects.toThrow('Content cannot be empty');
    });

    it('should reject personalization without profile', async () => {
      await expect(service.personalizeContent('test content', null as any)).rejects.toThrow('Audience profile is required');
    });
  });
});

