import { analyticsService, Platform, Metric } from './analytics.service';

/**
 * Posting Optimization Service
 * Analyzes historical engagement data to recommend optimal posting times
 */

export interface TimeSlot {
  dayOfWeek: number; // 0-6 (Sunday-Saturday)
  hour: number; // 0-23
  engagementScore: number;
}

export interface PostingRecommendation {
  platform: Platform;
  optimalTimes: TimeSlot[];
  confidence: 'high' | 'medium' | 'low';
  dataPoints: number;
}

export interface SchedulingSuggestion {
  recommendedTime: Date;
  reason: string;
  platform: Platform;
  expectedEngagement: number;
}

export class PostingOptimizationService {
  private readonly MIN_DATA_POINTS = 10; // Minimum data points for reliable analysis
  private readonly HIGH_CONFIDENCE_THRESHOLD = 50;
  private readonly MEDIUM_CONFIDENCE_THRESHOLD = 20;

  // Industry-standard best practices for posting times (fallback)
  private readonly INDUSTRY_BEST_PRACTICES: Record<Platform, TimeSlot[]> = {
    twitter: [
      { dayOfWeek: 1, hour: 9, engagementScore: 0.8 }, // Monday 9 AM
      { dayOfWeek: 1, hour: 12, engagementScore: 0.85 }, // Monday 12 PM
      { dayOfWeek: 3, hour: 9, engagementScore: 0.8 }, // Wednesday 9 AM
      { dayOfWeek: 3, hour: 15, engagementScore: 0.75 }, // Wednesday 3 PM
      { dayOfWeek: 5, hour: 9, engagementScore: 0.7 }, // Friday 9 AM
    ],
    instagram: [
      { dayOfWeek: 1, hour: 11, engagementScore: 0.85 }, // Monday 11 AM
      { dayOfWeek: 2, hour: 14, engagementScore: 0.8 }, // Tuesday 2 PM
      { dayOfWeek: 3, hour: 11, engagementScore: 0.85 }, // Wednesday 11 AM
      { dayOfWeek: 4, hour: 14, engagementScore: 0.8 }, // Thursday 2 PM
      { dayOfWeek: 5, hour: 10, engagementScore: 0.75 }, // Friday 10 AM
    ],
    facebook: [
      { dayOfWeek: 1, hour: 13, engagementScore: 0.8 }, // Monday 1 PM
      { dayOfWeek: 2, hour: 13, engagementScore: 0.85 }, // Tuesday 1 PM
      { dayOfWeek: 3, hour: 13, engagementScore: 0.85 }, // Wednesday 1 PM
      { dayOfWeek: 4, hour: 13, engagementScore: 0.8 }, // Thursday 1 PM
      { dayOfWeek: 5, hour: 13, engagementScore: 0.75 }, // Friday 1 PM
    ],
    youtube: [
      { dayOfWeek: 1, hour: 14, engagementScore: 0.8 }, // Monday 2 PM
      { dayOfWeek: 2, hour: 14, engagementScore: 0.85 }, // Tuesday 2 PM
      { dayOfWeek: 4, hour: 14, engagementScore: 0.85 }, // Thursday 2 PM
      { dayOfWeek: 5, hour: 12, engagementScore: 0.8 }, // Friday 12 PM
      { dayOfWeek: 6, hour: 10, engagementScore: 0.75 }, // Saturday 10 AM
    ],
  };

  /**
   * Get posting recommendations for a user based on historical data
   * @param userId - The user ID
   * @param platform - The platform to get recommendations for
   * @returns Posting recommendations
   */
  async getPostingRecommendations(
    userId: string,
    platform: Platform
  ): Promise<PostingRecommendation> {
    try {
      // Get historical metrics for the past 90 days
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 90);

      const metrics = await analyticsService.getMetrics(
        userId,
        { start: startDate, end: endDate },
        platform
      );

      // Check if we have enough data
      if (metrics.length < this.MIN_DATA_POINTS) {
        // Return industry best practices as fallback
        return {
          platform,
          optimalTimes: this.INDUSTRY_BEST_PRACTICES[platform],
          confidence: 'low',
          dataPoints: metrics.length,
        };
      }

      // Analyze historical data to find optimal posting times
      const optimalTimes = this.analyzeHistoricalData(metrics);

      // Determine confidence level
      let confidence: 'high' | 'medium' | 'low' = 'low';
      if (metrics.length >= this.HIGH_CONFIDENCE_THRESHOLD) {
        confidence = 'high';
      } else if (metrics.length >= this.MEDIUM_CONFIDENCE_THRESHOLD) {
        confidence = 'medium';
      }

      return {
        platform,
        optimalTimes,
        confidence,
        dataPoints: metrics.length,
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to get posting recommendations: ${error.message}`);
      }
      throw new Error('Failed to get posting recommendations: Unknown error');
    }
  }

  /**
   * Get scheduling suggestions for specific content
   * @param userId - The user ID
   * @param platform - The platform to schedule for
   * @param preferredDate - Optional preferred date (defaults to next 7 days)
   * @returns Array of scheduling suggestions
   */
  async getSchedulingSuggestions(
    userId: string,
    platform: Platform,
    preferredDate?: Date
  ): Promise<SchedulingSuggestion[]> {
    try {
      // Get posting recommendations
      const recommendations = await this.getPostingRecommendations(userId, platform);

      // Generate suggestions for the next 7 days
      const suggestions: SchedulingSuggestion[] = [];
      const baseDate = preferredDate || new Date();

      for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
        const targetDate = new Date(baseDate);
        targetDate.setDate(targetDate.getDate() + dayOffset);
        const dayOfWeek = targetDate.getDay();

        // Find optimal times for this day of week
        const dayOptimalTimes = recommendations.optimalTimes.filter(
          (slot) => slot.dayOfWeek === dayOfWeek
        );

        // Create suggestions for each optimal time
        dayOptimalTimes.forEach((slot) => {
          const suggestedTime = new Date(targetDate);
          suggestedTime.setHours(slot.hour, 0, 0, 0);

          // Only suggest future times
          if (suggestedTime > new Date()) {
            suggestions.push({
              recommendedTime: suggestedTime,
              reason: this.getRecommendationReason(recommendations.confidence, slot),
              platform,
              expectedEngagement: slot.engagementScore,
            });
          }
        });
      }

      // Sort by expected engagement (highest first)
      suggestions.sort((a, b) => b.expectedEngagement - a.expectedEngagement);

      // Return top 5 suggestions
      return suggestions.slice(0, 5);
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to get scheduling suggestions: ${error.message}`);
      }
      throw new Error('Failed to get scheduling suggestions: Unknown error');
    }
  }

  /**
   * Get optimal posting time for immediate scheduling
   * @param userId - The user ID
   * @param platform - The platform to schedule for
   * @returns The optimal posting time
   */
  async getOptimalPostingTime(userId: string, platform: Platform): Promise<Date> {
    const suggestions = await this.getSchedulingSuggestions(userId, platform);

    if (suggestions.length === 0) {
      // Fallback to next hour
      const nextHour = new Date();
      nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0);
      return nextHour;
    }

    return suggestions[0].recommendedTime;
  }

  // Private helper methods

  /**
   * Analyze historical metrics to find optimal posting times
   * @param metrics - Array of historical metrics
   * @returns Array of optimal time slots
   */
  private analyzeHistoricalData(metrics: Metric[]): TimeSlot[] {
    // Group metrics by day of week and hour
    const timeSlotMap = new Map<string, { total: number; count: number }>();

    metrics.forEach((metric) => {
      // Only consider engagement metrics
      if (
        metric.metricType === 'likes' ||
        metric.metricType === 'comments' ||
        metric.metricType === 'shares' ||
        metric.metricType === 'retweets' ||
        metric.metricType === 'engagement_rate'
      ) {
        const date = new Date(metric.collectedAt);
        const dayOfWeek = date.getDay();
        const hour = date.getHours();
        const key = `${dayOfWeek}-${hour}`;

        if (!timeSlotMap.has(key)) {
          timeSlotMap.set(key, { total: 0, count: 0 });
        }

        const slot = timeSlotMap.get(key)!;
        slot.total += metric.value;
        slot.count += 1;
      }
    });

    // Calculate average engagement for each time slot
    const timeSlots: TimeSlot[] = [];

    timeSlotMap.forEach((data, key) => {
      const [dayOfWeek, hour] = key.split('-').map(Number);
      const averageEngagement = data.total / data.count;

      timeSlots.push({
        dayOfWeek,
        hour,
        engagementScore: averageEngagement,
      });
    });

    // Normalize engagement scores to 0-1 range
    const maxEngagement = Math.max(...timeSlots.map((slot) => slot.engagementScore));
    if (maxEngagement > 0) {
      timeSlots.forEach((slot) => {
        slot.engagementScore = slot.engagementScore / maxEngagement;
      });
    }

    // Sort by engagement score (highest first) and return top 5
    timeSlots.sort((a, b) => b.engagementScore - a.engagementScore);
    return timeSlots.slice(0, 5);
  }

  /**
   * Get a human-readable reason for a recommendation
   * @param confidence - The confidence level
   * @param slot - The time slot
   * @returns A reason string
   */
  private getRecommendationReason(
    confidence: 'high' | 'medium' | 'low',
    slot: TimeSlot
  ): string {
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dayName = dayNames[slot.dayOfWeek];
    const hour = slot.hour;
    const period = hour < 12 ? 'AM' : 'PM';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;

    if (confidence === 'high') {
      return `Based on your historical data, ${dayName}s at ${displayHour}:00 ${period} typically get ${Math.round(slot.engagementScore * 100)}% engagement`;
    } else if (confidence === 'medium') {
      return `Your data suggests ${dayName}s at ${displayHour}:00 ${period} may perform well (${Math.round(slot.engagementScore * 100)}% engagement)`;
    } else {
      return `Industry best practice: ${dayName}s at ${displayHour}:00 ${period} (limited historical data available)`;
    }
  }
}

// Export singleton instance
export const postingOptimizationService = new PostingOptimizationService();
