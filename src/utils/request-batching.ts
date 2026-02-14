/**
 * Request Batching Utility
 * Batches multiple API requests together to reduce network overhead
 */

interface BatchRequest<T> {
  id: string;
  execute: () => Promise<T>;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

interface BatchConfig {
  maxBatchSize: number;
  maxWaitTime: number; // milliseconds
}

const DEFAULT_BATCH_CONFIG: BatchConfig = {
  maxBatchSize: 10,
  maxWaitTime: 50, // 50ms
};

export class RequestBatcher<T> {
  private queue: BatchRequest<T>[] = [];
  private timer: NodeJS.Timeout | null = null;
  private config: BatchConfig;

  constructor(config: Partial<BatchConfig> = {}) {
    this.config = { ...DEFAULT_BATCH_CONFIG, ...config };
  }

  /**
   * Add a request to the batch queue
   */
  async add(id: string, execute: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({ id, execute, resolve, reject });

      // Start timer if not already running
      if (!this.timer) {
        this.timer = setTimeout(() => this.flush(), this.config.maxWaitTime);
      }

      // Flush immediately if batch is full
      if (this.queue.length >= this.config.maxBatchSize) {
        this.flush();
      }
    });
  }

  /**
   * Flush the current batch
   */
  private async flush(): Promise<void> {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    if (this.queue.length === 0) {
      return;
    }

    const batch = this.queue.splice(0, this.config.maxBatchSize);

    // Execute all requests in parallel
    const results = await Promise.allSettled(
      batch.map(request => request.execute())
    );

    // Resolve or reject each request
    results.forEach((result, index) => {
      const request = batch[index];
      if (result.status === 'fulfilled') {
        request.resolve(result.value);
      } else {
        request.reject(result.reason);
      }
    });

    // If there are more requests, schedule another flush
    if (this.queue.length > 0) {
      this.timer = setTimeout(() => this.flush(), this.config.maxWaitTime);
    }
  }

  /**
   * Force flush all pending requests
   */
  async forceFlush(): Promise<void> {
    while (this.queue.length > 0) {
      await this.flush();
    }
  }

  /**
   * Clear all pending requests
   */
  clear(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    
    // Reject all pending requests
    this.queue.forEach(request => {
      request.reject(new Error('Request batch cleared'));
    });
    
    this.queue = [];
  }
}

/**
 * Create a batched version of a function
 */
export function createBatchedFunction<T, R>(
  fn: (items: T[]) => Promise<R[]>,
  config?: Partial<BatchConfig>
): (item: T) => Promise<R> {
  const batcher = new RequestBatcher<R>(config);
  const pendingItems: T[] = [];

  return async (item: T): Promise<R> => {
    const index = pendingItems.length;
    pendingItems.push(item);

    return batcher.add(`item-${index}`, async () => {
      // If this is the first item in a new batch, execute the batch function
      if (index === 0) {
        const items = [...pendingItems];
        pendingItems.length = 0;
        const results = await fn(items);
        return results[0];
      }
      
      // Otherwise, wait for the batch to complete
      // This is handled by the batcher's queue mechanism
      throw new Error('Should not reach here');
    });
  };
}
