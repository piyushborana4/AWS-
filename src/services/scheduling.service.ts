import { supabase } from '@/lib/supabase-client';
import { ScheduledContent, Platform, ScheduleStatus } from '@/types';

export interface ScheduleContentInput {
  content: string;
  images?: any[];
  hashtags?: string[];
  platforms: Platform[];
  publishTime: Date;
  draftId?: string;
}

export interface ScheduleConflict {
  id: string;
  publishTime: Date;
  platforms: Platform[];
  content: string;
}

export class SchedulingService {
  /**
   * Schedule content for future publishing
   */
  async scheduleContent(
    userId: string,
    input: ScheduleContentInput
  ): Promise<ScheduledContent> {
    // Check for conflicts
    const conflicts = await this.checkConflicts(userId, input.publishTime, input.platforms);
    if (conflicts.length > 0) {
      throw new Error(
        `Scheduling conflict detected: ${conflicts.length} item(s) already scheduled at this time for the same platform(s)`
      );
    }

    const { data, error } = await supabase
      .from('scheduled_content')
      .insert({
        user_id: userId,
        draft_id: input.draftId || null,
        content: input.content,
        images: input.images || [],
        hashtags: input.hashtags || [],
        platforms: input.platforms,
        publish_time: input.publishTime.toISOString(),
        status: 'pending' as ScheduleStatus,
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to schedule content: ${error.message}`);
    }

    return this.mapToScheduledContent(data);
  }

  /**
   * Get all scheduled content for a user
   */
  async getSchedule(userId: string): Promise<ScheduledContent[]> {
    const { data, error } = await supabase
      .from('scheduled_content')
      .select('*')
      .eq('user_id', userId)
      .order('publish_time', { ascending: true });

    if (error) {
      throw new Error(`Failed to get schedule: ${error.message}`);
    }

    return (data || []).map(this.mapToScheduledContent);
  }

  /**
   * Get scheduled content by ID
   */
  async getScheduledContent(scheduleId: string): Promise<ScheduledContent> {
    const { data, error } = await supabase
      .from('scheduled_content')
      .select('*')
      .eq('id', scheduleId)
      .single();

    if (error) {
      throw new Error(`Failed to get scheduled content: ${error.message}`);
    }

    return this.mapToScheduledContent(data);
  }

  /**
   * Update scheduled content publish time
   */
  async updateSchedule(
    scheduleId: string,
    publishTime: Date,
    platforms?: Platform[]
  ): Promise<ScheduledContent> {
    // Get current schedule to check for conflicts
    const current = await this.getScheduledContent(scheduleId);
    
    // Check for conflicts with other scheduled items
    const conflicts = await this.checkConflicts(
      current.userId,
      publishTime,
      platforms || current.platforms,
      scheduleId
    );

    if (conflicts.length > 0) {
      throw new Error(
        `Scheduling conflict detected: ${conflicts.length} item(s) already scheduled at this time for the same platform(s)`
      );
    }

    const updateData: any = {
      publish_time: publishTime.toISOString(),
    };

    if (platforms) {
      updateData.platforms = platforms;
    }

    const { data, error } = await supabase
      .from('scheduled_content')
      .update(updateData)
      .eq('id', scheduleId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update schedule: ${error.message}`);
    }

    return this.mapToScheduledContent(data);
  }

  /**
   * Cancel scheduled content
   */
  async cancelSchedule(scheduleId: string, saveToDraft: boolean = false): Promise<void> {
    if (saveToDraft) {
      // Update status to cancelled instead of deleting
      const { error } = await supabase
        .from('scheduled_content')
        .update({ status: 'cancelled' as ScheduleStatus })
        .eq('id', scheduleId);

      if (error) {
        throw new Error(`Failed to cancel schedule: ${error.message}`);
      }
    } else {
      // Delete the scheduled content
      const { error } = await supabase
        .from('scheduled_content')
        .delete()
        .eq('id', scheduleId);

      if (error) {
        throw new Error(`Failed to delete scheduled content: ${error.message}`);
      }
    }
  }

  /**
   * Check for scheduling conflicts
   */
  async checkConflicts(
    userId: string,
    publishTime: Date,
    platforms: Platform[],
    excludeScheduleId?: string
  ): Promise<ScheduleConflict[]> {
    // Check for items scheduled within 5 minutes of the target time
    const startTime = new Date(publishTime.getTime() - 5 * 60 * 1000);
    const endTime = new Date(publishTime.getTime() + 5 * 60 * 1000);

    let query = supabase
      .from('scheduled_content')
      .select('*')
      .eq('user_id', userId)
      .eq('status', 'pending')
      .gte('publish_time', startTime.toISOString())
      .lte('publish_time', endTime.toISOString());

    if (excludeScheduleId) {
      query = query.neq('id', excludeScheduleId);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(`Failed to check conflicts: ${error.message}`);
    }

    // Filter for platform conflicts
    const conflicts: ScheduleConflict[] = [];
    for (const item of data || []) {
      const itemPlatforms = item.platforms as Platform[];
      const hasConflict = platforms.some(p => itemPlatforms.includes(p));
      
      if (hasConflict) {
        conflicts.push({
          id: item.id,
          publishTime: new Date(item.publish_time),
          platforms: itemPlatforms,
          content: item.content.substring(0, 50) + '...',
        });
      }
    }

    return conflicts;
  }

  /**
   * Process scheduled content (background job)
   * This should be called by a cron job or scheduled task
   */
  async processScheduledContent(): Promise<void> {
    const now = new Date();
    const fiveMinutesAgo = new Date(now.getTime() - 5 * 60 * 1000);

    // Get all pending items that should be published
    const { data, error } = await supabase
      .from('scheduled_content')
      .select('*')
      .eq('status', 'pending')
      .lte('publish_time', now.toISOString())
      .gte('publish_time', fiveMinutesAgo.toISOString());

    if (error) {
      console.error('Failed to fetch scheduled content:', error);
      return;
    }

    // Process each item
    for (const item of data || []) {
      try {
        // Update status to publishing
        await supabase
          .from('scheduled_content')
          .update({ status: 'publishing' as ScheduleStatus })
          .eq('id', item.id);

        // TODO: Trigger actual publishing to platforms
        // This will be implemented when we add the publishing services
        console.log(`Publishing scheduled content ${item.id} to platforms:`, item.platforms);

        // For now, just mark as published
        await supabase
          .from('scheduled_content')
          .update({ status: 'published' as ScheduleStatus })
          .eq('id', item.id);
      } catch (err) {
        console.error(`Failed to publish scheduled content ${item.id}:`, err);
        
        // Mark as failed
        await supabase
          .from('scheduled_content')
          .update({ status: 'failed' as ScheduleStatus })
          .eq('id', item.id);
      }
    }
  }

  /**
   * Get scheduled content by time range
   */
  async getScheduleByRange(
    userId: string,
    startDate: Date,
    endDate: Date
  ): Promise<ScheduledContent[]> {
    const { data, error } = await supabase
      .from('scheduled_content')
      .select('*')
      .eq('user_id', userId)
      .gte('publish_time', startDate.toISOString())
      .lte('publish_time', endDate.toISOString())
      .order('publish_time', { ascending: true });

    if (error) {
      throw new Error(`Failed to get schedule by range: ${error.message}`);
    }

    return (data || []).map(this.mapToScheduledContent);
  }

  /**
   * Map database row to ScheduledContent type
   */
  private mapToScheduledContent(data: any): ScheduledContent {
    return {
      id: data.id,
      userId: data.user_id,
      draftId: data.draft_id,
      content: data.content,
      images: data.images || [],
      hashtags: data.hashtags || [],
      platforms: data.platforms,
      publishTime: new Date(data.publish_time),
      status: data.status,
      createdAt: new Date(data.created_at),
      updatedAt: new Date(data.updated_at),
    };
  }
}

// Export singleton instance
export const schedulingService = new SchedulingService();
