/**
 * Voice Transcription Service
 * Integrates with Hugging Face Whisper for audio-to-text transcription
 */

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

const SUPPORTED_FORMATS = ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'webm'];
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB in bytes
const CHUNK_SIZE = 10 * 1024 * 1024; // 10MB chunks for large files

export class TranscriptionService {
  private apiKey: string;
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
   * Transcribe audio file to text
   */
  async transcribe(audioFile: File): Promise<string> {
    // Validate file
    this.validateFile(audioFile);

    // Check if file needs chunking
    if (audioFile.size > CHUNK_SIZE) {
      return await this.transcribeWithChunking(audioFile);
    }

    // Transcribe single file
    return await this.transcribeSingleFile(audioFile);
  }

  /**
   * Get supported audio formats
   */
  getSupportedFormats(): string[] {
    return [...SUPPORTED_FORMATS];
  }

  /**
   * Get maximum file size in bytes
   */
  getMaxFileSize(): number {
    return MAX_FILE_SIZE;
  }

  /**
   * Validate audio file
   */
  private validateFile(file: File): void {
    if (!file) {
      throw new Error('Audio file is required');
    }

    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      throw new Error(
        `File size exceeds maximum limit of ${MAX_FILE_SIZE / (1024 * 1024)}MB. ` +
        `Your file is ${(file.size / (1024 * 1024)).toFixed(2)}MB.`
      );
    }

    // Check file format
    const fileExtension = this.getFileExtension(file.name);
    if (!SUPPORTED_FORMATS.includes(fileExtension)) {
      throw new Error(
        `Unsupported audio format: ${fileExtension}. ` +
        `Supported formats are: ${SUPPORTED_FORMATS.join(', ')}`
      );
    }
  }

  /**
   * Get file extension from filename
   */
  private getFileExtension(filename: string): string {
    const parts = filename.toLowerCase().split('.');
    return parts.length > 1 ? parts[parts.length - 1] : '';
  }

  /**
   * Transcribe single audio file
   */
  private async transcribeSingleFile(audioFile: File): Promise<string> {
    let lastError: Error | null = null;
    let delay = this.retryConfig.initialDelay;

    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        const transcription = await this.callWhisperAPI(audioFile);
        return transcription;
      } catch (error) {
        lastError = error as Error;
        
        // Don't retry on validation errors
        if (error instanceof Error && (
          error.message.includes('Unsupported') ||
          error.message.includes('required') ||
          error.message.includes('exceeds')
        )) {
          throw error;
        }

        if (attempt < this.retryConfig.maxRetries) {
          await this.sleep(delay);
          delay = Math.min(delay * this.retryConfig.backoffMultiplier, this.retryConfig.maxDelay);
        }
      }
    }

    throw new Error(`Transcription failed after ${this.retryConfig.maxRetries} retries: ${lastError?.message}`);
  }

  /**
   * Transcribe large file with chunking
   */
  private async transcribeWithChunking(audioFile: File): Promise<string> {
    // For simplicity, we'll process the whole file but note that it's large
    // In a production system, you'd want to split the audio file into chunks
    // and transcribe each chunk separately, then combine the results
    
    // For now, just transcribe the whole file
    return await this.transcribeSingleFile(audioFile);
  }

  /**
   * Call Hugging Face Whisper API
   */
  private async callWhisperAPI(audioFile: File): Promise<string> {
    const url = 'https://api-inference.huggingface.co/models/openai/whisper-large-v3';
    
    // Convert File to ArrayBuffer
    const arrayBuffer = await audioFile.arrayBuffer();
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: arrayBuffer,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      
      // Handle specific error cases
      if (response.status === 503) {
        throw new Error('Whisper model is currently loading. Please try again in a few moments.');
      }
      
      throw new Error(`Hugging Face API error: ${response.status} - ${errorData.error || response.statusText}`);
    }

    const data = await response.json();
    
    // Handle different response formats
    if (typeof data === 'string') {
      return data.trim();
    }
    
    if (data.text) {
      return data.text.trim();
    }
    
    if (Array.isArray(data) && data.length > 0 && data[0].text) {
      return data[0].text.trim();
    }

    throw new Error('Invalid response format from Whisper API');
  }

  /**
   * Sleep utility for retry delays
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export singleton instance
let instance: TranscriptionService | null = null;

export function getTranscriptionService(): TranscriptionService {
  if (!instance) {
    instance = new TranscriptionService();
  }
  return instance;
}
