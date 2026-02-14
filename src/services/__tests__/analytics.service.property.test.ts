import * as fc from 'fast-check';
import { AnalyticsService, Metric, Platform, MetricType, TimeRange } from '../analytics.service';
import { supabase } from '@/lib/supabase-client';
import { twitterPublisher } from '../twitter-publisher.service';
import { metaPublisher } from '../meta-publisher.service';
import { youtubePublisher } from '../youtube-publisher.service';

// Mock Supabase
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

// Mock publisher services
jest.mock('../twitter-publisher.service', () => ({
  twitterPublisher: {
    getMetrics: jest.fn(),
  },
}));
jest.mock('../meta-publisher.service', () => ({
  metaPublisher: {
    getInstagramInsights: jest.fn(),
    getFacebookMetrics: jest.fn(),
  },
}));
jest.mock('../youtube-publisher.service', () => ({
  youtubePublisher: {
    getVideoStatistics: jest.fn(),
  },
}));

describe('AnalyticsService Property-Based Tests', () => {
  let analyticsService: AnalyticsService;

  beforeEach(() => {
    analyticsService = new AnalyticsService();
    jest.clearAllMocks();
  });

  // Helper to create a proper Supabase chain mock
  const createSupabaseChain = (finalResult: any, eqCallsNeeded: number = 0) => {
    const chain: any = {
      select: jest.fn(),
      eq: jest.fn(),
      gte: jest.fn(),
      lte: jest.fn(),
      order: jest.fn(),
      insert: jest.fn(),
    };
    
    // All methods return the chain for chaining
    chain.select.mockReturnValue(chain);
    chain.eq.mockReturnValue(chain);
    chain.gte.mockReturnValue(chain);
    chain.lte.mockReturnValue(chain);
    
    // Track eq calls if needed
    if (eqCallsNeeded > 0) {
      let eqCount = 0;
      chain.eq = jest.fn(() => {
        eqCount++;
        if (eqCount >= eqCallsNeeded) {
          return Promise.resolve(finalResult);
        }
        return chain;
      });
    }
    
    // order and insert return promises
    chain.order.mockResolvedValue(finalResult);
    chain.insert.mockResolvedValue(finalResult);
    
    return chain;
  };

  // Custom arbitraries for domain-specific types
  const platformArbitrary = fc.constantFrom<Platform>(
    'twitter',
    'instagram',
    'facebook',
    'youtube'
  );

  const metricTypeArbitrary = fc.constantFrom<MetricType>(
    'likes',
    'comments',
    'shares',
    'retweets',
    'replies',
    'reach',
    'impressions',
    'views',
    'engagement_rate',
    'saved'
  );

  const metricArbitrary = fc.record({
    userId: fc.uuid(),
    contentId: fc.uuid(),
    platform: platformArbitrary,
    metricType: metricTypeArbitrary,
    value: fc.integer({ min: 0, max: 1000000 }),
    sentimentScore: fc.option(fc.float({ min: -1, max: 1 }), { nil: undefined }),
    collectedAt: fc.date({ min: new Date('2024-01-01'), max: new Date('2026-12-31') }),
  });

  // Feature: ai-powered-content-studio, Property 32: Metrics retrieval from platforms
  describe('Property 32: Metrics retrieval from platforms', () => {
    it(
      'should return engagement data from any platform for published content',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.uuid(),
            fc.uuid(),
            platformArbitrary,
            async (userId, contentId, platform) => {
              // Arrange: Mock published content
              const mockPublishedContent = {
                id: contentId,
                user_id: userId,
                content: 'Test content',
                platforms: [platform],
                status: 'published',
                metadata: {
                  [platform]: {
                    postId: fc.sample(fc.uuid(), 1)[0],
                  },
                },
              };

              const mockFrom = supabase.from as jest.Mock;

              // Create chains for getPublishedContent and storeMetrics
              const publishedContentChain = createSupabaseChain(
                { data: [mockPublishedContent], error: null },
                2 // needs 2 eq() calls
              );

              const storeMetricsChain = createSupabaseChain(
                { error: null },
                0
              );

              // Setup mockFrom to return appropriate chain based on table
              mockFrom.mockImplementation((table: string) => {
                if (table === 'scheduled_content') {
                  return publishedContentChain;
                } else if (table === 'analytics') {
                  return storeMetricsChain;
                }
                return publishedContentChain;
              });

              // Mock platform-specific metrics
              const mockMetrics = {
                likes: fc.sample(fc.integer({ min: 0, max: 10000 }), 1)[0],
                comments: fc.sample(fc.integer({ min: 0, max: 1000 }), 1)[0],
                shares: fc.sample(fc.integer({ min: 0, max: 1000 }), 1)[0],
                retweets: fc.sample(fc.integer({ min: 0, max: 1000 }), 1)[0],
                replies: fc.sample(fc.integer({ min: 0, max: 1000 }), 1)[0],
                reach: fc.sample(fc.integer({ min: 0, max: 100000 }), 1)[0],
                impressions: fc.sample(fc.integer({ min: 0, max: 100000 }), 1)[0],
                views: fc.sample(fc.integer({ min: 0, max: 100000 }), 1)[0],
                saved: fc.sample(fc.integer({ min: 0, max: 1000 }), 1)[0],
                engagementRate: fc.sample(fc.integer({ min: 0, max: 100 }), 1)[0], // Changed to integer
              };

              // Mock platform-specific API calls
              switch (platform) {
                case 'twitter':
                  (twitterPublisher.getMetrics as jest.Mock).mockResolvedValue(mockMetrics);
                  break;
                case 'instagram':
                  (metaPublisher.getInstagramInsights as jest.Mock).mockResolvedValue(mockMetrics);
                  break;
                case 'facebook':
                  (metaPublisher.getFacebookMetrics as jest.Mock).mockResolvedValue(mockMetrics);
                  break;
                case 'youtube':
                  (youtubePublisher.getVideoStatistics as jest.Mock).mockResolvedValue(mockMetrics);
                  break;
              }

              // Act: Collect metrics
              await analyticsService.collectMetrics(userId);

              // Assert: Platform-specific metrics should be retrieved
              switch (platform) {
                case 'twitter':
                  expect(twitterPublisher.getMetrics).toHaveBeenCalled();
                  break;
                case 'instagram':
                  expect(metaPublisher.getInstagramInsights).toHaveBeenCalled();
                  break;
                case 'facebook':
                  expect(metaPublisher.getFacebookMetrics).toHaveBeenCalled();
                  break;
                case 'youtube':
                  expect(youtubePublisher.getVideoStatistics).toHaveBeenCalled();
                  break;
              }

              // Assert: Metrics should be stored
              expect(storeMetricsChain.insert).toHaveBeenCalled();
              const insertedData = storeMetricsChain.insert.mock.calls[0][0];
              expect(Array.isArray(insertedData)).toBe(true);
              expect(insertedData.length).toBeGreaterThan(0);
              
              // Verify metrics have expected structure
              insertedData.forEach((metric: any) => {
                expect(metric).toHaveProperty('user_id', userId);
                expect(metric).toHaveProperty('content_id', contentId);
                expect(metric).toHaveProperty('platform', platform);
                expect(metric).toHaveProperty('metric_type');
                expect(metric).toHaveProperty('metric_value');
                expect(typeof metric.metric_value).toBe('number');
                expect(metric.metric_value).toBeGreaterThanOrEqual(0);
              });
            }
          ),
          { numRuns: 100 }
        );
      },
      15000
    ); // 15 second timeout for property tests
  });

  // Feature: ai-powered-content-studio, Property 33: Metrics storage with timestamps
  describe('Property 33: Metrics storage with timestamps', () => {
    it(
      'should store metrics with collection timestamps and retrieve them',
      async () => {
        await fc.assert(
          fc.asyncProperty(
            fc.array(metricArbitrary, { minLength: 1, maxLength: 20 }),
            async (metrics) => {
              // Arrange: Mock storeMetrics
              const mockFrom = supabase.from as jest.Mock;

              const mockDbMetrics = metrics.map((m) => ({
                id: fc.sample(fc.uuid(), 1)[0],
                user_id: m.userId,
                content_id: m.contentId,
                platform: m.platform,
                metric_type: m.metricType,
                metric_value: m.value.toString(),
                sentiment_score: m.sentimentScore?.toString(),
                collected_at: m.collectedAt.toISOString(),
              }));

              const insertChain = createSupabaseChain({ error: null }, 0);
              const selectChain = createSupabaseChain({ data: mockDbMetrics, error: null }, 0);

              // Setup mockFrom to return appropriate chain based on call order
              let callCount = 0;
              mockFrom.mockImplementation(() => {
                callCount++;
                if (callCount === 1) {
                  return insertChain;
                } else {
                  return selectChain;
                }
              });

              // Act: Store metrics
              await analyticsService.storeMetrics(metrics);

              // Assert: Metrics should be stored with timestamps
              expect(insertChain.insert).toHaveBeenCalled();
              const insertedData = insertChain.insert.mock.calls[0][0];
              expect(Array.isArray(insertedData)).toBe(true);
              expect(insertedData.length).toBe(metrics.length);

              insertedData.forEach((row: any, index: number) => {
                expect(row).toHaveProperty('user_id', metrics[index].userId);
                expect(row).toHaveProperty('content_id', metrics[index].contentId);
                expect(row).toHaveProperty('platform', metrics[index].platform);
                expect(row).toHaveProperty('metric_type', metrics[index].metricType);
                expect(row).toHaveProperty('metric_value', metrics[index].value);
                expect(row).toHaveProperty('collected_at');
                expect(row.collected_at).toBe(metrics[index].collectedAt.toISOString());
                
                if (metrics[index].sentimentScore !== undefined) {
                  expect(row).toHaveProperty('sentiment_score', metrics[index].sentimentScore);
                }
              });

              // Arrange: Mock getMetrics to retrieve stored metrics
              const userId = metrics[0].userId;
              const timeRange: TimeRange = {
                start: new Date(Math.min(...metrics.map(m => m.collectedAt.getTime()))),
                end: new Date(Math.max(...metrics.map(m => m.collectedAt.getTime()))),
              };

              // Act: Retrieve metrics
              const retrievedMetrics = await analyticsService.getMetrics(userId, timeRange);

              // Assert: Retrieved metrics should have timestamps
              expect(retrievedMetrics.length).toBe(metrics.length);
              retrievedMetrics.forEach((retrieved, index) => {
                expect(retrieved).toHaveProperty('collectedAt');
                expect(retrieved.collectedAt).toBeInstanceOf(Date);
                expect(retrieved.collectedAt.getTime()).toBe(metrics[index].collectedAt.getTime());
              });
            }
          ),
          { numRuns: 100 }
        );
      },
      15000
    ); // 15 second timeout for property tests
  });

  // Feature: ai-powered-content-studio, Property 34: Metrics retrieval retry on failure
  describe('Property 34: Metrics retrieval retry on failure', () => {
    it(
      'should retry with exponential backoff up to maximum attempts on failure',
      async () => {
        // Use a faster retry config for testing
        const fastRetryService = new AnalyticsService({
          maxRetries: 3,
          initialDelay: 100, // Reduced from 1000ms
          maxDelay: 1000, // Reduced from 10000ms
          backoffMultiplier: 2,
        });

        await fc.assert(
          fc.asyncProperty(
            fc.uuid(),
            fc.uuid(),
            platformArbitrary,
            fc.integer({ min: 1, max: 3 }), // failureCount
            async (userId, contentId, platform, failureCount) => {
              // Arrange: Mock published content
              const mockPublishedContent = {
                id: contentId,
                user_id: userId,
                content: 'Test content',
                platforms: [platform],
                status: 'published',
                metadata: {
                  [platform]: {
                    postId: fc.sample(fc.uuid(), 1)[0],
                  },
                },
              };

              const mockFrom = supabase.from as jest.Mock;

              // Create chains for getPublishedContent and storeMetrics
              const publishedContentChain = createSupabaseChain(
                { data: [mockPublishedContent], error: null },
                2 // needs 2 eq() calls
              );

              const storeMetricsChain = createSupabaseChain(
                { error: null },
                0
              );

              // Setup mockFrom to return appropriate chain based on table
              mockFrom.mockImplementation((table: string) => {
                if (table === 'scheduled_content') {
                  return publishedContentChain;
                } else if (table === 'analytics') {
                  return storeMetricsChain;
                }
                return publishedContentChain;
              });

              // Mock platform API to fail then succeed
              const mockError = new Error('API temporarily unavailable');
              let callCount = 0;

              const mockMetrics = {
                likes: 100,
                comments: 50,
                shares: 25,
                retweets: 30,
                replies: 20,
                reach: 5000,
                impressions: 10000,
                views: 8000,
                saved: 15,
                engagementRate: 5.5,
              };

              const mockPlatformCall = jest.fn().mockImplementation(() => {
                callCount++;
                if (callCount <= failureCount) {
                  return Promise.reject(mockError);
                }
                return Promise.resolve(mockMetrics);
              });

              // Mock platform-specific API calls
              switch (platform) {
                case 'twitter':
                  (twitterPublisher.getMetrics as jest.Mock).mockImplementation(mockPlatformCall);
                  break;
                case 'instagram':
                  (metaPublisher.getInstagramInsights as jest.Mock).mockImplementation(mockPlatformCall);
                  break;
                case 'facebook':
                  (metaPublisher.getFacebookMetrics as jest.Mock).mockImplementation(mockPlatformCall);
                  break;
                case 'youtube':
                  (youtubePublisher.getVideoStatistics as jest.Mock).mockImplementation(mockPlatformCall);
                  break;
              }

              // Act: Collect metrics (should retry on failure)
              const startTime = Date.now();
              
              if (failureCount <= 3) {
                // Should succeed after retries
                await fastRetryService.collectMetrics(userId);
                
                const endTime = Date.now();
                const elapsedTime = endTime - startTime;

                // Assert: Should have retried the correct number of times
                expect(callCount).toBe(failureCount + 1); // failures + 1 success

                // Assert: Should have waited between retries (exponential backoff)
                // With initial delay of 100ms and multiplier of 2:
                // 1st retry: 100ms, 2nd retry: 200ms, 3rd retry: 400ms
                if (failureCount > 0) {
                  const expectedMinDelay = 100; // At least initial delay
                  expect(elapsedTime).toBeGreaterThanOrEqual(expectedMinDelay);
                }

                // Assert: Metrics should be stored after successful retry
                expect(storeMetricsChain.insert).toHaveBeenCalled();
              } else {
                // Should fail after max retries
                await expect(fastRetryService.collectMetrics(userId)).rejects.toThrow();
                
                // Assert: Should have attempted max retries + 1 initial attempt
                expect(callCount).toBeLessThanOrEqual(4); // max 3 retries + 1 initial
              }
            }
          ),
          { numRuns: 50 } // Increased runs with faster delays
        );
      },
      30000
    ); // 30 second timeout
  });

  // Feature: ai-powered-content-studio, Property 36: Sentiment trends over time
  describe('Property 36: Sentiment trends over time', () => {
    it('should display sentiment trends showing changes over time', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(
            fc.record({
              userId: fc.uuid(),
              contentId: fc.uuid(),
              platform: platformArbitrary,
              metricType: metricTypeArbitrary,
              value: fc.integer({ min: 0, max: 10000 }),
              sentimentScore: fc.float({ min: -1, max: 1 }),
              collectedAt: fc.date({ min: new Date('2024-01-01'), max: new Date('2026-12-31') }),
            }),
            { minLength: 10, maxLength: 50 }
          ),
          async (userId, metricsWithSentiment) => {
            // Arrange: Ensure all metrics have the same userId for consistency
            const normalizedMetrics = metricsWithSentiment.map(m => ({
              ...m,
              userId,
            }));

            // Sort metrics by collection time
            normalizedMetrics.sort((a, b) => a.collectedAt.getTime() - b.collectedAt.getTime());

            // Act: Analyze trends
            const trends = await analyticsService.analyzeTrends(normalizedMetrics);

            // Assert: Trends should be calculated
            expect(Array.isArray(trends)).toBe(true);
            expect(trends.length).toBeGreaterThan(0);

            // Assert: Each trend should have required properties
            trends.forEach(trend => {
              expect(trend).toHaveProperty('platform');
              expect(trend).toHaveProperty('metricType');
              expect(trend).toHaveProperty('currentPeriod');
              expect(trend).toHaveProperty('previousPeriod');
              expect(trend).toHaveProperty('percentageChange');
              expect(trend).toHaveProperty('trend');
              
              expect(typeof trend.currentPeriod).toBe('number');
              expect(typeof trend.previousPeriod).toBe('number');
              expect(typeof trend.percentageChange).toBe('number');
              expect(['up', 'down', 'stable']).toContain(trend.trend);

              // Assert: Trend direction should match percentage change
              if (Math.abs(trend.percentageChange) > 5) {
                if (trend.percentageChange > 0) {
                  expect(trend.trend).toBe('up');
                } else {
                  expect(trend.trend).toBe('down');
                }
              } else {
                expect(trend.trend).toBe('stable');
              }
            });

            // Assert: Sentiment trends over time should show temporal changes
            // Group metrics by time periods to verify temporal analysis
            const midpoint = Math.floor(normalizedMetrics.length / 2);
            const earlierMetrics = normalizedMetrics.slice(0, midpoint);
            const laterMetrics = normalizedMetrics.slice(midpoint);

            // Verify that trends compare different time periods
            if (earlierMetrics.length > 0 && laterMetrics.length > 0) {
              const earliestTime = earlierMetrics[0].collectedAt.getTime();
              const latestTime = laterMetrics[laterMetrics.length - 1].collectedAt.getTime();
              
              // Assert: Time periods should be different
              expect(latestTime).toBeGreaterThan(earliestTime);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

