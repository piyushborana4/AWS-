'use client';

import React, { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { analyticsService, Metric, Platform, MetricType, TrendAnalysis } from '@/services/analytics.service';
import { getNLPService } from '@/services/nlp.service';
import { SentimentResult } from '@/types';

interface AnalyticsDashboardProps {
  userId: string;
}

interface TimeRange {
  start: Date;
  end: Date;
  label: string;
}

interface SentimentTrend {
  date: string;
  positive: number;
  negative: number;
  neutral: number;
}

interface ChartData {
  name: string;
  [key: string]: string | number;
}

const TIME_RANGES: TimeRange[] = [
  {
    start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    end: new Date(),
    label: 'Last 7 Days',
  },
  {
    start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    end: new Date(),
    label: 'Last 30 Days',
  },
  {
    start: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
    end: new Date(),
    label: 'Last 90 Days',
  },
];

const PLATFORMS: Platform[] = ['twitter', 'instagram', 'facebook', 'youtube'];

const PLATFORM_COLORS: Record<Platform, string> = {
  twitter: '#1DA1F2',
  instagram: '#E4405F',
  facebook: '#4267B2',
  youtube: '#FF0000',
};

const SENTIMENT_COLORS = {
  positive: '#10B981',
  negative: '#EF4444',
  neutral: '#6B7280',
};

export default function AnalyticsDashboard({ userId }: AnalyticsDashboardProps) {
  const [metrics, setMetrics] = useState<Metric[]>([]);
  const [selectedTimeRange, setSelectedTimeRange] = useState<TimeRange>(TIME_RANGES[0]);
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | null>(null);
  const [trends, setTrends] = useState<TrendAnalysis[]>([]);
  const [sentimentTrends, setSentimentTrends] = useState<SentimentTrend[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedContent, setSelectedContent] = useState<string | null>(null);

  useEffect(() => {
    loadMetrics();
  }, [userId, selectedTimeRange, selectedPlatform]);

  const loadMetrics = async () => {
    try {
      setLoading(true);
      setError(null);

      const fetchedMetrics = await analyticsService.getMetrics(
        userId,
        selectedTimeRange,
        selectedPlatform || undefined
      );

      setMetrics(fetchedMetrics);

      // Analyze trends
      const trendAnalysis = await analyticsService.analyzeTrends(fetchedMetrics);
      setTrends(trendAnalysis);

      // Calculate sentiment trends
      const sentimentData = calculateSentimentTrends(fetchedMetrics);
      setSentimentTrends(sentimentData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load metrics');
    } finally {
      setLoading(false);
    }
  };

  const calculateSentimentTrends = (metrics: Metric[]): SentimentTrend[] => {
    // Group metrics by date
    const dateGroups = new Map<string, Metric[]>();

    metrics.forEach((metric) => {
      if (metric.sentimentScore !== undefined) {
        const dateKey = metric.collectedAt.toISOString().split('T')[0];
        if (!dateGroups.has(dateKey)) {
          dateGroups.set(dateKey, []);
        }
        dateGroups.get(dateKey)!.push(metric);
      }
    });

    // Calculate sentiment distribution for each date
    const trends: SentimentTrend[] = [];

    dateGroups.forEach((dayMetrics, date) => {
      let positive = 0;
      let negative = 0;
      let neutral = 0;

      dayMetrics.forEach((metric) => {
        const score = metric.sentimentScore!;
        if (score > 0.6) {
          positive++;
        } else if (score < 0.4) {
          negative++;
        } else {
          neutral++;
        }
      });

      const total = positive + negative + neutral;
      trends.push({
        date,
        positive: total > 0 ? (positive / total) * 100 : 0,
        negative: total > 0 ? (negative / total) * 100 : 0,
        neutral: total > 0 ? (neutral / total) * 100 : 0,
      });
    });

    return trends.sort((a, b) => a.date.localeCompare(b.date));
  };

  const getEngagementChartData = (): ChartData[] => {
    // Group metrics by date and platform
    const dateGroups = new Map<string, Map<Platform, number>>();

    metrics.forEach((metric) => {
      if (metric.metricType === 'engagement_rate') {
        const dateKey = metric.collectedAt.toISOString().split('T')[0];
        if (!dateGroups.has(dateKey)) {
          dateGroups.set(dateKey, new Map());
        }
        const platformMap = dateGroups.get(dateKey)!;
        const currentValue = platformMap.get(metric.platform) || 0;
        platformMap.set(metric.platform, currentValue + metric.value);
      }
    });

    // Convert to chart data format
    const chartData: ChartData[] = [];

    dateGroups.forEach((platformMap, date) => {
      const dataPoint: ChartData = { name: date };
      platformMap.forEach((value, platform) => {
        dataPoint[platform] = value;
      });
      chartData.push(dataPoint);
    });

    return chartData.sort((a, b) => a.name.localeCompare(b.name));
  };

  const getMetricTypeChartData = (metricType: MetricType): ChartData[] => {
    // Group metrics by date and platform
    const dateGroups = new Map<string, Map<Platform, number>>();

    metrics.forEach((metric) => {
      if (metric.metricType === metricType) {
        const dateKey = metric.collectedAt.toISOString().split('T')[0];
        if (!dateGroups.has(dateKey)) {
          dateGroups.set(dateKey, new Map());
        }
        const platformMap = dateGroups.get(dateKey)!;
        const currentValue = platformMap.get(metric.platform) || 0;
        platformMap.set(metric.platform, currentValue + metric.value);
      }
    });

    // Convert to chart data format
    const chartData: ChartData[] = [];

    dateGroups.forEach((platformMap, date) => {
      const dataPoint: ChartData = { name: date };
      platformMap.forEach((value, platform) => {
        dataPoint[platform] = value;
      });
      chartData.push(dataPoint);
    });

    return chartData.sort((a, b) => a.name.localeCompare(b.name));
  };

  const getPlatformDistributionData = () => {
    const platformCounts = new Map<Platform, number>();

    metrics.forEach((metric) => {
      const count = platformCounts.get(metric.platform) || 0;
      platformCounts.set(metric.platform, count + 1);
    });

    return Array.from(platformCounts.entries()).map(([platform, count]) => ({
      name: platform,
      value: count,
    }));
  };

  const getContentMetrics = (contentId: string): Metric[] => {
    return metrics.filter((m) => m.contentId === contentId);
  };

  const getUniqueContentIds = (): string[] => {
    const contentIds = new Set<string>();
    metrics.forEach((m) => contentIds.add(m.contentId));
    return Array.from(contentIds);
  };

  const formatTrendPercentage = (value: number): string => {
    const sign = value >= 0 ? '+' : '';
    return `${sign}${value.toFixed(1)}%`;
  };

  const getTrendIcon = (trend: 'up' | 'down' | 'stable'): string => {
    switch (trend) {
      case 'up':
        return '↑';
      case 'down':
        return '↓';
      case 'stable':
        return '→';
    }
  };

  const getTrendColor = (trend: 'up' | 'down' | 'stable'): string => {
    switch (trend) {
      case 'up':
        return 'text-green-600';
      case 'down':
        return 'text-red-600';
      case 'stable':
        return 'text-gray-600';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">Loading analytics...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-red-600">Error: {error}</div>
      </div>
    );
  }

  const engagementData = getEngagementChartData();
  const likesData = getMetricTypeChartData('likes');
  const commentsData = getMetricTypeChartData('comments');
  const platformDistribution = getPlatformDistributionData();
  const contentIds = getUniqueContentIds();

  return (
    <div className="container mx-auto p-6 space-y-6">
      <h1 className="text-3xl font-bold mb-6">Analytics Dashboard</h1>

      {/* Filters */}
      <div className="bg-white p-4 rounded-lg shadow space-y-4">
        <div className="flex flex-wrap gap-4">
          {/* Time Range Filter */}
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium mb-2">Time Range</label>
            <select
              value={TIME_RANGES.indexOf(selectedTimeRange)}
              onChange={(e) => setSelectedTimeRange(TIME_RANGES[parseInt(e.target.value)])}
              className="w-full p-2 border rounded"
            >
              {TIME_RANGES.map((range, index) => (
                <option key={index} value={index}>
                  {range.label}
                </option>
              ))}
            </select>
          </div>

          {/* Platform Filter */}
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium mb-2">Platform</label>
            <select
              value={selectedPlatform || 'all'}
              onChange={(e) =>
                setSelectedPlatform(e.target.value === 'all' ? null : (e.target.value as Platform))
              }
              className="w-full p-2 border rounded"
            >
              <option value="all">All Platforms</option>
              {PLATFORMS.map((platform) => (
                <option key={platform} value={platform}>
                  {platform.charAt(0).toUpperCase() + platform.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Trend Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {trends.slice(0, 4).map((trend, index) => (
          <div key={index} className="bg-white p-4 rounded-lg shadow">
            <div className="text-sm text-gray-600 mb-1">
              {trend.platform} - {trend.metricType}
            </div>
            <div className="text-2xl font-bold mb-2">{trend.currentPeriod.toFixed(0)}</div>
            <div className={`text-sm ${getTrendColor(trend.trend)}`}>
              {getTrendIcon(trend.trend)} {formatTrendPercentage(trend.percentageChange)}
            </div>
          </div>
        ))}
      </div>

      {/* Engagement Rate Chart */}
      {engagementData.length > 0 && (
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Engagement Rate Over Time</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={engagementData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Legend />
              {PLATFORMS.map((platform) => (
                <Line
                  key={platform}
                  type="monotone"
                  dataKey={platform}
                  stroke={PLATFORM_COLORS[platform]}
                  strokeWidth={2}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Likes and Comments Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {likesData.length > 0 && (
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Likes</h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={likesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                {PLATFORMS.map((platform) => (
                  <Bar key={platform} dataKey={platform} fill={PLATFORM_COLORS[platform]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {commentsData.length > 0 && (
          <div className="bg-white p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4">Comments</h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={commentsData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                {PLATFORMS.map((platform) => (
                  <Bar key={platform} dataKey={platform} fill={PLATFORM_COLORS[platform]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Platform Distribution */}
      {platformDistribution.length > 0 && (
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Platform Distribution</h2>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={platformDistribution}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={(entry) => entry.name}
                outerRadius={100}
                fill="#8884d8"
                dataKey="value"
              >
                {platformDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={PLATFORM_COLORS[entry.name as Platform]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Sentiment Trends */}
      {sentimentTrends.length > 0 && (
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Sentiment Trends</h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={sentimentTrends}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="positive"
                stroke={SENTIMENT_COLORS.positive}
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="negative"
                stroke={SENTIMENT_COLORS.negative}
                strokeWidth={2}
              />
              <Line
                type="monotone"
                dataKey="neutral"
                stroke={SENTIMENT_COLORS.neutral}
                strokeWidth={2}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Detailed Content Metrics */}
      {contentIds.length > 0 && (
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Detailed Content Metrics</h2>
          <div className="space-y-2">
            <label className="block text-sm font-medium">Select Content</label>
            <select
              value={selectedContent || ''}
              onChange={(e) => setSelectedContent(e.target.value || null)}
              className="w-full p-2 border rounded"
            >
              <option value="">Select content to view details</option>
              {contentIds.map((contentId) => (
                <option key={contentId} value={contentId}>
                  Content {contentId.substring(0, 8)}...
                </option>
              ))}
            </select>
          </div>

          {selectedContent && (
            <div className="mt-4">
              <h3 className="text-lg font-medium mb-3">Metrics for Selected Content</h3>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Platform
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Metric Type
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Value
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                        Collected At
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {getContentMetrics(selectedContent).map((metric, index) => (
                      <tr key={index}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {metric.platform}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {metric.metricType}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          {metric.value.toFixed(2)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {metric.collectedAt.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Comparative Trends Table */}
      {trends.length > 0 && (
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">Comparative Trends</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Platform
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Metric
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Current Period
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Previous Period
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Change
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {trends.map((trend, index) => (
                  <tr key={index}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">{trend.platform}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">{trend.metricType}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      {trend.currentPeriod.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      {trend.previousPeriod.toFixed(2)}
                    </td>
                    <td className={`px-6 py-4 whitespace-nowrap text-sm ${getTrendColor(trend.trend)}`}>
                      {getTrendIcon(trend.trend)} {formatTrendPercentage(trend.percentageChange)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {metrics.length === 0 && (
        <div className="bg-white p-6 rounded-lg shadow text-center">
          <p className="text-gray-600">No analytics data available for the selected time range.</p>
          <p className="text-sm text-gray-500 mt-2">
            Publish content and wait for metrics to be collected.
          </p>
        </div>
      )}
    </div>
  );
}
