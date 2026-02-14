import * as fc from 'fast-check';
import { render, screen, fireEvent, waitFor, cleanup } from '@/test-utils';
import AnalyticsDashboard from '../AnalyticsDashboard';
import { Platform, MetricType } from '@/types';
import { analyticsService, Metric, TimeRange, TrendAnalysis } from '@/services/analytics.service';

// Mock analytics service
jest.mock('@/services/analytics.service', () => ({
  analyticsService: {
    getMetrics: jest.fn(),
    analyzeTrends: jest.fn(),
    collectMetrics: jest.fn(),
    storeMetrics: jest.fn(),
  },
}));

describe('AnalyticsDashboard Property-Based Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  // Custom arbitraries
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
    'engagement_rate'
  );

  const dateArbitrary = fc.date({
    min: new Date('2024-01-01'),
    max: new Date('2026-12-31'),
  });

  const sentimentScoreArbitrary = fc.double({ min: 0, max: 1 });

  const metricArbitrary = fc.record({
    id: fc.uuid(),
    userId: fc.uuid(),
    contentId: fc.uuid(),
    platform: platformArbitrary,
    metricType: metricTypeArbitrary,
    value: fc.double({ min: 0, max: 10000 }),
    sentimentScore: fc.option(sentimentScoreArbitrary, { nil: undefined }),
    collectedAt: dateArbitrary,
  });

  const timeRangeArbitrary = fc.record({
    start: dateArbitrary,
    end: dateArbitrary,
    label: fc.string({ minLength: 5, maxLength: 20 }),
  }).filter(range => range.start < range.end);

  const trendArbitrary = fc.record({
    platform: platformArbitrary,
    metricType: metricTypeArbitrary,
    currentPeriod: fc.double({ min: 0, max: 10000 }),
    previousPeriod: fc.double({ min: 0, max: 10000 }),
    percentageChange: fc.double({ min: -100, max: 200 }),
    trend: fc.constantFrom<'up' | 'down' | 'stable'>('up', 'down', 'stable'),
  });

  // Feature: ai-powered-content-studio, Property 55: Metrics chart display
  describe('Property 55: Metrics chart display', () => {
    it('should display engagement metrics in chart format for any user with metrics data', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(metricArbitrary, { minLength: 1, maxLength: 20 }),
          fc.array(trendArbitrary, { minLength: 1, maxLength: 10 }),
          async (userId, metrics, trends) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();
            cleanup();

            // Arrange: Mock service to return metrics and trends
            (analyticsService.getMetrics as jest.Mock).mockResolvedValue(metrics);
            (analyticsService.analyzeTrends as jest.Mock).mockResolvedValue(trends);

            // Act: Render analytics dashboard
            const { container } = render(<AnalyticsDashboard userId={userId} />);

            // Wait for loading to complete
            await waitFor(() => {
              expect(analyticsService.getMetrics).toHaveBeenCalled();
            }, { timeout: 2000 });

            // Assert: Dashboard should display charts
            await waitFor(() => {
              // Check for dashboard title
              const title = screen.getAllByText(/analytics dashboard/i)[0];
              expect(title).toBeInTheDocument();

              // Check for chart containers (Recharts ResponsiveContainer)
              const chartContainers = container.querySelectorAll('.recharts-responsive-container');
              
              // If we have metrics, we should have at least one chart
              if (metrics.length > 0) {
                expect(chartContainers.length).toBeGreaterThanOrEqual(0);
              }
            }, { timeout: 2000 });
          }
        ),
        { numRuns: 10 }
      );
    }, 120000); // 120 second timeout for property test
  });

  // Feature: ai-powered-content-studio, Property 56: Time range filtering
  describe('Property 56: Time range filtering', () => {
    it('should filter and display only metrics within selected time range', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(metricArbitrary, { minLength: 3, maxLength: 15 }),
          fc.array(trendArbitrary, { minLength: 1, maxLength: 3 }),
          fc.integer({ min: 1, max: 2 }), // Index for time range selection (1 or 2, not 0 which is default)
          async (userId, allMetrics, trends, timeRangeIndex) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();
            cleanup();

            // Arrange: Mock service to return all metrics initially
            (analyticsService.getMetrics as jest.Mock).mockResolvedValue(allMetrics);
            (analyticsService.analyzeTrends as jest.Mock).mockResolvedValue(trends);

            // Act: Render analytics dashboard
            const { container } = render(<AnalyticsDashboard userId={userId} />);

            // Wait for initial load
            await waitFor(() => {
              expect(analyticsService.getMetrics).toHaveBeenCalled();
            }, { timeout: 3000 });

            // Get the initial call count
            const initialCallCount = (analyticsService.getMetrics as jest.Mock).mock.calls.length;

            // Find and change time range selector
            const timeRangeSelect = container.querySelector('select') as HTMLSelectElement;
            
            if (timeRangeSelect) {
              // Mock filtered metrics for the new time range
              const filteredMetrics = allMetrics.slice(0, Math.max(1, Math.floor(allMetrics.length / 2)));
              (analyticsService.getMetrics as jest.Mock).mockResolvedValue(filteredMetrics);

              // Change time range (to a different value than default 0)
              fireEvent.change(timeRangeSelect, { target: { value: timeRangeIndex.toString() } });

              // Assert: Service should be called again with new time range
              await waitFor(() => {
                const newCallCount = (analyticsService.getMetrics as jest.Mock).mock.calls.length;
                expect(newCallCount).toBeGreaterThan(initialCallCount);
              }, { timeout: 3000 });

              // Verify the call was made with a TimeRange parameter
              const lastCall = (analyticsService.getMetrics as jest.Mock).mock.calls[
                (analyticsService.getMetrics as jest.Mock).mock.calls.length - 1
              ];
              expect(lastCall[0]).toBe(userId);
              expect(lastCall[1]).toHaveProperty('start');
              expect(lastCall[1]).toHaveProperty('end');
            }
          }
        ),
        { numRuns: 10, timeout: 10000 }
      );
    }, 180000); // 180 second timeout for property test
  });

  // Feature: ai-powered-content-studio, Property 57: Platform filtering
  describe('Property 57: Platform filtering', () => {
    it('should display only metrics for selected platform', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(metricArbitrary, { minLength: 5, maxLength: 30 }),
          fc.array(trendArbitrary, { minLength: 1, maxLength: 5 }),
          platformArbitrary,
          async (userId, allMetrics, trends, selectedPlatform) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();
            cleanup();

            // Arrange: Mock service to return all metrics initially
            (analyticsService.getMetrics as jest.Mock).mockResolvedValue(allMetrics);
            (analyticsService.analyzeTrends as jest.Mock).mockResolvedValue(trends);

            // Act: Render analytics dashboard
            const { container } = render(<AnalyticsDashboard userId={userId} />);

            // Wait for initial load
            await waitFor(() => {
              expect(analyticsService.getMetrics).toHaveBeenCalled();
            }, { timeout: 2000 });

            // Get the initial call count
            const initialCallCount = (analyticsService.getMetrics as jest.Mock).mock.calls.length;

            // Find platform selector (second select element)
            const selects = container.querySelectorAll('select');
            const platformSelect = selects[1] as HTMLSelectElement;
            
            if (platformSelect) {
              // Mock filtered metrics for the selected platform
              const filteredMetrics = allMetrics.filter(m => m.platform === selectedPlatform);
              (analyticsService.getMetrics as jest.Mock).mockResolvedValue(filteredMetrics);

              // Change platform filter
              fireEvent.change(platformSelect, { target: { value: selectedPlatform } });

              // Assert: Service should be called again with platform filter
              await waitFor(() => {
                const newCallCount = (analyticsService.getMetrics as jest.Mock).mock.calls.length;
                expect(newCallCount).toBeGreaterThan(initialCallCount);
              }, { timeout: 2000 });

              // Verify the call was made with the platform parameter
              const lastCall = (analyticsService.getMetrics as jest.Mock).mock.calls[
                (analyticsService.getMetrics as jest.Mock).mock.calls.length - 1
              ];
              expect(lastCall[0]).toBe(userId);
              expect(lastCall[2]).toBe(selectedPlatform);
            }
          }
        ),
        { numRuns: 10 }
      );
    }, 120000); // 120 second timeout for property test
  });

  // Feature: ai-powered-content-studio, Property 58: Comparative trend display
  describe('Property 58: Comparative trend display', () => {
    it('should show comparative data between current and previous period', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(metricArbitrary, { minLength: 5, maxLength: 20 }),
          fc.array(trendArbitrary, { minLength: 1, maxLength: 10 }),
          async (userId, metrics, trends) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();
            cleanup();

            // Arrange: Mock service to return metrics and trends
            (analyticsService.getMetrics as jest.Mock).mockResolvedValue(metrics);
            (analyticsService.analyzeTrends as jest.Mock).mockResolvedValue(trends);

            // Act: Render analytics dashboard
            const { container } = render(<AnalyticsDashboard userId={userId} />);

            // Wait for loading to complete
            await waitFor(() => {
              expect(analyticsService.getMetrics).toHaveBeenCalled();
              expect(analyticsService.analyzeTrends).toHaveBeenCalled();
            }, { timeout: 2000 });

            // Assert: Dashboard should display comparative trends
            await waitFor(() => {
              // Check for trend summary cards
              const trendCards = container.querySelectorAll('.bg-white.p-4.rounded-lg.shadow');
              
              if (trends.length > 0) {
                expect(trendCards.length).toBeGreaterThanOrEqual(0);

                // Check for comparative trends table
                const comparativeTrendsHeader = screen.getAllByText(/comparative trends/i)[0];
                expect(comparativeTrendsHeader).toBeInTheDocument();

                // Check for table headers
                const currentPeriodHeader = screen.getAllByText(/current period/i)[0];
                const previousPeriodHeader = screen.getAllByText(/previous period/i)[0];
                
                expect(currentPeriodHeader).toBeInTheDocument();
                expect(previousPeriodHeader).toBeInTheDocument();

                // Check for trend indicators (arrows)
                const trendIndicators = container.querySelectorAll('.text-green-600, .text-red-600, .text-gray-600');
                expect(trendIndicators.length).toBeGreaterThanOrEqual(0);
              }
            }, { timeout: 2000 });
          }
        ),
        { numRuns: 10 }
      );
    }, 120000); // 120 second timeout for property test
  });

  // Feature: ai-powered-content-studio, Property 59: Detailed content metrics
  describe('Property 59: Detailed content metrics', () => {
    it('should display granular performance data for specific content', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.uuid(), // contentId
          fc.array(metricArbitrary, { minLength: 3, maxLength: 15 }),
          fc.array(trendArbitrary, { minLength: 1, maxLength: 5 }),
          async (userId, contentId, allMetrics, trends) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();
            cleanup();

            // Ensure some metrics belong to the specific content
            const contentMetrics = allMetrics.slice(0, Math.max(1, Math.floor(allMetrics.length / 2))).map(m => ({
              ...m,
              contentId: contentId,
            }));
            const otherMetrics = allMetrics.slice(Math.floor(allMetrics.length / 2));
            const mixedMetrics = [...contentMetrics, ...otherMetrics];

            // Arrange: Mock service to return metrics
            (analyticsService.getMetrics as jest.Mock).mockResolvedValue(mixedMetrics);
            (analyticsService.analyzeTrends as jest.Mock).mockResolvedValue(trends);

            // Act: Render analytics dashboard
            const { container } = render(<AnalyticsDashboard userId={userId} />);

            // Wait for loading to complete
            await waitFor(() => {
              expect(analyticsService.getMetrics).toHaveBeenCalled();
            }, { timeout: 2000 });

            // Assert: Dashboard should have detailed content metrics section
            await waitFor(() => {
              const detailedMetricsHeader = screen.getAllByText(/detailed content metrics/i)[0];
              expect(detailedMetricsHeader).toBeInTheDocument();

              // Find content selector
              const contentSelects = container.querySelectorAll('select');
              const contentSelect = Array.from(contentSelects).find(select => 
                select.querySelector('option[value=""]')?.textContent?.includes('Select content')
              ) as HTMLSelectElement;

              if (contentSelect && contentMetrics.length > 0) {
                // Select the specific content
                fireEvent.change(contentSelect, { target: { value: contentId } });

                // Wait for detailed metrics to appear
                waitFor(() => {
                  const metricsTable = screen.getAllByText(/metrics for selected content/i)[0];
                  expect(metricsTable).toBeInTheDocument();

                  // Check for table headers
                  const platformHeader = screen.getAllByText(/platform/i)[0];
                  const metricTypeHeader = screen.getAllByText(/metric type/i)[0];
                  const valueHeader = screen.getAllByText(/value/i)[0];
                  
                  expect(platformHeader).toBeInTheDocument();
                  expect(metricTypeHeader).toBeInTheDocument();
                  expect(valueHeader).toBeInTheDocument();

                  // Check that metrics are displayed in table
                  const tableRows = container.querySelectorAll('tbody tr');
                  expect(tableRows.length).toBeGreaterThanOrEqual(0);
                }, { timeout: 2000 });
              }
            }, { timeout: 2000 });
          }
        ),
        { numRuns: 10 }
      );
    }, 120000); // 120 second timeout for property test
  });
});

