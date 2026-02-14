/**
 * Global Error Handler Service
 * Provides centralized error handling, logging, and user notification
 */

import { AppError } from '@/utils/errors';

export type ErrorType = 'error' | 'warning' | 'info';

export interface ErrorContext {
  component: string;
  action: string;
  userId?: string;
  additionalData?: Record<string, any>;
}

export interface ErrorLog {
  id: string;
  timestamp: Date;
  error: Error;
  context: ErrorContext;
  userMessage: string;
  type: ErrorType;
}

export type ErrorDisplayHandler = (message: string, type: ErrorType, retryAfter?: number) => void;

class ErrorHandlerService {
  private errorLogs: ErrorLog[] = [];
  private maxLogs: number = 100;
  private displayHandler: ErrorDisplayHandler | null = null;

  /**
   * Register a display handler for showing errors to users
   */
  setDisplayHandler(handler: ErrorDisplayHandler): void {
    this.displayHandler = handler;
  }

  /**
   * Handle an error with context
   */
  handleError(error: Error, context: ErrorContext): void {
    const userMessage = this.getUserFriendlyMessage(error);
    const type = this.getErrorType(error);
    
    // Log the error
    this.logError(error, context, userMessage, type);
    
    // Display to user
    this.displayError(userMessage, type, this.getRetryAfter(error));
  }

  /**
   * Display an error message to the user
   */
  displayError(message: string, type: ErrorType = 'error', retryAfter?: number): void {
    if (this.displayHandler) {
      this.displayHandler(message, type, retryAfter);
    } else {
      // Fallback to console if no display handler is registered
      console.error(`[${type.toUpperCase()}]`, message);
    }
  }

  /**
   * Log an error with context
   */
  logError(error: Error, context: ErrorContext, userMessage?: string, type?: ErrorType): void {
    const log: ErrorLog = {
      id: this.generateLogId(),
      timestamp: new Date(),
      error,
      context,
      userMessage: userMessage || error.message,
      type: type || this.getErrorType(error),
    };

    this.errorLogs.push(log);

    // Keep only the most recent logs
    if (this.errorLogs.length > this.maxLogs) {
      this.errorLogs.shift();
    }

    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      const errorDetails: any = {
        message: error?.message || 'Unknown error',
        context,
      };
      
      // Safely add optional properties
      if (error && 'code' in error) {
        errorDetails.code = (error as AppError).code;
      }
      if (error?.stack) {
        errorDetails.stack = error.stack;
      }
      
      console.error('Error logged:', errorDetails);
    }

    // In production, you would send this to a logging service
    // e.g., Sentry, LogRocket, etc.
  }

  /**
   * Get all error logs
   */
  getErrorLogs(): ErrorLog[] {
    return [...this.errorLogs];
  }

  /**
   * Clear error logs
   */
  clearErrorLogs(): void {
    this.errorLogs = [];
  }

  /**
   * Get user-friendly error message
   */
  private getUserFriendlyMessage(error: Error): string {
    if (error instanceof AppError) {
      return this.getMessageForErrorCode(error.code, error.message);
    }

    // Network errors
    if (error.message.includes('fetch') || error.message.includes('network')) {
      return 'Network connection error. Please check your internet connection and try again.';
    }

    // Generic fallback
    return 'An unexpected error occurred. Please try again later.';
  }

  /**
   * Get user-friendly message for error code
   */
  private getMessageForErrorCode(code: string, defaultMessage: string): string {
    const messages: Record<string, string> = {
      // Authentication errors
      AUTH_001: 'Invalid credentials. Please check your email and password.',
      AUTH_002: 'Your session has expired. Please log in again.',
      AUTH_003: 'You do not have permission to perform this action.',

      // Validation errors
      VAL_001: 'Invalid input. Please check your data and try again.',
      VAL_002: 'Content exceeds platform limits. Please shorten your content.',
      VAL_003: 'Required field is missing. Please fill in all required fields.',

      // API errors
      API_001: 'External service is temporarily unavailable. Please try again later.',
      API_002: 'Rate limit exceeded. Please wait before trying again.',
      API_003: 'Request timed out. Please try again.',

      // Database errors
      DB_001: 'Database connection error. Please try again later.',
      DB_002: 'Data constraint violation. Please check your input.',

      // Business logic errors
      BIZ_001: 'Scheduling conflict detected. Please choose a different time.',
      BIZ_002: 'Insufficient data to complete this operation.',
    };

    return messages[code] || defaultMessage;
  }

  /**
   * Determine error type for display
   */
  private getErrorType(error: Error): ErrorType {
    if (error instanceof AppError) {
      // Rate limits and business logic errors are warnings
      if (error.code === 'API_002' || error.code.startsWith('BIZ_')) {
        return 'warning';
      }
      // Validation errors are info
      if (error.code.startsWith('VAL_')) {
        return 'info';
      }
    }
    return 'error';
  }

  /**
   * Get retry after time from error
   */
  private getRetryAfter(error: Error): number | undefined {
    if (error instanceof AppError && error.details?.retryAfter) {
      return error.details.retryAfter;
    }
    return undefined;
  }

  /**
   * Generate unique log ID
   */
  private generateLogId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Export singleton instance
export const errorHandler = new ErrorHandlerService();
