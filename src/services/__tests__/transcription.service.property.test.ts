import * as fc from 'fast-check';
import { TranscriptionService } from '../transcription.service';

// Mock fetch globally
global.fetch = jest.fn();

describe('TranscriptionService Property-Based Tests', () => {
  let service: TranscriptionService;
  const mockApiKey = 'test-api-key-12345';

  beforeEach(() => {
    service = new TranscriptionService(mockApiKey, {
      maxRetries: 2,
      initialDelay: 100,
      maxDelay: 500,
      backoffMultiplier: 2,
    });
    jest.clearAllMocks();
    (global.fetch as jest.Mock).mockClear();
  });

  // Custom arbitraries for audio files
  const supportedFormatArbitrary = fc.constantFrom('mp3', 'wav', 'm4a', 'ogg', 'flac', 'webm');
  
  const unsupportedFormatArbitrary = fc.constantFrom('txt', 'pdf', 'doc', 'jpg', 'png', 'mp4', 'avi', 'mkv');

  const validAudioFileArbitrary = fc.record({
    format: supportedFormatArbitrary,
    size: fc.integer({ min: 1024, max: 10 * 1024 * 1024 }), // 1KB to 10MB
    content: fc.string({ minLength: 100, maxLength: 1000 }),
  }).map(({ format, size, content }) => {
    const file = new File([content], `audio.${format}`, { type: `audio/${format}` });
    Object.defineProperty(file, 'size', { value: size, writable: false });
    // Mock arrayBuffer method for testing
    file.arrayBuffer = jest.fn().mockResolvedValue(new ArrayBuffer(size));
    return file;
  });

  const unsupportedAudioFileArbitrary = fc.record({
    format: unsupportedFormatArbitrary,
    size: fc.integer({ min: 1024, max: 10 * 1024 * 1024 }),
    content: fc.string({ minLength: 100, maxLength: 1000 }),
  }).map(({ format, size, content }) => {
    const file = new File([content], `file.${format}`, { type: `application/${format}` });
    Object.defineProperty(file, 'size', { value: size, writable: false });
    return file;
  });

  // Feature: ai-powered-content-studio, Property 11: Audio transcription produces text
  describe('Property 11: Audio transcription produces text', () => {
    it('should produce non-empty text content for any valid audio file', async () => {
      await fc.assert(
        fc.asyncProperty(
          validAudioFileArbitrary,
          async (audioFile) => {
            // Arrange: Mock successful API response with transcribed text
            const mockTranscribedText = fc.sample(
              fc.string({ minLength: 10, maxLength: 500 }).filter(s => s.trim().length > 0),
              1
            )[0];

            (global.fetch as jest.Mock).mockResolvedValue({
              ok: true,
              json: async () => ({
                text: mockTranscribedText,
              }),
            });

            // Act: Transcribe audio file
            const result = await service.transcribe(audioFile);

            // Assert: Should produce non-empty text content
            expect(result).toBeDefined();
            expect(typeof result).toBe('string');
            expect(result.length).toBeGreaterThan(0);
            expect(result.trim().length).toBeGreaterThan(0);

            // Verify the API was called
            expect(global.fetch).toHaveBeenCalled();
            const fetchCall = (global.fetch as jest.Mock).mock.calls[0];
            expect(fetchCall[0]).toContain('whisper');
          }
        ),
        { numRuns: 100 }
      );
    }, 30000);
  });

  // Feature: ai-powered-content-studio, Property 12: Unsupported format rejection
  describe('Property 12: Unsupported format rejection', () => {
    it('should fail with error message listing supported formats for any unsupported audio format', async () => {
      await fc.assert(
        fc.asyncProperty(
          unsupportedAudioFileArbitrary,
          async (audioFile) => {
            // Act & Assert: Should reject unsupported format
            try {
              await service.transcribe(audioFile);
              // If we reach here, the test should fail
              expect(true).toBe(false);
            } catch (error: any) {
              // Should throw descriptive error
              expect(error).toBeDefined();
              expect(error.message).toBeDefined();
              expect(typeof error.message).toBe('string');
              
              // Error message should mention unsupported format
              expect(error.message.toLowerCase()).toContain('unsupported');
              
              // Error message should list supported formats
              const supportedFormats = service.getSupportedFormats();
              const errorMessageContainsSupportedFormats = supportedFormats.some(
                format => error.message.includes(format)
              );
              expect(errorMessageContainsSupportedFormats).toBe(true);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

