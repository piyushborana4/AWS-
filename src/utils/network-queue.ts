/**
 * Network queue for handling offline operations
 * Queues operations when network is unavailable and retries when connection is restored
 */

export interface QueuedOperation {
  id: string;
  operation: () => Promise<void>;
  retryCount: number;
  maxRetries: number;
  timestamp: number;
  data?: any; // Optional data for debugging
}

export interface NetworkQueueOptions {
  maxRetries?: number;
  retryDelay?: number; // milliseconds
  onSuccess?: (operationId: string) => void;
  onFailure?: (operationId: string, error: Error) => void;
  onQueueChange?: (queueSize: number) => void;
}

export class NetworkQueue {
  private queue: Map<string, QueuedOperation> = new Map();
  private isProcessing: boolean = false;
  private isOnline: boolean = navigator.onLine;
  private options: Required<NetworkQueueOptions>;
  private retryTimer: NodeJS.Timeout | null = null;

  constructor(options: NetworkQueueOptions = {}) {
    this.options = {
      maxRetries: options.maxRetries || 3,
      retryDelay: options.retryDelay || 5000,
      onSuccess: options.onSuccess || (() => {}),
      onFailure: options.onFailure || (() => {}),
      onQueueChange: options.onQueueChange || (() => {}),
    };

    // Listen for online/offline events
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline);
      window.addEventListener('offline', this.handleOffline);
    }
  }

  /**
   * Add an operation to the queue
   */
  enqueue(operation: () => Promise<void>, data?: any): string {
    const id = `op_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const queuedOp: QueuedOperation = {
      id,
      operation,
      retryCount: 0,
      maxRetries: this.options.maxRetries,
      timestamp: Date.now(),
      data,
    };

    this.queue.set(id, queuedOp);
    this.options.onQueueChange(this.queue.size);

    // Try to process immediately if online
    if (this.isOnline) {
      this.processQueue();
    }

    return id;
  }

  /**
   * Process all queued operations
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || !this.isOnline || this.queue.size === 0) {
      return;
    }

    this.isProcessing = true;

    const operations = Array.from(this.queue.values());
    
    for (const op of operations) {
      try {
        await op.operation();
        
        // Success - remove from queue
        this.queue.delete(op.id);
        this.options.onSuccess(op.id);
        this.options.onQueueChange(this.queue.size);
      } catch (error) {
        // Check if it's a network error
        if (this.isNetworkError(error)) {
          // Increment retry count
          op.retryCount++;
          
          if (op.retryCount >= op.maxRetries) {
            // Max retries reached - remove from queue
            this.queue.delete(op.id);
            this.options.onFailure(op.id, error as Error);
            this.options.onQueueChange(this.queue.size);
          }
          // Otherwise keep in queue for retry
        } else {
          // Non-network error - remove from queue and report failure
          this.queue.delete(op.id);
          this.options.onFailure(op.id, error as Error);
          this.options.onQueueChange(this.queue.size);
        }
      }
    }

    this.isProcessing = false;

    // Schedule retry if there are still items in queue
    if (this.queue.size > 0 && this.isOnline) {
      this.scheduleRetry();
    }
  }

  /**
   * Schedule a retry attempt
   */
  private scheduleRetry(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
    }

    this.retryTimer = setTimeout(() => {
      this.processQueue();
    }, this.options.retryDelay);
  }

  /**
   * Check if error is network-related
   */
  private isNetworkError(error: any): boolean {
    if (!error) return false;
    
    const message = error.message?.toLowerCase() || '';
    const name = error.name?.toLowerCase() || '';
    
    return (
      message.includes('network') ||
      message.includes('fetch') ||
      message.includes('connection') ||
      message.includes('timeout') ||
      name === 'networkerror' ||
      name === 'typeerror' ||
      !navigator.onLine
    );
  }

  /**
   * Handle online event
   */
  private handleOnline = (): void => {
    this.isOnline = true;
    console.log('Network connection restored. Processing queued operations...');
    this.processQueue();
  };

  /**
   * Handle offline event
   */
  private handleOffline = (): void => {
    this.isOnline = false;
    console.log('Network connection lost. Operations will be queued.');
  };

  /**
   * Get current queue size
   */
  getQueueSize(): number {
    return this.queue.size;
  }

  /**
   * Check if online
   */
  isNetworkOnline(): boolean {
    return this.isOnline;
  }

  /**
   * Clear all queued operations
   */
  clear(): void {
    this.queue.clear();
    this.options.onQueueChange(0);
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
    }

    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.handleOnline);
      window.removeEventListener('offline', this.handleOffline);
    }

    this.clear();
  }
}

// Global singleton instance
let globalQueue: NetworkQueue | null = null;

/**
 * Get or create global network queue instance
 */
export function getNetworkQueue(options?: NetworkQueueOptions): NetworkQueue {
  if (!globalQueue) {
    globalQueue = new NetworkQueue(options);
  }
  return globalQueue;
}

/**
 * Execute an operation with automatic queuing on network failure
 */
export async function executeWithQueue(
  operation: () => Promise<void>,
  data?: any
): Promise<void> {
  const queue = getNetworkQueue();
  
  try {
    await operation();
  } catch (error) {
    // Queue the operation if it's a network error
    if (queue.isNetworkOnline() === false || isNetworkError(error)) {
      queue.enqueue(operation, data);
      throw new Error('Operation queued due to network error. Will retry when connection is restored.');
    } else {
      throw error;
    }
  }
}

/**
 * Helper to check if error is network-related
 */
function isNetworkError(error: any): boolean {
  if (!error) return false;
  
  const message = error.message?.toLowerCase() || '';
  const name = error.name?.toLowerCase() || '';
  
  return (
    message.includes('network') ||
    message.includes('fetch') ||
    message.includes('connection') ||
    message.includes('timeout') ||
    name === 'networkerror' ||
    name === 'typeerror'
  );
}
