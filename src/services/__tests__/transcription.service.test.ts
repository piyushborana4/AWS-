import { TranscriptionService } from '../transcription.service';

describe('TranscriptionService', () => {
  let service: TranscriptionService;

  beforeEach(() => {
    // Use a test API key
    service = new TranscriptionService('test-api-key');
  });

  describe('constructor', () => {
    it('should throw error if API key is not provided', () => {
      expect(() => new TranscriptionService('')).toThrow('Hugging Face API key is required');
    });

    it('should create instance with API key', () => {
      expect(service).toBeInstanceOf(TranscriptionService);
    });
  });

  describe('getSupportedFormats', () => {
    it('should return array of supported formats', () => {
      const formats = service.getSupportedFormats();
      expect(Array.isArray(formats)).toBe(true);
      expect(formats).toContain('mp3');
      expect(formats).toContain('wav');
      expect(formats).toContain('m4a');
      expect(formats).toContain('ogg');
    });
  });

  describe('getMaxFileSize', () => {
    it('should return maximum file size in bytes', () => {
      const maxSize = service.getMaxFileSize();
      expect(maxSize).toBe(25 * 1024 * 1024); // 25MB
    });
  });

  describe('transcribe', () => {
    it('should throw error for missing file', async () => {
      await expect(service.transcribe(null as any)).rejects.toThrow('Audio file is required');
    });

    it('should throw error for unsupported format', async () => {
      const file = new File(['test'], 'test.txt', { type: 'text/plain' });
      await expect(service.transcribe(file)).rejects.toThrow('Unsupported audio format');
    });

    it('should throw error for file exceeding size limit', async () => {
      // Create a mock file that exceeds the size limit
      const largeSize = 26 * 1024 * 1024; // 26MB
      const file = new File(['x'.repeat(largeSize)], 'test.mp3', { type: 'audio/mp3' });
      
      // Mock the size property
      Object.defineProperty(file, 'size', { value: largeSize });
      
      await expect(service.transcribe(file)).rejects.toThrow('File size exceeds maximum limit');
    });
  });
});

