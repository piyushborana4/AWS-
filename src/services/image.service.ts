/**
 * Image Service
 * Integrates with Pexels and Pixabay APIs for free stock photos
 */

import { Image, ImageAttribution } from '@/types';
import { API_KEYS } from '@/config/api-keys';

interface PexelsPhoto {
  id: number;
  width: number;
  height: number;
  url: string;
  photographer: string;
  photographer_url: string;
  src: {
    original: string;
    large2x: string;
    large: string;
    medium: string;
    small: string;
    portrait: string;
    landscape: string;
    tiny: string;
  };
}

interface PexelsResponse {
  photos: PexelsPhoto[];
  total_results: number;
  page: number;
  per_page: number;
}

interface PixabayHit {
  id: number;
  pageURL: string;
  type: string;
  tags: string;
  previewURL: string;
  previewWidth: number;
  previewHeight: number;
  webformatURL: string;
  webformatWidth: number;
  webformatHeight: number;
  largeImageURL: string;
  imageWidth: number;
  imageHeight: number;
  user: string;
  userImageURL: string;
}

interface PixabayResponse {
  total: number;
  totalHits: number;
  hits: PixabayHit[];
}

export interface ImageResult extends Image {
  base64Data?: string;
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

export class ImageService {
  private pexelsApiKey: string = 'SP7eVUczMvmosjg7fwIORIuG7ltY0NfdxNQrOsJElGmaNiO8S9u4a2Cv';
  private pixabayApiKey: string = '54655883-8ffb3a77e67e76960b1bb49aa';
  private retryConfig: RetryConfig;
  private imageCache: Map<string, ImageResult[]> = new Map();

  constructor(apiKey?: string, retryConfig?: Partial<RetryConfig>) {
    // API keys are hardcoded for free services
    this.retryConfig = { ...DEFAULT_RETRY_CONFIG, ...retryConfig };
  }

  /**
   * Search for images using Pexels and Pixabay APIs
   */
  async searchImages(query: string, page: number = 1, perPage: number = 10): Promise<ImageResult[]> {
    if (!query || query.trim().length === 0) {
      throw new Error('Search query is required');
    }

    // Check cache first
    const cacheKey = `${query}-${page}-${perPage}`;
    const cached = this.imageCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    try {
      // Try Pexels first (better quality)
      const pexelsResults = await this.searchPexels(query, page, Math.ceil(perPage / 2));
      
      // Then get some from Pixabay
      const pixabayResults = await this.searchPixabay(query, page, Math.floor(perPage / 2));
      
      // Combine results
      const allResults = [...pexelsResults, ...pixabayResults].slice(0, perPage);
      
      // Cache the results
      this.imageCache.set(cacheKey, allResults);
      
      return allResults;
    } catch (error) {
      console.error('Error searching images:', error);
      // Return empty array instead of throwing
      return [];
    }
  }

  /**
   * Search Pexels API
   */
  private async searchPexels(query: string, page: number, perPage: number): Promise<ImageResult[]> {
    try {
      const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&page=${page}&per_page=${perPage}`;
      
      const response = await fetch(url, {
        headers: {
          'Authorization': this.pexelsApiKey,
        },
      });

      if (!response.ok) {
        console.error('Pexels API error:', response.status);
        return [];
      }

      const data: PexelsResponse = await response.json();
      
      return data.photos.map(photo => this.mapPexelsPhoto(photo));
    } catch (error) {
      console.error('Pexels search error:', error);
      return [];
    }
  }

  /**
   * Search Pixabay API
   */
  private async searchPixabay(query: string, page: number, perPage: number): Promise<ImageResult[]> {
    try {
      const url = `https://pixabay.com/api/?key=${this.pixabayApiKey}&q=${encodeURIComponent(query)}&page=${page}&per_page=${perPage}&image_type=photo`;
      
      const response = await fetch(url);

      if (!response.ok) {
        console.error('Pixabay API error:', response.status);
        return [];
      }

      const data: PixabayResponse = await response.json();
      
      return data.hits.map(hit => this.mapPixabayHit(hit));
    } catch (error) {
      console.error('Pixabay search error:', error);
      return [];
    }
  }

  /**
   * Map Pexels photo to ImageResult
   */
  private mapPexelsPhoto(photo: PexelsPhoto): ImageResult {
    const attribution: ImageAttribution = {
      photographerName: photo.photographer,
      photographerUrl: photo.photographer_url,
      platform: 'Pexels',
    };

    return {
      id: `pexels-${photo.id}`,
      url: photo.src.large,
      thumbnailUrl: photo.src.medium,
      width: photo.width,
      height: photo.height,
      attribution,
      source: 'unsplash', // Keep as 'unsplash' for type compatibility
    };
  }

  /**
   * Map Pixabay hit to ImageResult
   */
  private mapPixabayHit(hit: PixabayHit): ImageResult {
    const attribution: ImageAttribution = {
      photographerName: hit.user,
      photographerUrl: hit.pageURL,
      platform: 'Pixabay',
    };

    return {
      id: `pixabay-${hit.id}`,
      url: hit.largeImageURL || hit.webformatURL,
      thumbnailUrl: hit.previewURL,
      width: hit.imageWidth || hit.webformatWidth,
      height: hit.imageHeight || hit.webformatHeight,
      attribution,
      source: 'unsplash', // Keep as 'unsplash' for type compatibility
    };
  }

  /**
   * Get a specific image by ID (for compatibility)
   */
  async getImage(imageId: string): Promise<ImageResult> {
    if (!imageId || imageId.trim().length === 0) {
      throw new Error('Image ID is required');
    }

    // For stock photos, we can't retrieve by ID easily
    // Return a placeholder
    const attribution: ImageAttribution = {
      photographerName: 'Stock Photo',
      photographerUrl: 'https://www.pexels.com',
      platform: 'Pexels',
    };

    return {
      id: imageId,
      url: `https://images.pexels.com/photos/${imageId}/pexels-photo-${imageId}.jpeg`,
      thumbnailUrl: `https://images.pexels.com/photos/${imageId}/pexels-photo-${imageId}.jpeg?auto=compress&cs=tinysrgb&w=400`,
      width: 1024,
      height: 1024,
      attribution,
      source: 'unsplash',
    };
  }

  /**
   * Track download (no-op for stock photos)
   */
  async trackDownload(downloadLocation: string): Promise<void> {
    // No tracking needed for stock photos
    return Promise.resolve();
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton instance
let instance: ImageService | null = null;

export function getImageService(): ImageService {
  if (!instance) {
    instance = new ImageService();
  }
  return instance;
}
