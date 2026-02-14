import { GenerationParams, Tone, Style } from '@/types';
import { API_KEYS } from '@/config/api-keys';

/**
 * Content Generation Service
 * Integrates with Google Generative AI for content generation and transformation
 */

interface RetryConfig {
  maxRetries: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
}

interface CacheEntry {
  response: string;
  timestamp: number;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2,
};

const CACHE_TTL = 3600000; // 1 hour in milliseconds

export class ContentGenerationService {
  private apiKey: string;
  private cache: Map<string, CacheEntry> = new Map();
  private retryConfig: RetryConfig;

  constructor(apiKey?: string, retryConfig?: Partial<RetryConfig>) {
    // Use provided key, or fall back to centralized config
    this.apiKey = apiKey || API_KEYS.GOOGLE_GENERATIVE_AI;
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
  }

  /**
   * Generate content based on a prompt
   */
  async generateContent(prompt: string, parameters?: GenerationParams): Promise<string> {
    if (!prompt || prompt.trim().length === 0) {
      throw new Error('Prompt cannot be empty');
    }

    const cacheKey = this.getCacheKey('generate', prompt, parameters);
    const cached = this.getFromCache(cacheKey);
    if (cached) {
      return cached;
    }

    const enhancedPrompt = this.buildGenerationPrompt(prompt, parameters);
    const response = await this.callGeminiAPI(enhancedPrompt, parameters);
    
    this.setCache(cacheKey, response);
    return response;
  }

  /**
   * Transform content to a different tone
   */
  async transformTone(content: string, tone: Tone): Promise<string> {
    if (!content || content.trim().length === 0) {
      throw new Error('Content cannot be empty');
    }

    const cacheKey = this.getCacheKey('tone', content, { tone });
    const cached = this.getFromCache(cacheKey);
    if (cached) {
      return cached;
    }

    const prompt = this.buildToneTransformPrompt(content, tone);
    const response = await this.callGeminiAPI(prompt);
    
    this.setCache(cacheKey, response);
    return response;
  }

  /**
   * Transform content to a different style
   */
  async transformStyle(content: string, style: Style): Promise<string> {
    if (!content || content.trim().length === 0) {
      throw new Error('Content cannot be empty');
    }

    const cacheKey = this.getCacheKey('style', content, { style });
    const cached = this.getFromCache(cacheKey);
    if (cached) {
      return cached;
    }

    const prompt = this.buildStyleTransformPrompt(content, style);
    const response = await this.callGeminiAPI(prompt);
    
    this.setCache(cacheKey, response);
    return response;
  }

  /**
   * Build generation prompt with parameters
   */
  private buildGenerationPrompt(prompt: string, parameters?: GenerationParams): string {
    let enhancedPrompt = prompt;

    if (parameters?.tone) {
      enhancedPrompt += `\n\nTone: ${parameters.tone}`;
    }

    if (parameters?.style) {
      enhancedPrompt += `\nStyle: ${parameters.style}`;
    }

    if (parameters?.keywords && parameters.keywords.length > 0) {
      enhancedPrompt += `\nInclude these keywords: ${parameters.keywords.join(', ')}`;
    }

    if (parameters?.maxLength) {
      enhancedPrompt += `\nMaximum length: approximately ${parameters.maxLength} characters`;
    }

    return enhancedPrompt;
  }

  /**
   * Build tone transformation prompt
   */
  private buildToneTransformPrompt(content: string, tone: Tone): string {
    const toneDescriptions: Record<Tone, string> = {
      professional: 'formal, business-appropriate, and polished',
      casual: 'relaxed, conversational, and friendly',
      humorous: 'funny, witty, and entertaining',
      formal: 'serious, respectful, and traditional',
      friendly: 'warm, approachable, and personable',
      inspirational: 'motivating, uplifting, and encouraging',
    };

    return `Transform the following content to have a ${tone} tone (${toneDescriptions[tone]}). Preserve the core message and key information, but adjust the language and style to match the tone.

Original content:
${content}

Transformed content:`;
  }

  /**
   * Build style transformation prompt
   */
  private buildStyleTransformPrompt(content: string, style: Style): string {
    const styleDescriptions: Record<Style, string> = {
      concise: 'brief, to-the-point, and succinct',
      detailed: 'comprehensive, thorough, and in-depth',
      storytelling: 'narrative-driven with a beginning, middle, and end',
      listicle: 'organized as a numbered or bulleted list',
      question: 'framed as questions that engage the reader',
    };

    return `Transform the following content to have a ${style} style (${styleDescriptions[style]}). Preserve the core message and key information, but restructure and rewrite to match the style.

Original content:
${content}

Transformed content:`;
  }

  /**
   * Call Google Gemini API with retry logic
   */
  private async callGeminiAPI(prompt: string, parameters?: GenerationParams): Promise<string> {
    let lastError: Error | null = null;
    let delay = this.retryConfig.initialDelay;

    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        const response = await this.makeAPIRequest(prompt, parameters);
        return response;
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

    throw new Error(`AI service failed after ${this.retryConfig.maxRetries} retries: ${lastError?.message}`);
  }

  /**
   * Make actual API request to Google Gemini
   */
  private async makeAPIRequest(prompt: string, parameters?: GenerationParams): Promise<string> {
    // Use the correct endpoint for Gemini API - using gemini-2.5-flash which is available
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${this.apiKey}`;
    
    const requestBody = {
      contents: [{
        parts: [{
          text: prompt
        }]
      }],
      generationConfig: {
        temperature: parameters?.temperature ?? 0.7,
        maxOutputTokens: parameters?.maxLength ? Math.ceil(parameters.maxLength / 4) : 2048,
        topK: 40,
        topP: 0.95,
      },
      safetySettings: [
        {
          category: "HARM_CATEGORY_HARASSMENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_HATE_SPEECH",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        },
        {
          category: "HARM_CATEGORY_DANGEROUS_CONTENT",
          threshold: "BLOCK_MEDIUM_AND_ABOVE"
        }
      ]
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.error?.message || response.statusText;
      
      // Provide helpful error messages
      if (response.status === 403) {
        throw new Error(`Google Generative AI API error: Access denied. Please ensure:
1. Your API key is valid
2. The Generative Language API is enabled in your Google Cloud project
3. Visit https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com to enable it
Error details: ${errorMessage}`);
      }
      
      if (response.status === 400) {
        throw new Error(`Invalid request to Gemini API: ${errorMessage}`);
      }
      
      throw new Error(`Google Generative AI API error: ${response.status} - ${errorMessage}`);
    }

    const data = await response.json();
    
    if (!data.candidates || data.candidates.length === 0) {
      throw new Error('No content generated by AI. The content may have been blocked by safety filters.');
    }

    const generatedText = data.candidates[0]?.content?.parts?.[0]?.text;
    
    if (!generatedText) {
      throw new Error('Invalid response format from AI');
    }

    return generatedText.trim();
  }

  /**
   * Generate cache key
   */
  private getCacheKey(operation: string, content: string, params?: any): string {
    const paramsStr = params ? JSON.stringify(params) : '';
    return `${operation}:${content.substring(0, 100)}:${paramsStr}`;
  }

  /**
   * Get from cache if not expired
   */
  private getFromCache(key: string): string | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    const now = Date.now();
    if (now - entry.timestamp > CACHE_TTL) {
      this.cache.delete(key);
      return null;
    }

    return entry.response;
  }

  /**
   * Set cache entry
   */
  private setCache(key: string, response: string): void {
    this.cache.set(key, {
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
   * Clear cache (useful for testing)
   */
  clearCache(): void {
    this.cache.clear();
  }
}

// Export singleton instance
let instance: ContentGenerationService | null = null;

export function getContentGenerationService(): ContentGenerationService {
  if (!instance) {
    instance = new ContentGenerationService();
  }
  return instance;
}
