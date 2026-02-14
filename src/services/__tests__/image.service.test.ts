import { ImageService } from '../image.service';

// Mock fetch globally
global.fetch = jest.fn();

describe('ImageService', () => {
  let service: ImageService;

  beforeEach(() => {
    service = new ImageService('test-api-key', {
      maxRetries: 1,
      initialDelay: 10,
      maxDelay: 50,
      backoffMultiplier: 2,
    });
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockClear();
  });

  describe('constructor', () => {
    it('should throw error if API key is not provided', () => {
      expect(() => new ImageService('')).toThrow('Unsplash API key is required');
    });

    it('should create instance with API key', () => {
      expect(service).toBeInstanceOf(ImageService);
    });
  });

  describe('searchImages', () => {
    it('should throw error for empty query', async () => {
      await expect(service.searchImages('')).rejects.toThrow('Search query is required');
    });

    it('should throw error for invalid page number', async () => {
      await expect(service.searchImages('nature', 0)).rejects.toThrow('Page number must be greater than 0');
    });

    it('should throw error for invalid perPage value', async () => {
      await expect(service.searchImages('nature', 1, 0)).rejects.toThrow('Per page must be between 1 and 30');
      await expect(service.searchImages('nature', 1, 31)).rejects.toThrow('Per page must be between 1 and 30');
    });

    it('should return empty array when no results found', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({
          total: 0,
          total_pages: 0,
          results: [],
        }),
      });

      const results = await service.searchImages('nonexistentquery12345');
      expect(results).toEqual([]);
    });

    it('should return mapped images for successful search', async () => {
      const mockResponse = {
        total: 1,
        total_pages: 1,
        results: [
          {
            id: 'test-id-1',
            urls: {
              raw: 'https://example.com/raw',
              full: 'https://example.com/full',
              regular: 'https://example.com/regular',
              small: 'https://example.com/small',
              thumb: 'https://example.com/thumb',
            },
            width: 1920,
            height: 1080,
            user: {
              name: 'Test Photographer',
              links: {
                html: 'https://unsplash.com/@testphotographer',
              },
            },
            links: {
              download_location: 'https://api.unsplash.com/photos/test-id-1/download',
            },
          },
        ],
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const results = await service.searchImages('nature');
      
      expect(results).toHaveLength(1);
      expect(results[0]).toMatchObject({
        id: 'test-id-1',
        url: 'https://example.com/regular',
        thumbnailUrl: 'https://example.com/thumb',
        width: 1920,
        height: 1080,
        source: 'unsplash',
        attribution: {
          photographerName: 'Test Photographer',
          photographerUrl: 'https://unsplash.com/@testphotographer',
          platform: 'Unsplash',
        },
      });
    });
  });

  describe('getImage', () => {
    it('should throw error for empty image ID', async () => {
      await expect(service.getImage('')).rejects.toThrow('Image ID is required');
    });

    it('should return mapped image for valid ID', async () => {
      const mockResponse = {
        id: 'test-id-1',
        urls: {
          raw: 'https://example.com/raw',
          full: 'https://example.com/full',
          regular: 'https://example.com/regular',
          small: 'https://example.com/small',
          thumb: 'https://example.com/thumb',
        },
        width: 1920,
        height: 1080,
        user: {
          name: 'Test Photographer',
          links: {
            html: 'https://unsplash.com/@testphotographer',
          },
        },
        links: {
          download_location: 'https://api.unsplash.com/photos/test-id-1/download',
        },
      };

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await service.getImage('test-id-1');
      
      expect(result).toMatchObject({
        id: 'test-id-1',
        url: 'https://example.com/regular',
        thumbnailUrl: 'https://example.com/thumb',
        width: 1920,
        height: 1080,
        source: 'unsplash',
      });
    });

    it('should throw error for non-existent image', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({}),
      });

      await expect(service.getImage('nonexistent')).rejects.toThrow('Image not found');
    });
  });

  describe('trackDownload', () => {
    it('should throw error for empty download location', async () => {
      await expect(service.trackDownload('')).rejects.toThrow('Download location is required');
    });

    it('should make request to download location', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: async () => ({}),
      });

      await service.trackDownload('https://api.unsplash.com/photos/test-id/download');
      
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.unsplash.com/photos/test-id/download',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            'Authorization': expect.stringContaining('Client-ID'),
          }),
        })
      );
    });
  });

  describe('error handling', () => {
    it('should handle 401 unauthorized error', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({}),
      });

      await expect(service.searchImages('nature')).rejects.toThrow('Invalid Unsplash API key');
    });

    it('should handle 403 rate limit error', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 403,
        json: async () => ({}),
      });

      await expect(service.searchImages('nature')).rejects.toThrow('rate limit exceeded');
    });
  });
});

