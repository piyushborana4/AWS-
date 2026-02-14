import { NLPService } from '../nlp.service';

describe('NLPService', () => {
  let service: NLPService;

  beforeEach(() => {
    // Use a test API key
    service = new NLPService('test-api-key');
  });

  describe('constructor', () => {
    it('should throw error if API key is not provided', () => {
      expect(() => new NLPService('')).toThrow('Hugging Face API key is required');
    });

    it('should create instance with API key', () => {
      expect(service).toBeInstanceOf(NLPService);
    });
  });

  describe('generateHashtags', () => {
    it('should throw error for content that is too short', async () => {
      await expect(service.generateHashtags('short', 5)).rejects.toThrow(
        'Content must be at least 10 characters'
      );
    });

    it('should throw error for invalid maxCount', async () => {
      await expect(service.generateHashtags('This is a longer content for testing', 0)).rejects.toThrow(
        'Maximum count must be at least 1'
      );
    });
  });

  describe('analyzeSentiment', () => {
    it('should throw error for empty text', async () => {
      await expect(service.analyzeSentiment('')).rejects.toThrow(
        'Text cannot be empty'
      );
    });
  });

  describe('extractKeywords', () => {
    it('should throw error for text that is too short', async () => {
      await expect(service.extractKeywords('short')).rejects.toThrow(
        'Text must be at least 10 characters'
      );
    });
  });

  describe('cache management', () => {
    it('should clear all caches', () => {
      expect(() => service.clearCache()).not.toThrow();
    });
  });
});

