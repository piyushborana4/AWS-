/**
 * Auto-save utility with debouncing
 * Provides reusable auto-save functionality for content editing
 */

export interface AutoSaveOptions {
  interval?: number; // milliseconds
  onSave: () => Promise<void> | void;
  onError?: (error: Error) => void;
}

export class AutoSaveManager {
  private timer: NodeJS.Timeout | null = null;
  private interval: number;
  private onSave: () => Promise<void> | void;
  private onError?: (error: Error) => void;
  private isSaving: boolean = false;

  constructor(options: AutoSaveOptions) {
    this.interval = options.interval || 30000; // Default 30 seconds
    this.onSave = options.onSave;
    this.onError = options.onError;
  }

  /**
   * Schedule an auto-save operation
   * Debounces by clearing previous timer
   */
  schedule(): void {
    this.cancel();
    
    this.timer = setTimeout(async () => {
      await this.executeSave();
    }, this.interval);
  }

  /**
   * Cancel pending auto-save
   */
  cancel(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /**
   * Execute save immediately
   */
  async executeSave(): Promise<void> {
    if (this.isSaving) {
      return; // Prevent concurrent saves
    }

    try {
      this.isSaving = true;
      await this.onSave();
    } catch (error) {
      if (this.onError) {
        this.onError(error as Error);
      } else {
        console.error('Auto-save failed:', error);
      }
    } finally {
      this.isSaving = false;
    }
  }

  /**
   * Update the save interval
   */
  setInterval(interval: number): void {
    this.interval = interval;
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.cancel();
  }
}

/**
 * React hook for auto-save functionality
 */
export function useAutoSave(
  data: any,
  onSave: () => Promise<void> | void,
  options?: {
    interval?: number;
    enabled?: boolean;
    onError?: (error: Error) => void;
  }
): {
  saveNow: () => Promise<void>;
  cancel: () => void;
} {
  const managerRef = { current: null as AutoSaveManager | null };

  // Initialize manager
  if (!managerRef.current) {
    managerRef.current = new AutoSaveManager({
      interval: options?.interval,
      onSave,
      onError: options?.onError,
    });
  }

  // Schedule save when data changes
  if (options?.enabled !== false) {
    managerRef.current.schedule();
  }

  // Cleanup on unmount
  const cleanup = () => {
    if (managerRef.current) {
      managerRef.current.destroy();
    }
  };

  return {
    saveNow: () => managerRef.current?.executeSave() || Promise.resolve(),
    cancel: () => managerRef.current?.cancel(),
  };
}
