import { AudienceProfile, Demographics, EngagementPattern, Tone } from '@/types';

/**
 * Audience Profiling Service
 * Integrates with Google Generative AI for audience analysis and content personalization
 */

interface AudienceData {
  demographics?: Demographics;
  interests?: string[];
  engagementHistory?: {
    platform: string;
    contentType: string;
    engagementScore: number;
    timestamp: Date;
  }[];
  previousContent?: {
    content: string;
    performance: number;
  }[];
}

interface RetryConfig {
  maxRetries: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  initialDelay: 1000,
  maxDelay: 10000,
  backoffMultiplier: 2,
};

export class AudienceProfilingService {
  private apiKey: string;
  private retryConfig: RetryConfig;

  constructor(apiKey?: string, retryConfig?: Partial<RetryConfig>) {
    this.apiKey = apiKey || process.env.GOOGLE_GENERATIVE_AI_API_KEY || '';
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
    
    // In development, allow running without API key (features will be disabled)
    if (!this.apiKey && process.env.NODE_ENV === 'production') {
      throw new Error('Google Generative AI API key is required');
    }
  }

  /**
   * Profile audience based on provided data
   */
  async profileAudience(audienceData: AudienceData): Promise<AudienceProfile> {
    if (!audienceData || Object.keys(audienceData).length === 0) {
      throw new Error('Audience data cannot be empty');
    }

    const prompt = this.buildProfilingPrompt(audienceData);
    const response = await this.callGeminiAPI(prompt);
    
    return this.parseAudienceProfile(response, audienceData);
  }

  /**
   * Personalize content based on audience profile
   */
  async personalizeContent(content: string, profile: AudienceProfile): Promise<string> {
    if (!content || content.trim().length === 0) {
      throw new Error('Content cannot be empty');
    }

    if (!profile) {
      throw new Error('Audience profile is required');
    }

    const prompt = this.buildPersonalizationPrompt(content, profile);
    const response = await this.callGeminiAPI(prompt);
    
    return response;
  }

  /**
   * Build audience profiling prompt
   */
  private buildProfilingPrompt(audienceData: AudienceData): string {
    let prompt = 'Analyze the following audience data and provide insights:\n\n';

    if (audienceData.demographics) {
      prompt += 'Demographics:\n';
      if (audienceData.demographics.ageRange) {
        prompt += `- Age Range: ${audienceData.demographics.ageRange}\n`;
      }
      if (audienceData.demographics.location) {
        prompt += `- Location: ${audienceData.demographics.location}\n`;
      }
      prompt += `- Language: ${audienceData.demographics.language}\n\n`;
    }

    if (audienceData.interests && audienceData.interests.length > 0) {
      prompt += `Interests: ${audienceData.interests.join(', ')}\n\n`;
    }

    if (audienceData.engagementHistory && audienceData.engagementHistory.length > 0) {
      prompt += 'Engagement History:\n';
      audienceData.engagementHistory.slice(0, 10).forEach(item => {
        prompt += `- ${item.platform}: ${item.contentType} (score: ${item.engagementScore})\n`;
      });
      prompt += '\n';
    }

    if (audienceData.previousContent && audienceData.previousContent.length > 0) {
      prompt += 'Previous High-Performing Content:\n';
      audienceData.previousContent.slice(0, 5).forEach((item, index) => {
        prompt += `${index + 1}. "${item.content.substring(0, 100)}..." (performance: ${item.performance})\n`;
      });
      prompt += '\n';
    }

    prompt += `Based on this data, provide:
1. Key interests and topics that resonate with this audience
2. Preferred tone (professional, casual, humorous, formal, friendly, or inspirational)
3. Content recommendations
4. Best practices for engaging this audience

Format your response as a structured analysis.`;

    return prompt;
  }

  /**
   * Build content personalization prompt
   */
  private buildPersonalizationPrompt(content: string, profile: AudienceProfile): string {
    let prompt = 'Personalize the following content for this audience:\n\n';

    prompt += 'Audience Profile:\n';
    
    if (profile.demographics) {
      prompt += 'Demographics:\n';
      if (profile.demographics.ageRange) {
        prompt += `- Age Range: ${profile.demographics.ageRange}\n`;
      }
      if (profile.demographics.location) {
        prompt += `- Location: ${profile.demographics.location}\n`;
      }
      prompt += `- Language: ${profile.demographics.language}\n`;
    }

    if (profile.interests && profile.interests.length > 0) {
      prompt += `\nInterests: ${profile.interests.join(', ')}\n`;
    }

    prompt += `\nPreferred Tone: ${profile.preferredTone}\n`;

    if (profile.engagementPatterns && profile.engagementPatterns.length > 0) {
      prompt += '\nEngagement Patterns:\n';
      profile.engagementPatterns.forEach(pattern => {
        prompt += `- ${pattern.platform}: ${pattern.preferredContentTypes.join(', ')}\n`;
      });
    }

    prompt += `\nOriginal Content:
${content}

Personalized Content (adapt the content to match the audience's interests, preferred tone, and engagement patterns while preserving the core message):`;

    return prompt;
  }

  /**
   * Parse AI response into AudienceProfile
   */
  private parseAudienceProfile(response: string, audienceData: AudienceData): AudienceProfile {
    // Extract tone from response
    const toneMatch = response.toLowerCase().match(/tone[:\s]+(professional|casual|humorous|formal|friendly|inspirational)/i);
    const preferredTone: Tone = (toneMatch?.[1] as Tone) || 'casual';

    // Extract interests from response or use provided data
    let interests: string[] = audienceData.interests || [];
    
    // Try to extract additional interests from AI response
    const interestsMatch = response.match(/interests?[:\s]+([^\n]+)/i);
    if (interestsMatch) {
      const extractedInterests = interestsMatch[1]
        .split(/[,;]/)
        .map(i => i.trim())
        .filter(i => i.length > 0);
      interests = [...new Set([...interests, ...extractedInterests])];
    }

    // Build engagement patterns from history
    const engagementPatterns: EngagementPattern[] = [];
    
    if (audienceData.engagementHistory && audienceData.engagementHistory.length > 0) {
      const platformMap = new Map<string, { contentTypes: Set<string>; scores: number[] }>();
      
      audienceData.engagementHistory.forEach(item => {
        if (!platformMap.has(item.platform)) {
          platformMap.set(item.platform, { contentTypes: new Set(), scores: [] });
        }
        const platformData = platformMap.get(item.platform)!;
        platformData.contentTypes.add(item.contentType);
        platformData.scores.push(item.engagementScore);
      });

      platformMap.forEach((data, platform) => {
        if (['twitter', 'instagram', 'facebook', 'youtube'].includes(platform)) {
          engagementPatterns.push({
            platform: platform as any,
            bestPostingTimes: [], // Would need more data to determine
            preferredContentTypes: Array.from(data.contentTypes),
          });
        }
      });
    }

    return {
      demographics: audienceData.demographics || {
        language: 'en',
      },
      interests,
      preferredTone,
      engagementPatterns,
    };
  }

  /**
   * Call Google Gemini API with retry logic
   */
  private async callGeminiAPI(prompt: string): Promise<string> {
    let lastError: Error | null = null;
    let delay = this.retryConfig.initialDelay;

    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        const response = await this.makeAPIRequest(prompt);
        return response;
      } catch (error) {
        lastError = error as Error;
        
        // Don't retry on validation errors
        if (error instanceof Error && (error.message.includes('empty') || error.message.includes('required'))) {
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
  private async makeAPIRequest(prompt: string): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${this.apiKey}`;
    
    const requestBody = {
      contents: [{
        parts: [{
          text: prompt
        }]
      }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 2048,
      }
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
      throw new Error(`Google Generative AI API error: ${response.status} - ${errorData.error?.message || response.statusText}`);
    }

    const data = await response.json();
    
    if (!data.candidates || data.candidates.length === 0) {
      throw new Error('No content generated by AI');
    }

    const generatedText = data.candidates[0]?.content?.parts?.[0]?.text;
    
    if (!generatedText) {
      throw new Error('Invalid response format from AI');
    }

    return generatedText.trim();
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton instance
let instance: AudienceProfilingService | null = null;

export function getAudienceProfilingService(): AudienceProfilingService {
  if (!instance) {
    instance = new AudienceProfilingService();
  }
  return instance;
}

// Export AudienceData type for external use
export type { AudienceData };
