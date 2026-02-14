/**
 * User Feedback Service
 * Provides centralized methods for showing success, progress, and other user feedback
 */

export type FeedbackHandler = {
  showSuccess: (message: string, duration?: number) => void;
  showProgress: (message: string, progress?: number) => void;
  hideProgress: () => void;
  showRateLimit: (retryAfter: number, message?: string, onRetry?: () => void) => void;
};

class FeedbackService {
  private handler: FeedbackHandler | null = null;

  /**
   * Register a feedback handler
   */
  setHandler(handler: FeedbackHandler): void {
    this.handler = handler;
  }

  /**
   * Show a success message
   */
  showSuccess(message: string, duration?: number): void {
    if (this.handler) {
      this.handler.showSuccess(message, duration);
    } else {
      console.log('[SUCCESS]', message);
    }
  }

  /**
   * Show a progress indicator
   */
  showProgress(message: string, progress?: number): void {
    if (this.handler) {
      this.handler.showProgress(message, progress);
    } else {
      console.log('[PROGRESS]', message, progress !== undefined ? `${progress}%` : '');
    }
  }

  /**
   * Hide the progress indicator
   */
  hideProgress(): void {
    if (this.handler) {
      this.handler.hideProgress();
    }
  }

  /**
   * Show a rate limit notification
   */
  showRateLimit(retryAfter: number, message?: string, onRetry?: () => void): void {
    if (this.handler) {
      this.handler.showRateLimit(retryAfter, message, onRetry);
    } else {
      console.log('[RATE LIMIT]', message, `Retry after ${retryAfter}s`);
    }
  }

  /**
   * Wrap an async operation with progress feedback
   */
  async withProgress<T>(
    operation: () => Promise<T>,
    message: string = 'Processing...'
  ): Promise<T> {
    try {
      this.showProgress(message);
      const result = await operation();
      this.hideProgress();
      return result;
    } catch (error) {
      this.hideProgress();
      throw error;
    }
  }

  /**
   * Wrap an async operation with success feedback
   */
  async withSuccess<T>(
    operation: () => Promise<T>,
    successMessage: string,
    progressMessage?: string
  ): Promise<T> {
    try {
      if (progressMessage) {
        this.showProgress(progressMessage);
      }
      const result = await operation();
      if (progressMessage) {
        this.hideProgress();
      }
      this.showSuccess(successMessage);
      return result;
    } catch (error) {
      if (progressMessage) {
        this.hideProgress();
      }
      throw error;
    }
  }
}

// Export singleton instance
export const feedbackService = new FeedbackService();
