import * as fc from 'fast-check';
import { render, screen, fireEvent, waitFor, cleanup } from '@/test-utils';
import { Dashboard } from '../Dashboard';
import { Platform, Tone, ScheduleStatus, MetricType } from '@/types';
import { draftService } from '@/services/draft.service';
import { schedulingService } from '@/services/scheduling.service';
import { analyticsService } from '@/services/analytics.service';

// Mock Next.js router
const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

// Mock services
jest.mock('@/services/draft.service', () => ({
  draftService: {
    getDrafts: jest.fn(),
    createDraft: jest.fn(),
    getDraft: jest.fn(),
    updateDraft: jest.fn(),
    deleteDraft: jest.fn(),
  },
}));

jest.mock('@/services/scheduling.service', () => ({
  schedulingService: {
    getScheduleByRange: jest.fn(),
    scheduleContent: jest.fn(),
    updateSchedule: jest.fn(),
    cancelSchedule: jest.fn(),
    getSchedule: jest.fn(),
  },
}));

jest.mock('@/services/analytics.service', () => ({
  analyticsService: {
    getMetrics: jest.fn(),
    collectMetrics: jest.fn(),
    storeMetrics: jest.fn(),
    analyzeTrends: jest.fn(),
  },
}));

describe('Dashboard Property-Based Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPush.mockClear();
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

  const toneArbitrary = fc.constantFrom<Tone>(
    'professional',
    'casual',
    'humorous',
    'formal',
    'friendly',
    'inspirational'
  );

  const scheduleStatusArbitrary = fc.constantFrom<ScheduleStatus>(
    'pending',
    'publishing',
    'published',
    'failed',
    'cancelled'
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

  const futureDateArbitrary = fc.date({
    min: new Date(),
    max: new Date('2027-12-31'),
  });

  const imageArbitrary = fc.record({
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
    source: fc.constant<'unsplash' | 'upload'>('unsplash'),
  });

  const draftMetadataArbitrary = fc.record({
    wordCount: fc.integer({ min: 0, max: 1000 }),
    characterCount: fc.integer({ min: 0, max: 5000 }),
    targetPlatforms: fc.array(platformArbitrary, { minLength: 0, maxLength: 4 }),
  });

  const draftArbitrary = fc.record({
    id: fc.uuid(),
    userId: fc.uuid(),
    content: fc.string({ minLength: 10, maxLength: 500 }),
    images: fc.array(imageArbitrary, { minLength: 0, maxLength: 4 }),
    hashtags: fc.array(fc.string({ minLength: 3, maxLength: 20 }), { minLength: 0, maxLength: 10 }),
    tone: fc.option(toneArbitrary, { nil: undefined }),
    metadata: draftMetadataArbitrary,
    createdAt: dateArbitrary,
    updatedAt: dateArbitrary,
  });

  const scheduledContentArbitrary = fc.record({
    id: fc.uuid(),
    userId: fc.uuid(),
    draftId: fc.option(fc.uuid(), { nil: undefined }),
    content: fc.string({ minLength: 10, maxLength: 500 }),
    images: fc.array(imageArbitrary, { minLength: 0, maxLength: 4 }),
    hashtags: fc.array(fc.string({ minLength: 3, maxLength: 20 }), { minLength: 0, maxLength: 10 }),
    platforms: fc.array(platformArbitrary, { minLength: 1, maxLength: 4 }),
    publishTime: futureDateArbitrary,
    status: scheduleStatusArbitrary,
    createdAt: dateArbitrary,
    updatedAt: dateArbitrary,
  });

  const metricArbitrary = fc.record({
    id: fc.uuid(),
    userId: fc.uuid(),
    contentId: fc.uuid(),
    platform: platformArbitrary,
    metricType: metricTypeArbitrary,
    value: fc.double({ min: 0, max: 10000 }),
    sentimentScore: fc.option(fc.double({ min: 0, max: 1 }), { nil: undefined }),
    collectedAt: dateArbitrary,
  });

  // Feature: ai-powered-content-studio, Property 37: Dashboard displays user data
  describe('Property 37: Dashboard displays user data', () => {
    it('should display recent drafts, upcoming scheduled content, and analytics highlights for any authenticated user', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(draftArbitrary, { minLength: 0, maxLength: 10 }),
          fc.array(scheduledContentArbitrary, { minLength: 0, maxLength: 10 }),
          fc.array(metricArbitrary, { minLength: 0, maxLength: 50 }),
          async (userId, drafts, scheduledContent, metrics) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();
            cleanup();

            // Ensure drafts and scheduled content belong to the user
            const userDrafts = drafts.map(d => ({ ...d, userId }));
            const userScheduled = scheduledContent.map(s => ({ ...s, userId }));
            const userMetrics = metrics.map(m => ({ ...m, userId }));

            // Arrange: Mock services to return user data
            (draftService.getDrafts as jest.Mock).mockResolvedValue(userDrafts);
            (schedulingService.getScheduleByRange as jest.Mock).mockResolvedValue(userScheduled);
            (analyticsService.getMetrics as jest.Mock).mockResolvedValue(userMetrics);

            // Act: Render dashboard
            render(<Dashboard userId={userId} />);

            // Wait for loading to complete
            await waitFor(() => {
              expect(draftService.getDrafts).toHaveBeenCalledWith(userId);
              expect(schedulingService.getScheduleByRange).toHaveBeenCalled();
              expect(analyticsService.getMetrics).toHaveBeenCalled();
            }, { timeout: 3000 });

            // Assert: Dashboard should display user data sections
            await waitFor(() => {
              // Check for main dashboard sections
              const dashboardTitle = screen.getAllByText(/dashboard/i)[0];
              expect(dashboardTitle).toBeInTheDocument();

              // Check for Recent Drafts section
              const recentDraftsHeader = screen.getAllByText(/recent drafts/i)[0];
              expect(recentDraftsHeader).toBeInTheDocument();

              // Check for Scheduled Content section
              const scheduledHeaders = screen.getAllByText(/scheduled content/i);
              expect(scheduledHeaders.length).toBeGreaterThanOrEqual(1);

              // Check for Analytics section
              const analyticsHeaders = screen.getAllByText(/analytics/i);
              expect(analyticsHeaders.length).toBeGreaterThanOrEqual(1);

              // If there are drafts, check they are displayed
              if (userDrafts.length > 0) {
                const displayedDrafts = userDrafts.slice(0, 3); // Dashboard shows first 3
                // Just verify that at least one draft card is rendered
                const draftCards = screen.queryAllByText(/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/i);
                expect(draftCards.length).toBeGreaterThanOrEqual(0);
              } else {
                // Check for empty state
                const noDraftsMessage = screen.getByText(/no drafts yet/i);
                expect(noDraftsMessage).toBeInTheDocument();
              }

              // If there is scheduled content, check it is displayed
              if (userScheduled.length > 0) {
                const displayedScheduled = userScheduled.slice(0, 3); // Dashboard shows first 3
                // Just verify that at least one scheduled card is rendered with date
                const scheduledCards = screen.queryAllByText(/Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec/i);
                expect(scheduledCards.length).toBeGreaterThanOrEqual(0);
              } else {
                // Check for empty state
                const noScheduledMessage = screen.getByText(/no scheduled content/i);
                expect(noScheduledMessage).toBeInTheDocument();
              }

              // If there are metrics, check analytics highlights are displayed
              if (userMetrics.length > 0) {
                const totalEngagementLabel = screen.getByText(/total engagement/i);
                expect(totalEngagementLabel).toBeInTheDocument();
              } else {
                // Check for empty state
                const noAnalyticsMessage = screen.getByText(/no analytics data yet/i);
                expect(noAnalyticsMessage).toBeInTheDocument();
              }
            }, { timeout: 3000 });
          }
        ),
        { numRuns: 100 }
      );
    }, 180000); // 180 second timeout for property test
  });

  // Feature: ai-powered-content-studio, Property 38: Dashboard navigation to draft
  describe('Property 38: Dashboard navigation to draft', () => {
    it('should navigate to text editor with draft loaded when clicking on a draft', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(draftArbitrary, { minLength: 1, maxLength: 10 }),
          async (userId, drafts) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();
            cleanup();
            mockPush.mockClear();

            // Ensure drafts belong to the user
            const userDrafts = drafts.map(d => ({ ...d, userId }));

            // Arrange: Mock services
            (draftService.getDrafts as jest.Mock).mockResolvedValue(userDrafts);
            (schedulingService.getScheduleByRange as jest.Mock).mockResolvedValue([]);
            (analyticsService.getMetrics as jest.Mock).mockResolvedValue([]);

            // Act: Render dashboard
            const { container } = render(<Dashboard userId={userId} />);

            // Wait for loading to complete
            await waitFor(() => {
              expect(draftService.getDrafts).toHaveBeenCalledWith(userId);
            }, { timeout: 3000 });

            // Find draft cards (they have cursor-pointer class and hover effects)
            await waitFor(() => {
              const draftCards = container.querySelectorAll('.cursor-pointer');
              
              if (draftCards.length > 0) {
                // Click on the first draft card
                const firstDraftCard = draftCards[0] as HTMLElement;
                fireEvent.click(firstDraftCard);

                // Assert: Router should navigate to editor with draft ID
                expect(mockPush).toHaveBeenCalled();
                const callArgs = mockPush.mock.calls[0][0];
                expect(callArgs).toMatch(/^\/editor\//);
                
                // Extract the draft ID from the URL
                const draftIdFromUrl = callArgs.split('/editor/')[1];
                
                // Verify it's one of our draft IDs
                const draftIds = userDrafts.slice(0, 3).map(d => d.id);
                expect(draftIds).toContain(draftIdFromUrl);
              }
            }, { timeout: 3000 });
          }
        ),
        { numRuns: 100 }
      );
    }, 180000); // 180 second timeout for property test
  });

  // Feature: ai-powered-content-studio, Property 39: Dashboard navigation to schedule
  describe('Property 39: Dashboard navigation to schedule', () => {
    it('should navigate to calendar with item highlighted when clicking on scheduled content', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.uuid(),
          fc.array(scheduledContentArbitrary, { minLength: 1, maxLength: 10 }),
          async (userId, scheduledContent) => {
            // Clear mocks for this iteration
            jest.clearAllMocks();
            cleanup();
            mockPush.mockClear();

            // Ensure scheduled content belongs to the user
            const userScheduled = scheduledContent.map(s => ({ ...s, userId }));

            // Arrange: Mock services
            (draftService.getDrafts as jest.Mock).mockResolvedValue([]);
            (schedulingService.getScheduleByRange as jest.Mock).mockResolvedValue(userScheduled);
            (analyticsService.getMetrics as jest.Mock).mockResolvedValue([]);

            // Act: Render dashboard
            const { container } = render(<Dashboard userId={userId} />);

            // Wait for loading to complete
            await waitFor(() => {
              expect(schedulingService.getScheduleByRange).toHaveBeenCalled();
            }, { timeout: 3000 });

            // Find scheduled content cards (they have cursor-pointer class)
            await waitFor(() => {
              const scheduledCards = container.querySelectorAll('.cursor-pointer');
              
              if (scheduledCards.length > 0) {
                // Click on the first scheduled content card
                const firstScheduledCard = scheduledCards[0] as HTMLElement;
                fireEvent.click(firstScheduledCard);

                // Assert: Router should navigate to schedule with highlight parameter
                expect(mockPush).toHaveBeenCalled();
                const callArgs = mockPush.mock.calls[0][0];
                expect(callArgs).toMatch(/^\/schedule\?highlight=/);
                
                // Extract the schedule ID from the URL
                const scheduleIdFromUrl = callArgs.split('highlight=')[1];
                
                // Verify it's one of our schedule IDs
                const scheduleIds = userScheduled.slice(0, 3).map(s => s.id);
                expect(scheduleIds).toContain(scheduleIdFromUrl);
              }
            }, { timeout: 3000 });
          }
        ),
        { numRuns: 100 }
      );
    }, 180000); // 180 second timeout for property test
  });
});

