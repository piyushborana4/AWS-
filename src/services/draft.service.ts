import { supabase } from '@/lib/supabase-client';
import { Draft, DraftMetadata, Image, Tone, Platform } from '@/types';
import { detectConflicts, DataConflict } from '@/utils/conflict-resolution';

export interface DraftContent {
  content: string;
  images?: Image[];
  hashtags?: string[];
  tone?: Tone;
  metadata?: Partial<DraftMetadata>;
}

export class DraftService {
  private autoSaveTimers: Map<string, NodeJS.Timeout> = new Map();
  private readonly AUTO_SAVE_DELAY = 2000; // 2 seconds debounce

  /**
   * Create a new draft
   */
  async createDraft(userId: string, draftContent: DraftContent): Promise<Draft> {
    const metadata: DraftMetadata = {
      wordCount: this.countWords(draftContent.content),
      characterCount: draftContent.content.length,
      targetPlatforms: draftContent.metadata?.targetPlatforms || [],
      audienceProfile: draftContent.metadata?.audienceProfile,
    };

    const { data, error } = await supabase
      .from('drafts')
      .insert({
        user_id: userId,
        content: draftContent.content,
        images: draftContent.images || [],
        hashtags: draftContent.hashtags || [],
        tone: draftContent.tone,
        metadata,
      })
      .select()
      .single();

    if (error) throw error;
    if (!data) throw new Error('Failed to create draft');

    return this.mapDraftFromDB(data);
  }

  /**
   * Get all drafts for a user
   */
  async getDrafts(userId: string): Promise<Draft[]> {
    const { data, error } = await supabase
      .from('drafts')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) throw error;
    if (!data) return [];

    return data.map(this.mapDraftFromDB);
  }

  /**
   * Get a single draft by ID
   */
  async getDraft(draftId: string): Promise<Draft> {
    const { data, error } = await supabase
      .from('drafts')
      .select('*')
      .eq('id', draftId)
      .single();

    if (error) throw error;
    if (!data) throw new Error('Draft not found');

    return this.mapDraftFromDB(data);
  }

  /**
   * Update an existing draft with conflict detection
   */
  async updateDraft(draftId: string, draftContent: DraftContent): Promise<Draft> {
    const metadata: Partial<DraftMetadata> = {
      wordCount: this.countWords(draftContent.content),
      characterCount: draftContent.content.length,
      ...draftContent.metadata,
    };

    const updateData: any = {
      content: draftContent.content,
      metadata,
    };

    if (draftContent.images !== undefined) {
      updateData.images = draftContent.images;
    }
    if (draftContent.hashtags !== undefined) {
      updateData.hashtags = draftContent.hashtags;
    }
    if (draftContent.tone !== undefined) {
      updateData.tone = draftContent.tone;
    }

    const { data, error } = await supabase
      .from('drafts')
      .update(updateData)
      .eq('id', draftId)
      .select()
      .single();

    if (error) throw error;
    if (!data) throw new Error('Failed to update draft');

    return this.mapDraftFromDB(data);
  }

  /**
   * Update draft with conflict detection
   * Returns conflicts if detected, otherwise updates the draft
   */
  async updateDraftWithConflictDetection(
    draftId: string,
    localDraft: Draft,
    draftContent: DraftContent
  ): Promise<{ draft?: Draft; conflicts?: DataConflict[] }> {
    // Get current remote version
    const remoteDraft = await this.getDraft(draftId);

    // Detect conflicts
    const conflicts = detectConflicts(
      {
        content: localDraft.content,
        images: localDraft.images,
        hashtags: localDraft.hashtags,
        tone: localDraft.tone,
        updated_at: localDraft.updatedAt,
      },
      {
        content: remoteDraft.content,
        images: remoteDraft.images,
        hashtags: remoteDraft.hashtags,
        tone: remoteDraft.tone,
        updated_at: remoteDraft.updatedAt,
      },
      'draft',
      draftId
    );

    // If conflicts exist, return them for resolution
    if (conflicts.length > 0) {
      return { conflicts };
    }

    // No conflicts, proceed with update
    const draft = await this.updateDraft(draftId, draftContent);
    return { draft };
  }

  /**
   * Delete a draft
   */
  async deleteDraft(draftId: string): Promise<void> {
    // Cancel any pending auto-save for this draft
    this.cancelAutoSave(draftId);

    const { error } = await supabase
      .from('drafts')
      .delete()
      .eq('id', draftId);

    if (error) throw error;
  }

  /**
   * Auto-save with debouncing
   * Delays the save operation until user stops typing
   */
  autoSave(draftId: string, userId: string, draftContent: DraftContent): Promise<Draft> {
    return new Promise((resolve, reject) => {
      // Cancel existing timer for this draft
      this.cancelAutoSave(draftId);

      // Set new timer
      const timer = setTimeout(async () => {
        try {
          let result: Draft;
          
          // Check if draft exists
          const { data: existingDraft } = await supabase
            .from('drafts')
            .select('id')
            .eq('id', draftId)
            .single();

          if (existingDraft) {
            result = await this.updateDraft(draftId, draftContent);
          } else {
            result = await this.createDraft(userId, draftContent);
          }

          this.autoSaveTimers.delete(draftId);
          resolve(result);
        } catch (error) {
          this.autoSaveTimers.delete(draftId);
          reject(error);
        }
      }, this.AUTO_SAVE_DELAY);

      this.autoSaveTimers.set(draftId, timer);
    });
  }

  /**
   * Cancel pending auto-save for a draft
   */
  cancelAutoSave(draftId: string): void {
    const timer = this.autoSaveTimers.get(draftId);
    if (timer) {
      clearTimeout(timer);
      this.autoSaveTimers.delete(draftId);
    }
  }

  /**
   * Map database record to Draft type
   */
  private mapDraftFromDB(data: any): Draft {
    return {
      id: data.id,
      userId: data.user_id,
      content: data.content,
      images: data.images || [],
      hashtags: data.hashtags || [],
      tone: data.tone,
      metadata: data.metadata || {
        wordCount: 0,
        characterCount: 0,
        targetPlatforms: [],
      },
      createdAt: new Date(data.created_at),
      updatedAt: new Date(data.updated_at),
    };
  }

  /**
   * Count words in text
   */
  private countWords(text: string): number {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
  }
}

export const draftService = new DraftService();
