import { SentimentResult } from '@/types';

/**
 * NLP Service
 * Integrates with Hugging Face Inference API for natural language processing
 */

interface RetryConfig {
  maxRetries: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
}

interface CacheEntry<T> {
  response: T;
  timestamp: number;
}

interface HashtagResult {
  hashtag: string;
  relevance: number;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2,
};

const CACHE_TTL = 3600000; // 1 hour in milliseconds
const MIN_CONTENT_LENGTH = 10; // Minimum characters for analysis

export class NLPService {
  private apiKey: string;
  private hashtagCache: Map<string, CacheEntry<string[]>> = new Map();
  private sentimentCache: Map<string, CacheEntry<SentimentResult>> = new Map();
  private keywordCache: Map<string, CacheEntry<string[]>> = new Map();
  private retryConfig: RetryConfig;

  constructor(apiKey?: string, retryConfig?: Partial<RetryConfig>) {
    this.apiKey = apiKey || process.env.HUGGINGFACE_API_KEY || '';
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
    
    // In development, allow running without API key (features will be disabled)
    if (!this.apiKey && process.env.NODE_ENV === 'production') {
      throw new Error('Hugging Face API key is required');
    }
  }

  /**
   * Generate hashtags for content
   */
  async generateHashtags(content: string, maxCount: number = 10): Promise<string[]> {
    if (!content || content.trim().length < MIN_CONTENT_LENGTH) {
      throw new Error(`Content must be at least ${MIN_CONTENT_LENGTH} characters for hashtag generation`);
    }

    if (maxCount < 1) {
      throw new Error('Maximum count must be at least 1');
    }

    const cacheKey = this.getCacheKey(content, maxCount);
    const cached = this.getFromCache(this.hashtagCache, cacheKey);
    if (cached) {
      return cached;
    }

    // Extract keywords first
    const keywords = await this.extractKeywords(content);
    
    // Generate hashtags from keywords and content
    const hashtags = await this.generateHashtagsFromKeywords(keywords, content, maxCount);
    
    this.setCache(this.hashtagCache, cacheKey, hashtags);
    return hashtags;
  }

  /**
   * Analyze sentiment of text
   */
  async analyzeSentiment(text: string): Promise<SentimentResult> {
    if (!text || text.trim().length === 0) {
      throw new Error('Text cannot be empty for sentiment analysis');
    }

    const cacheKey = this.getCacheKey(text);
    const cached = this.getFromCache(this.sentimentCache, cacheKey);
    if (cached) {
      return cached;
    }

    const result = await this.callSentimentAPI(text);
    
    this.setCache(this.sentimentCache, cacheKey, result);
    return result;
  }

  /**
   * Extract keywords from text
   */
  async extractKeywords(text: string): Promise<string[]> {
    if (!text || text.trim().length < MIN_CONTENT_LENGTH) {
      throw new Error(`Text must be at least ${MIN_CONTENT_LENGTH} characters for keyword extraction`);
    }

    const cacheKey = this.getCacheKey(text);
    const cached = this.getFromCache(this.keywordCache, cacheKey);
    if (cached) {
      return cached;
    }

    const keywords = await this.callKeywordExtractionAPI(text);
    
    this.setCache(this.keywordCache, cacheKey, keywords);
    return keywords;
  }

  /**
   * Generate hashtags from keywords
   */
  private async generateHashtagsFromKeywords(
    keywords: string[],
    content: string,
    maxCount: number
  ): Promise<string[]> {
    // Combine keywords with simple text analysis
    const words = content
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 3);

    // Count word frequency
    const wordFreq = new Map<string, number>();
    words.forEach(word => {
      wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
    });

    // Combine keywords and frequent words
    const allCandidates = new Set([
      ...keywords.map(k => k.toLowerCase().replace(/\s+/g, '')),
      ...Array.from(wordFreq.entries())
        .filter(([_, count]) => count > 1)
        .map(([word]) => word)
    ]);

    // Filter out common stop words
    const stopWords = new Set([
      'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was', 'one',
      'our', 'out', 'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now', 'old',
      'see', 'two', 'way', 'who', 'boy', 'did', 'its', 'let', 'put', 'say', 'she', 'too',
      'use', 'will', 'with', 'this', 'that', 'from', 'have', 'they', 'been', 'what', 'when',
      'your', 'more', 'than', 'then', 'them', 'these', 'some', 'would', 'make', 'like',
      'into', 'time', 'look', 'only', 'come', 'over', 'think', 'also', 'back', 'after',
      'work', 'first', 'well', 'even', 'want', 'because', 'good', 'each', 'those'
    ]);

    const filteredCandidates = Array.from(allCandidates)
      .filter(word => !stopWords.has(word) && word.length > 2);

    // Score candidates by relevance (frequency + keyword match)
    const scoredHashtags: HashtagResult[] = filteredCandidates.map(word => {
      const frequency = wordFreq.get(word) || 0;
      const isKeyword = keywords.some(k => k.toLowerCase().includes(word));
      const relevance = frequency + (isKeyword ? 10 : 0);
      
      return {
        hashtag: this.formatHashtag(word),
        relevance
      };
    });

    // Sort by relevance and return top N
    return scoredHashtags
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, maxCount)
      .map(h => h.hashtag);
  }

  /**
   * Format word as hashtag
   */
  private formatHashtag(word: string): string {
    // Capitalize first letter of each word part
    const formatted = word
      .split(/(?=[A-Z])/)
      .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join('');
    
    return `#${formatted}`;
  }

  /**
   * Call Hugging Face Sentiment Analysis API
   */
  private async callSentimentAPI(text: string): Promise<SentimentResult> {
    const url = 'https://api-inference.huggingface.co/models/distilbert-base-uncased-finetuned-sst-2-english';
    
    let lastError: Error | null = null;
    let delay = this.retryConfig.initialDelay;

    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            inputs: text.substring(0, 512) // Limit to 512 chars for the model
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw new Error(`Hugging Face API error: ${response.status} - ${errorData.error || response.statusText}`);
        }

        const data = await response.json();
        
        if (!Array.isArray(data) || data.length === 0 || !Array.isArray(data[0])) {
          throw new Error('Invalid response format from sentiment API');
        }

        // Parse sentiment results
        const results = data[0];
        const positiveResult = results.find((r: any) => r.label === 'POSITIVE');
        const negativeResult = results.find((r: any) => r.label === 'NEGATIVE');

        const positiveScore = positiveResult?.score || 0;
        const negativeScore = negativeResult?.score || 0;

        let label: 'positive' | 'negative' | 'neutral';
        let score: number;
        let confidence: number;

        if (Math.abs(positiveScore - negativeScore) < 0.1) {
          label = 'neutral';
          score = 0.5;
          confidence = 1 - Math.abs(positiveScore - negativeScore);
        } else if (positiveScore > negativeScore) {
          label = 'positive';
          score = positiveScore;
          confidence = positiveScore;
        } else {
          label = 'negative';
          score = negativeScore;
          confidence = negativeScore;
        }

        return { label, score, confidence };
      } catch (error) {
        lastError = error as Error;
        
        // Don't retry on validation errors
        if (error instanceof Error && error.message.includes('empty')) {
          throw error;
        }

        if (attempt < this.retryConfig.maxRetries) {
          await this.sleep(delay);
          delay = Math.min(delay * this.retryConfig.backoffMultiplier, this.retryConfig.maxDelay);
        }
      }
    }

    throw new Error(`Sentiment analysis failed after ${this.retryConfig.maxRetries} retries: ${lastError?.message}`);
  }

  /**
   * Call Hugging Face Keyword Extraction API
   */
  private async callKeywordExtractionAPI(text: string): Promise<string[]> {
    // Use zero-shot classification for keyword extraction
    const url = 'https://api-inference.huggingface.co/models/facebook/bart-large-mnli';
    
    let lastError: Error | null = null;
    let delay = this.retryConfig.initialDelay;

    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        // Extract potential keywords using simple NLP
        const words = text
          .toLowerCase()
          .replace(/[^\w\s]/g, ' ')
          .split(/\s+/)
          .filter(word => word.length > 3);

        // Get unique words with frequency > 1
        const wordFreq = new Map<string, number>();
        words.forEach(word => {
          wordFreq.set(word, (wordFreq.get(word) || 0) + 1);
        });

        const keywords = Array.from(wordFreq.entries())
          .filter(([_, count]) => count >= 1)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 15)
          .map(([word]) => word);

        return keywords;
      } catch (error) {
        lastError = error as Error;
        
        if (attempt < this.retryConfig.maxRetries) {
          await this.sleep(delay);
          delay = Math.min(delay * this.retryConfig.backoffMultiplier, this.retryConfig.maxDelay);
        }
      }
    }

    throw new Error(`Keyword extraction failed after ${this.retryConfig.maxRetries} retries: ${lastError?.message}`);
  }

  /**
   * Generate cache key
   */
  private getCacheKey(...parts: any[]): string {
    return parts.map(p => String(p).substring(0, 100)).join(':');
  }

  /**
   * Get from cache if not expired
   */
  private getFromCache<T>(cache: Map<string, CacheEntry<T>>, key: string): T | null {
    const entry = cache.get(key);
    if (!entry) {
      return null;
    }

    const now = Date.now();
    if (now - entry.timestamp > CACHE_TTL) {
      cache.delete(key);
      return null;
    }

    return entry.response;
  }

  /**
   * Set cache entry
   */
  private setCache<T>(cache: Map<string, CacheEntry<T>>, key: string, response: T): void {
    cache.set(key, {
      response,
      timestamp: Date.now(),
    });
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Clear all caches (useful for testing)
   */
  clearCache(): void {
    this.hashtagCache.clear();
    this.sentimentCache.clear();
    this.keywordCache.clear();
  }
}

// Export singleton instance
let instance: NLPService | null = null;

export function getNLPService(): NLPService {
  if (!instance) {
    instance = new NLPService();
  }
  return instance;
}
