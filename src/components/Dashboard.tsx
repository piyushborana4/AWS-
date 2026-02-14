'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { draftService } from '@/services/draft.service';
import { schedulingService } from '@/services/scheduling.service';
import { analyticsService } from '@/services/analytics.service';
import { Draft, ScheduledContent } from '@/types';
import { SkeletonDashboard } from './SkeletonLoader';

export interface DashboardProps {
  userId: string;
}

interface AnalyticsSummary {
  totalEngagement: number;
  topPlatform: string;
  recentTrend: 'up' | 'down' | 'stable';
  percentageChange: number;
}

export function Dashboard({ userId }: DashboardProps) {
  const router = useRouter();
  const [recentDrafts, setRecentDrafts] = useState<Draft[]>([]);
  const [upcomingScheduled, setUpcomingScheduled] = useState<ScheduledContent[]>([]);
  const [analyticsHighlights, setAnalyticsHighlights] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDashboardData();
  }, [userId]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load recent drafts (last 3)
      const drafts = await draftService.getDrafts(userId);
      setRecentDrafts((drafts || []).slice(0, 3));

      // Load upcoming scheduled content (next 3)
      const now = new Date();
      const oneWeekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const scheduled = await schedulingService.getScheduleByRange(userId, now, oneWeekLater);
      setUpcomingScheduled((scheduled || []).slice(0, 3));

      // Load analytics highlights
      const highlights = await loadAnalyticsHighlights(userId);
      setAnalyticsHighlights(highlights);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
      setError('Failed to load dashboard data. Please try again.');
      // Ensure arrays are set even on error
      setRecentDrafts([]);
      setUpcomingScheduled([]);
    } finally {
      setLoading(false);
    }
  };

  const loadAnalyticsHighlights = async (userId: string): Promise<AnalyticsSummary | null> => {
    try {
      // Get metrics for the last 30 days
      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const metrics = await analyticsService.getMetrics(userId, {
        start: thirtyDaysAgo,
        end: now,
      });

      if (metrics.length === 0) {
        return null;
      }

      // Calculate total engagement
      const totalEngagement = metrics.reduce((sum, metric) => {
        if (['likes', 'comments', 'shares', 'retweets', 'replies'].includes(metric.metricType)) {
          return sum + metric.value;
        }
        return sum;
      }, 0);

      // Find top platform by engagement
      const platformEngagement = new Map<string, number>();
      metrics.forEach((metric) => {
        if (['likes', 'comments', 'shares', 'retweets', 'replies'].includes(metric.metricType)) {
          const current = platformEngagement.get(metric.platform) || 0;
          platformEngagement.set(metric.platform, current + metric.value);
        }
      });

      let topPlatform = 'N/A';
      let maxEngagement = 0;
      platformEngagement.forEach((engagement, platform) => {
        if (engagement > maxEngagement) {
          maxEngagement = engagement;
          topPlatform = platform;
        }
      });

      // Calculate trend (compare last 15 days vs previous 15 days)
      const fifteenDaysAgo = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);
      const recentMetrics = metrics.filter((m) => m.collectedAt >= fifteenDaysAgo);
      const olderMetrics = metrics.filter((m) => m.collectedAt < fifteenDaysAgo);

      const recentEngagement = recentMetrics.reduce((sum, metric) => {
        if (['likes', 'comments', 'shares', 'retweets', 'replies'].includes(metric.metricType)) {
          return sum + metric.value;
        }
        return sum;
      }, 0);

      const olderEngagement = olderMetrics.reduce((sum, metric) => {
        if (['likes', 'comments', 'shares', 'retweets', 'replies'].includes(metric.metricType)) {
          return sum + metric.value;
        }
        return sum;
      }, 0);

      let recentTrend: 'up' | 'down' | 'stable' = 'stable';
      let percentageChange = 0;

      if (olderEngagement > 0) {
        percentageChange = ((recentEngagement - olderEngagement) / olderEngagement) * 100;
        if (Math.abs(percentageChange) > 5) {
          recentTrend = percentageChange > 0 ? 'up' : 'down';
        }
      }

      return {
        totalEngagement,
        topPlatform,
        recentTrend,
        percentageChange,
      };
    } catch (err) {
      console.error('Failed to load analytics highlights:', err);
      return null;
    }
  };

  const navigateToDraft = (draftId: string) => {
    router.push(`/editor/${draftId}`);
  };

  const navigateToScheduled = (scheduleId: string) => {
    router.push(`/schedule?highlight=${scheduleId}`);
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const truncateContent = (content: string, maxLength: number = 50) => {
    if (content.length <= maxLength) {
      return content;
    }
    return content.substring(0, maxLength) + '...';
  };

  if (loading) {
    return <SkeletonDashboard />;
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={loadDashboardData}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Welcome Section */}
      <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">Dashboard</h2>
        <p className="text-sm sm:text-base text-gray-600">
          Welcome back! Here&apos;s an overview of your content studio.
        </p>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Recent Drafts */}
        <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Recent Drafts</h3>
            <Link
              href="/drafts"
              className="text-xs sm:text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              View all →
            </Link>
          </div>

          {(recentDrafts || []).length === 0 ? (
            <div className="text-center py-6 sm:py-8">
              <p className="text-sm sm:text-base text-gray-500 mb-4">No drafts yet</p>
              <Link
                href="/editor/new"
                className="inline-block px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm touch-manipulation"
              >
                Create Draft
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {(recentDrafts || []).map((draft) => (
                <div
                  key={draft.id}
                  onClick={() => navigateToDraft(draft.id)}
                  className="p-3 border border-gray-200 rounded-md cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-colors touch-manipulation"
                >
                  <p className="text-sm text-gray-900 font-medium mb-1 line-clamp-2">
                    {truncateContent(draft.content || 'Empty draft')}
                  </p>
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span>{formatDate(draft.updatedAt)}</span>
                    {draft.metadata?.targetPlatforms?.length > 0 && (
                      <span className="text-blue-600">
                        {draft.metadata?.targetPlatforms?.length || 0} platform
                        {(draft.metadata?.targetPlatforms?.length || 0) > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Scheduled Content */}
        <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Scheduled Content</h3>
            <Link
              href="/schedule"
              className="text-xs sm:text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              View all →
            </Link>
          </div>

          {(upcomingScheduled || []).length === 0 ? (
            <div className="text-center py-6 sm:py-8">
              <p className="text-sm sm:text-base text-gray-500 mb-4">No scheduled content</p>
              <Link
                href="/schedule"
                className="inline-block px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 text-sm touch-manipulation"
              >
                Schedule Content
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {(upcomingScheduled || []).map((item) => (
                <div
                  key={item.id}
                  onClick={() => navigateToScheduled(item.id)}
                  className="p-3 border border-gray-200 rounded-md cursor-pointer hover:border-blue-500 hover:bg-blue-50 transition-colors touch-manipulation"
                >
                  <div className="flex items-start justify-between mb-2">
                    <p className="text-sm text-gray-900 font-medium">
                      {formatDate(item.publishTime)}
                    </p>
                    <span className="text-xs text-blue-600 font-medium">
                      {formatTime(item.publishTime)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 mb-2 line-clamp-2">
                    {truncateContent(item.content, 40)}
                  </p>
                  <div className="flex flex-wrap items-center gap-1">
                    {(item.platforms || []).map((platform) => (
                      <span
                        key={platform}
                        className="text-xs px-2 py-0.5 bg-gray-100 text-gray-700 rounded"
                      >
                        {platform}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Analytics Highlights */}
        <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">Analytics</h3>
            <Link
              href="/analytics"
              className="text-xs sm:text-sm text-blue-600 hover:text-blue-800 font-medium"
            >
              View all →
            </Link>
          </div>

          {!analyticsHighlights ? (
            <div className="text-center py-6 sm:py-8">
              <p className="text-sm sm:text-base text-gray-500 mb-2">No analytics data yet</p>
              <p className="text-xs text-gray-400">
                Publish content to see analytics
              </p>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {/* Total Engagement */}
              <div className="p-3 sm:p-4 bg-blue-50 rounded-md">
                <p className="text-xs text-gray-600 mb-1">Total Engagement</p>
                <p className="text-xl sm:text-2xl font-bold text-gray-900">
                  {analyticsHighlights.totalEngagement.toLocaleString()}
                </p>
                <p className="text-xs text-gray-500 mt-1">Last 30 days</p>
              </div>

              {/* Top Platform */}
              <div className="p-3 sm:p-4 bg-green-50 rounded-md">
                <p className="text-xs text-gray-600 mb-1">Top Platform</p>
                <p className="text-lg sm:text-xl font-bold text-gray-900 capitalize">
                  {analyticsHighlights.topPlatform}
                </p>
              </div>

              {/* Recent Trend */}
              <div className="p-3 sm:p-4 bg-purple-50 rounded-md">
                <p className="text-xs text-gray-600 mb-1">Recent Trend</p>
                <div className="flex items-center gap-2">
                  {analyticsHighlights.recentTrend === 'up' && (
                    <span className="text-green-600 text-xl">↑</span>
                  )}
                  {analyticsHighlights.recentTrend === 'down' && (
                    <span className="text-red-600 text-xl">↓</span>
                  )}
                  {analyticsHighlights.recentTrend === 'stable' && (
                    <span className="text-gray-600 text-xl">→</span>
                  )}
                  <span className="text-lg sm:text-xl font-bold text-gray-900">
                    {Math.abs(analyticsHighlights.percentageChange).toFixed(1)}%
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">vs previous period</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Link
            href="/editor/new"
            className="p-3 sm:p-4 border-2 border-dashed border-gray-300 rounded-lg text-center hover:border-blue-500 hover:bg-blue-50 transition-colors touch-manipulation"
          >
            <div className="text-2xl sm:text-3xl mb-2">✏️</div>
            <p className="text-xs sm:text-sm font-medium text-gray-900">New Draft</p>
          </Link>
          <Link
            href="/schedule"
            className="p-3 sm:p-4 border-2 border-dashed border-gray-300 rounded-lg text-center hover:border-blue-500 hover:bg-blue-50 transition-colors touch-manipulation"
          >
            <div className="text-2xl sm:text-3xl mb-2">📅</div>
            <p className="text-xs sm:text-sm font-medium text-gray-900">Schedule</p>
          </Link>
          <Link
            href="/publish"
            className="p-3 sm:p-4 border-2 border-dashed border-gray-300 rounded-lg text-center hover:border-blue-500 hover:bg-blue-50 transition-colors touch-manipulation"
          >
            <div className="text-2xl sm:text-3xl mb-2">🚀</div>
            <p className="text-xs sm:text-sm font-medium text-gray-900">Publish</p>
          </Link>
          <Link
            href="/analytics"
            className="p-3 sm:p-4 border-2 border-dashed border-gray-300 rounded-lg text-center hover:border-blue-500 hover:bg-blue-50 transition-colors touch-manipulation"
          >
            <div className="text-2xl sm:text-3xl mb-2">📊</div>
            <p className="text-xs sm:text-sm font-medium text-gray-900">Analytics</p>
          </Link>
        </div>
      </div>
    </div>
  );
}
