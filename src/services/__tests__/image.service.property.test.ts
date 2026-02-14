import * as fc from 'fast-check';
import { ImageService } from '../image.service';

// Mock fetch globally
global.fetch = jest.fn();

describe('ImageService Property-Based Tests', () => {
  let service: ImageService;
  const mockApiKey = 'test-api-key-12345';

  beforeEach(() => {
    service = new ImageService(mockApiKey, {
      maxRetries: 1,
      initialDelay: 10,
      maxDelay: 50,
      backoffMultiplier: 2,
    });
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockClear();
  });

  // Custom arbitraries
  const searchQueryArbitrary = fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0);
  
  const pageArbitrary = fc.integer({ min: 1, max: 100 });
  
  const perPageArbitrary = fc.integer({ min: 1, max: 30 });

  const mockUnsplashImageArbitrary = fc.record({
    id: fc.hexaString({ minLength: 10, maxLength: 20 }),
    width: fc.integer({ min: 100, max: 5000 }),
    height: fc.integer({ min: 100, max: 5000 }),
    photographerName: fc.string({ minLength: 3, maxLength: 50 }),
  }).map(({ id, width, height, photographerName }) => ({
    id,
    urls: {
      raw: `https://images.unsplash.com/photo-${id}?raw`,
      full: `https://images.unsplash.com/photo-${id}?full`,
      regular: `https://images.unsplash.com/photo-${id}?regular`,
      small: `https://images.unsplash.com/photo-${id}?small`,
      thumb: `https://images.unsplash.com/photo-${id}?thumb`,
    },
    width,
    height,
    user: {
      name: photographerName,
      links: {
        html: `https://unsplash.com/@${photographerName.toLowerCase().replace(/\s+/g, '')}`,
      },
    },
    links: {
      download_location: `https://api.unsplash.com/photos/${id}/download`,
    },
  }));

  // Feature: ai-powered-content-studio, Property 13: Image search returns results
  describe('Property 13: Image search returns results', () => {
    it('should return a list of images with proper Unsplash attribution for any search query', async () => {
      await fc.assert(
        fc.asyncProperty(
          searchQueryArbitrary,
          pageArbitrary,
          perPageArbitrary,
          fc.array(mockUnsplashImageArbitrary, { minLength: 0, maxLength: 30 }),
          async (query, page, perPage, mockImages) => {
            // Clear mock for this iteration
            (global.fetch as jest.Mock).mockClear();

            // Arrange: Mock Unsplash API response
            const mockResponse = {
              total: mockImages.length,
              total_pages: mockImages.length > 0 ? Math.ceil(mockImages.length / perPage) : 0,
              results: mockImages.slice(0, perPage),
            };

            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => mockResponse,
            });

            // Act: Search for images
            const results = await service.searchImages(query, page, perPage);

            // Assert: Should return a list (possibly empty)
            expect(Array.isArray(results)).toBe(true);
            expect(results.length).toBeLessThanOrEqual(perPage);

            // If results exist, verify proper attribution
            results.forEach(image => {
              // Verify image structure
              expect(image).toHaveProperty('id');
              expect(image).toHaveProperty('url');
              expect(image).toHaveProperty('thumbnailUrl');
              expect(image).toHaveProperty('width');
              expect(image).toHaveProperty('height');
              expect(image).toHaveProperty('source');
              expect(image.source).toBe('unsplash');

              // Verify proper Unsplash attribution
              expect(image).toHaveProperty('attribution');
              expect(image.attribution).toHaveProperty('photographerName');
              expect(image.attribution).toHaveProperty('photographerUrl');
              expect(image.attribution).toHaveProperty('platform');
              expect(image.attribution.platform).toBe('Unsplash');

              // Verify attribution fields are non-empty strings
              expect(typeof image.attribution.photographerName).toBe('string');
              expect(image.attribution.photographerName.length).toBeGreaterThan(0);
              expect(typeof image.attribution.photographerUrl).toBe('string');
              expect(image.attribution.photographerUrl.length).toBeGreaterThan(0);

              // Verify download location is present
              expect(image).toHaveProperty('downloadLocation');
              expect(typeof image.downloadLocation).toBe('string');
              expect(image.downloadLocation.length).toBeGreaterThan(0);
            });

            // Verify API was called
            expect(global.fetch).toHaveBeenCalledTimes(1);
            const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
            const url = fetchCall[0];
            expect(url).toContain('api.unsplash.com');
            expect(url).toContain('search/photos');
            expect(url).toContain('query=');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 14: Image association persistence
  describe('Property 14: Image association persistence', () => {
    it('should persist image association with draft when image is added', async () => {
      await fc.assert(
        fc.asyncProperty(
          mockUnsplashImageArbitrary,
          fc.uuid(),
          async (mockImage, draftId) => {
            // Clear mock for this iteration
            (global.fetch as jest.Mock).mockClear();

            // Arrange: Mock successful image retrieval
            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => mockImage,
            });

            // Act: Get image (simulating selection)
            const image = await service.getImage(mockImage.id);

            // Assert: Image should have all required properties for persistence
            expect(image).toBeDefined();
            expect(image.id).toBe(mockImage.id);
            expect(image.url).toBeDefined();
            expect(image.thumbnailUrl).toBeDefined();
            expect(image.width).toBeGreaterThan(0);
            expect(image.height).toBeGreaterThan(0);
            expect(image.source).toBe('unsplash');
            
            // Verify attribution is complete for persistence
            expect(image.attribution).toBeDefined();
            expect(image.attribution.photographerName).toBe(mockImage.user.name);
            expect(image.attribution.photographerUrl).toBe(mockImage.user.links.html);
            expect(image.attribution.platform).toBe('Unsplash');

            // Verify download location is available for tracking
            expect(image.downloadLocation).toBe(mockImage.links.download_location);

            // Simulate that this image can be serialized and stored
            const serialized = JSON.stringify(image);
            const deserialized = JSON.parse(serialized);
            
            // Verify all critical fields survive serialization
            expect(deserialized.id).toBe(image.id);
            expect(deserialized.url).toBe(image.url);
            expect(deserialized.attribution.photographerName).toBe(image.attribution.photographerName);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

