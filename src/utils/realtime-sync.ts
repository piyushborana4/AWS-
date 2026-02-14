/**
 * Real-time synchronization utility using Supabase subscriptions
 * Enables cross-device data synchronization
 */

import { createClient } from '@supabase/supabase-js';
import { RealtimeChannel } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export interface SyncOptions {
  table: string;
  userId: string;
  onInsert?: (payload: any) => void;
  onUpdate?: (payload: any) => void;
  onDelete?: (payload: any) => void;
  filter?: string; // Additional filter conditions
}

export class RealtimeSync {
  private supabase = createClient(supabaseUrl, supabaseKey);
  private channels: Map<string, RealtimeChannel> = new Map();

  /**
   * Subscribe to real-time updates for a table
   */
  subscribe(options: SyncOptions): () => void {
    const channelName = `${options.table}_${options.userId}`;
    
    // Check if already subscribed
    if (this.channels.has(channelName)) {
      console.warn(`Already subscribed to ${channelName}`);
      return () => this.unsubscribe(channelName);
    }

    // Create channel with filter
    const channel = this.supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: options.table,
          filter: options.filter || `user_id=eq.${options.userId}`,
        },
        (payload) => {
          console.log(`[${options.table}] INSERT:`, payload);
          options.onInsert?.(payload);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: options.table,
          filter: options.filter || `user_id=eq.${options.userId}`,
        },
        (payload) => {
          console.log(`[${options.table}] UPDATE:`, payload);
          options.onUpdate?.(payload);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: options.table,
          filter: options.filter || `user_id=eq.${options.userId}`,
        },
        (payload) => {
          console.log(`[${options.table}] DELETE:`, payload);
          options.onDelete?.(payload);
        }
      )
      .subscribe((status) => {
        console.log(`[${channelName}] Subscription status:`, status);
      });

    this.channels.set(channelName, channel);

    // Return unsubscribe function
    return () => this.unsubscribe(channelName);
  }

  /**
   * Unsubscribe from a channel
   */
  unsubscribe(channelName: string): void {
    const channel = this.channels.get(channelName);
    if (channel) {
      this.supabase.removeChannel(channel);
      this.channels.delete(channelName);
      console.log(`[${channelName}] Unsubscribed`);
    }
  }

  /**
   * Unsubscribe from all channels
   */
  unsubscribeAll(): void {
    this.channels.forEach((_, channelName) => {
      this.unsubscribe(channelName);
    });
  }

  /**
   * Get active channel count
   */
  getActiveChannelCount(): number {
    return this.channels.size;
  }
}

// Global singleton instance
let globalSync: RealtimeSync | null = null;

/**
 * Get or create global realtime sync instance
 */
export function getRealtimeSync(): RealtimeSync {
  if (!globalSync) {
    globalSync = new RealtimeSync();
  }
  return globalSync;
}

/**
 * React hook for real-time synchronization
 */
export function useRealtimeSync(options: SyncOptions, enabled: boolean = true) {
  if (typeof window === 'undefined') {
    return; // Skip on server-side
  }

  const sync = getRealtimeSync();

  if (enabled) {
    const unsubscribe = sync.subscribe(options);
    
    // Cleanup on unmount
    return () => {
      unsubscribe();
    };
  }
}

/**
 * Subscribe to draft changes
 */
export function subscribeToDrafts(
  userId: string,
  callbacks: {
    onInsert?: (draft: any) => void;
    onUpdate?: (draft: any) => void;
    onDelete?: (draft: any) => void;
  }
): () => void {
  const sync = getRealtimeSync();
  
  return sync.subscribe({
    table: 'drafts',
    userId,
    onInsert: (payload) => callbacks.onInsert?.(payload.new),
    onUpdate: (payload) => callbacks.onUpdate?.(payload.new),
    onDelete: (payload) => callbacks.onDelete?.(payload.old),
  });
}

/**
 * Subscribe to scheduled content changes
 */
export function subscribeToScheduledContent(
  userId: string,
  callbacks: {
    onInsert?: (content: any) => void;
    onUpdate?: (content: any) => void;
    onDelete?: (content: any) => void;
  }
): () => void {
  const sync = getRealtimeSync();
  
  return sync.subscribe({
    table: 'scheduled_content',
    userId,
    onInsert: (payload) => callbacks.onInsert?.(payload.new),
    onUpdate: (payload) => callbacks.onUpdate?.(payload.new),
    onDelete: (payload) => callbacks.onDelete?.(payload.old),
  });
}

/**
 * Subscribe to analytics changes
 */
export function subscribeToAnalytics(
  userId: string,
  callbacks: {
    onInsert?: (metric: any) => void;
    onUpdate?: (metric: any) => void;
  }
): () => void {
  const sync = getRealtimeSync();
  
  return sync.subscribe({
    table: 'analytics',
    userId,
    onInsert: (payload) => callbacks.onInsert?.(payload.new),
    onUpdate: (payload) => callbacks.onUpdate?.(payload.new),
  });
}

/**
 * Subscribe to platform connections changes
 */
export function subscribeToPlatformConnections(
  userId: string,
  callbacks: {
    onInsert?: (connection: any) => void;
    onUpdate?: (connection: any) => void;
    onDelete?: (connection: any) => void;
  }
): () => void {
  const sync = getRealtimeSync();
  
  return sync.subscribe({
    table: 'platform_connections',
    userId,
    onInsert: (payload) => callbacks.onInsert?.(payload.new),
    onUpdate: (payload) => callbacks.onUpdate?.(payload.new),
    onDelete: (payload) => callbacks.onDelete?.(payload.old),
  });
}
