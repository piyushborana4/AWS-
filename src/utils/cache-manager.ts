/**
 * Cache Manager
 * Centralized caching utility with TTL support and memory management
 */

export interface CacheEntry<T> {
  value: T;
  timestamp: number;
  ttl: number;
  size?: number;
}

export interface CacheConfig {
  defaultTTL: number; // milliseconds
  maxSize: number; // maximum number of entries
  maxMemory?: number; // maximum memory in bytes (optional)
  cleanupInterval: number; // milliseconds
}

const DEFAULT_CACHE_CONFIG: CacheConfig = {
  defaultTTL: 3600000, // 1 hour
  maxSize: 1000,
  maxMemory: 50 * 1024 * 1024, // 50MB
  cleanupInterval: 300000, // 5 minutes
};

export class CacheManager<T> {
  private cache: Map<string, CacheEntry<T>> = new Map();
  private config: CacheConfig;
  private cleanupTimer: NodeJS.Timeout | null = null;
  private currentMemory: number = 0;

  constructor(config: Partial<CacheConfig> = {}) {
    this.config = { ...DEFAULT_CACHE_CONFIG, ...config };
    this.startCleanup();
  }

  /**
   * Get value from cache
   */
  get(key: string): T | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }

    // Check if expired
    const now = Date.now();
    if (now - entry.timestamp > entry.ttl) {
      this.delete(key);
      return null;
    }

    return entry.value;
  }

  /**
   * Set value in cache
   */
  set(key: string, value: T, ttl?: number): void {
    const entryTTL = ttl ?? this.config.defaultTTL;
    const size = this.estimateSize(value);

    // Check if we need to evict entries
    if (this.cache.size >= this.config.maxSize) {
      this.evictOldest();
    }

    // Check memory limit
    if (this.config.maxMemory && this.currentMemory + size > this.config.maxMemory) {
      this.evictUntilMemoryAvailable(size);
    }

    // Remove old entry if exists
    if (this.cache.has(key)) {
      this.delete(key);
    }

    // Add new entry
    const entry: CacheEntry<T> = {
      value,
      timestamp: Date.now(),
      ttl: entryTTL,
      size,
    };

    this.cache.set(key, entry);
    this.currentMemory += size;
  }

  /**
   * Delete value from cache
   */
  delete(key: string): boolean {
    const entry = this.cache.get(key);
    if (entry) {
      this.currentMemory -= entry.size || 0;
      return this.cache.delete(key);
    }
    return false;
  }

  /**
   * Check if key exists and is not expired
   */
  has(key: string): boolean {
    return this.get(key) !== null;
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    this.cache.clear();
    this.currentMemory = 0;
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    memory: number;
    hitRate?: number;
  } {
    return {
      size: this.cache.size,
      memory: this.currentMemory,
    };
  }

  /**
   * Get or set value (lazy loading pattern)
   */
  async getOrSet(
    key: string,
    factory: () => Promise<T>,
    ttl?: number
  ): Promise<T> {
    const cached = this.get(key);
    if (cached !== null) {
      return cached;
    }

    const value = await factory();
    this.set(key, value, ttl);
    return value;
  }

  /**
   * Invalidate entries matching a pattern
   */
  invalidatePattern(pattern: RegExp): number {
    let count = 0;
    for (const key of this.cache.keys()) {
      if (pattern.test(key)) {
        this.delete(key);
        count++;
      }
    }
    return count;
  }

  /**
   * Start automatic cleanup of expired entries
   */
  private startCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);
  }

  /**
   * Stop automatic cleanup
   */
  stopCleanup(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * Clean up expired entries
   */
  private cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];

    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach(key => this.delete(key));
  }

  /**
   * Evict oldest entry
   */
  private evictOldest(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.timestamp < oldestTime) {
        oldestTime = entry.timestamp;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      this.delete(oldestKey);
    }
  }

  /**
   * Evict entries until enough memory is available
   */
  private evictUntilMemoryAvailable(requiredSize: number): void {
    const entries = Array.from(this.cache.entries())
      .sort((a, b) => a[1].timestamp - b[1].timestamp);

    for (const [key] of entries) {
      if (this.currentMemory + requiredSize <= (this.config.maxMemory || Infinity)) {
        break;
      }
      this.delete(key);
    }
  }

  /**
   * Estimate size of value in bytes
   */
  private estimateSize(value: T): number {
    try {
      const str = JSON.stringify(value);
      return str.length * 2; // Approximate size in bytes (UTF-16)
    } catch {
      return 1024; // Default size if can't stringify
    }
  }

  /**
   * Destroy cache manager
   */
  destroy(): void {
    this.stopCleanup();
    this.clear();
  }
}

/**
 * Create a global cache manager instance
 */
export function createCacheManager<T>(config?: Partial<CacheConfig>): CacheManager<T> {
  return new CacheManager<T>(config);
}
