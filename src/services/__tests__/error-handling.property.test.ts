import * as fc from 'fast-check';
import { errorHandler, ErrorContext, ErrorType } from '../error-handler.service';
import { feedbackService } from '../feedback.service';
import { AppError, RateLimitError, ValidationError } from '@/utils/errors';

describe('Error Handling Property-Based Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    errorHandler.clearErrorLogs();
  });

  // Feature: ai-powered-content-studio, Property 66: API failure error messages
  describe('Property 66: API failure error messages', () => {
    it('should display user-friendly error message for any API call failure', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('AUTH_001', 'AUTH_002', 'AUTH_003', 'VAL_001', 'VAL_002', 'VAL_003', 'API_001', 'API_002', 'API_003', 'DB_001', 'DB_002', 'BIZ_001', 'BIZ_002'),
          fc.string({ minLength: 10, maxLength: 100 }),
          fc.string({ minLength: 3, maxLength: 50 }),
          fc.string({ minLength: 3, maxLength: 50 }),
          async (errorCode, errorMessage, component, action) => {
            // Arrange: Create an API error and register display handler
            const error = new AppError(errorCode, errorMessage);
            const context: ErrorContext = {
              component,
              action,
            };

            let displayedMessage = '';
            let displayedType: ErrorType = 'error';

            errorHandler.setDisplayHandler((message: string, type: ErrorType) => {
              displayedMessage = message;
              displayedType = type;
            });

            // Act: Handle the error
            errorHandler.handleError(error, context);

            // Assert: Should display a user-friendly error message
            expect(displayedMessage).toBeDefined();
            expect(typeof displayedMessage).toBe('string');
            expect(displayedMessage.length).toBeGreaterThan(0);
            expect(displayedType).toBeDefined();
            expect(['error', 'warning', 'info']).toContain(displayedType);

            // Verify error was logged
            const logs = errorHandler.getErrorLogs();
            expect(logs.length).toBeGreaterThan(0);
            expect(logs[logs.length - 1].error).toBe(error);
            expect(logs[logs.length - 1].context).toEqual(context);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle network errors with appropriate message', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 3, maxLength: 50 }),
          fc.string({ minLength: 3, maxLength: 50 }),
          async (component, action) => {
            // Arrange: Create a network error
            const error = new Error('fetch failed: network error');
            const context: ErrorContext = {
              component,
              action,
            };

            let displayedMessage = '';

            errorHandler.setDisplayHandler((message: string) => {
              displayedMessage = message;
            });

            // Act: Handle the error
            errorHandler.handleError(error, context);

            // Assert: Should display network-specific message
            expect(displayedMessage).toBeDefined();
            expect(displayedMessage.toLowerCase()).toContain('network');
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 67: Success action feedback
  describe('Property 67: Success action feedback', () => {
    it('should provide visual confirmation feedback for any successful user action', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 5, maxLength: 100 }),
          fc.option(fc.integer({ min: 1000, max: 10000 })),
          async (successMessage, duration) => {
            // Arrange: Register feedback handler
            let displayedMessage = '';
            let displayedDuration: number | undefined;

            feedbackService.setHandler({
              showSuccess: (message: string, dur?: number) => {
                displayedMessage = message;
                displayedDuration = dur;
              },
              showProgress: jest.fn(),
              hideProgress: jest.fn(),
              showRateLimit: jest.fn(),
            });

            // Act: Show success feedback
            feedbackService.showSuccess(successMessage, duration ?? undefined);

            // Assert: Should display success message
            expect(displayedMessage).toBe(successMessage);
            expect(displayedMessage.length).toBeGreaterThan(0);
            if (duration !== null) {
              expect(displayedDuration).toBe(duration);
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should provide success feedback after successful async operations', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 5, maxLength: 100 }),
          fc.integer({ min: 1, max: 1000 }),
          async (successMessage, resultValue) => {
            // Arrange: Register feedback handler
            let displayedMessage = '';

            feedbackService.setHandler({
              showSuccess: (message: string) => {
                displayedMessage = message;
              },
              showProgress: jest.fn(),
              hideProgress: jest.fn(),
              showRateLimit: jest.fn(),
            });

            // Act: Execute operation with success feedback
            const operation = async () => resultValue;
            const result = await feedbackService.withSuccess(
              operation,
              successMessage
            );

            // Assert: Should display success message and return result
            expect(displayedMessage).toBe(successMessage);
            expect(result).toBe(resultValue);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 68: Long operation progress indicator
  describe('Property 68: Long operation progress indicator', () => {
    it('should display progress indicator for any long-running operation', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 5, maxLength: 100 }),
          fc.option(fc.integer({ min: 0, max: 100 })),
          async (progressMessage, progress) => {
            // Arrange: Register feedback handler
            let displayedMessage = '';
            let displayedProgress: number | undefined;
            let progressHidden = false;

            feedbackService.setHandler({
              showSuccess: jest.fn(),
              showProgress: (message: string, prog?: number) => {
                displayedMessage = message;
                displayedProgress = prog;
              },
              hideProgress: () => {
                progressHidden = true;
              },
              showRateLimit: jest.fn(),
            });

            // Act: Show progress
            feedbackService.showProgress(progressMessage, progress ?? undefined);

            // Assert: Should display progress message
            expect(displayedMessage).toBe(progressMessage);
            expect(displayedMessage.length).toBeGreaterThan(0);
            if (progress !== null) {
              expect(displayedProgress).toBe(progress);
              expect(displayedProgress).toBeGreaterThanOrEqual(0);
              expect(displayedProgress).toBeLessThanOrEqual(100);
            }

            // Act: Hide progress
            feedbackService.hideProgress();

            // Assert: Progress should be hidden
            expect(progressHidden).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should show and hide progress for async operations', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 5, maxLength: 100 }),
          fc.integer({ min: 1, max: 1000 }),
          async (progressMessage, resultValue) => {
            // Arrange: Register feedback handler
            let progressShown = false;
            let progressHidden = false;

            feedbackService.setHandler({
              showSuccess: jest.fn(),
              showProgress: (message: string) => {
                progressShown = true;
                expect(message).toBe(progressMessage);
              },
              hideProgress: () => {
                progressHidden = true;
              },
              showRateLimit: jest.fn(),
            });

            // Act: Execute operation with progress
            const operation = async () => {
              // Simulate async work
              await new Promise(resolve => setTimeout(resolve, 10));
              return resultValue;
            };
            const result = await feedbackService.withProgress(operation, progressMessage);

            // Assert: Progress should be shown and then hidden
            expect(progressShown).toBe(true);
            expect(progressHidden).toBe(true);
            expect(result).toBe(resultValue);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should hide progress even when operation fails', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 5, maxLength: 100 }),
          fc.string({ minLength: 5, maxLength: 100 }),
          async (progressMessage, errorMessage) => {
            // Arrange: Register feedback handler
            let progressShown = false;
            let progressHidden = false;

            feedbackService.setHandler({
              showSuccess: jest.fn(),
              showProgress: () => {
                progressShown = true;
              },
              hideProgress: () => {
                progressHidden = true;
              },
              showRateLimit: jest.fn(),
            });

            // Act: Execute failing operation with progress
            const operation = async () => {
              throw new Error(errorMessage);
            };

            try {
              await feedbackService.withProgress(operation, progressMessage);
              // Should not reach here
              expect(true).toBe(false);
            } catch (error: any) {
              // Assert: Progress should be shown and then hidden even on error
              expect(progressShown).toBe(true);
              expect(progressHidden).toBe(true);
              expect(error.message).toBe(errorMessage);
            }
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 69: Rate limit notification
  describe('Property 69: Rate limit notification', () => {
    it('should notify user and indicate retry time for any rate limit reached', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 3600 }),
          fc.option(fc.string({ minLength: 10, maxLength: 100 })),
          async (retryAfter, message) => {
            // Arrange: Register feedback handler
            let displayedRetryAfter = 0;
            let displayedMessage = '';
            let retryCallback: (() => void) | undefined;

            feedbackService.setHandler({
              showSuccess: jest.fn(),
              showProgress: jest.fn(),
              hideProgress: jest.fn(),
              showRateLimit: (retry: number, msg?: string, onRetry?: () => void) => {
                displayedRetryAfter = retry;
                displayedMessage = msg || '';
                retryCallback = onRetry;
              },
            });

            // Act: Show rate limit notification
            const onRetry = jest.fn();
            feedbackService.showRateLimit(retryAfter, message ?? undefined, onRetry);

            // Assert: Should display rate limit with retry time
            expect(displayedRetryAfter).toBe(retryAfter);
            expect(displayedRetryAfter).toBeGreaterThan(0);
            if (message !== null) {
              expect(displayedMessage).toBe(message);
            }
            expect(retryCallback).toBeDefined();
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should handle rate limit errors with retry information', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.integer({ min: 1, max: 3600 }),
          fc.string({ minLength: 10, maxLength: 100 }),
          fc.string({ minLength: 3, maxLength: 50 }),
          fc.string({ minLength: 3, maxLength: 50 }),
          async (retryAfter, errorMessage, component, action) => {
            // Arrange: Create rate limit error
            const error = new RateLimitError(errorMessage, retryAfter);
            const context: ErrorContext = {
              component,
              action,
            };

            let displayedRetryAfter: number | undefined;

            errorHandler.setDisplayHandler((message: string, type: ErrorType, retry?: number) => {
              displayedRetryAfter = retry;
            });

            // Act: Handle rate limit error
            errorHandler.handleError(error, context);

            // Assert: Should include retry after information
            expect(displayedRetryAfter).toBe(retryAfter);
            expect(displayedRetryAfter).toBeGreaterThan(0);
          }
        ),
        { numRuns: 100 }
      );
    });
  });

  // Feature: ai-powered-content-studio, Property 70: Validation error highlighting
  describe('Property 70: Validation error highlighting', () => {
    it('should highlight specific fields with errors for any validation failure', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.string({ minLength: 3, maxLength: 50 }),
          fc.string({ minLength: 10, maxLength: 100 }),
          fc.record({
            field1: fc.string({ minLength: 5, maxLength: 50 }),
            field2: fc.string({ minLength: 5, maxLength: 50 }),
          }),
          async (fieldName, errorMessage, validationDetails) => {
            // Arrange: Create validation error
            const error = new ValidationError(errorMessage, validationDetails);
            const context: ErrorContext = {
              component: 'FormComponent',
              action: 'validate',
            };

            let displayedMessage = '';
            let displayedType: ErrorType = 'error';

            errorHandler.setDisplayHandler((message: string, type: ErrorType) => {
              displayedMessage = message;
              displayedType = type;
            });

            // Act: Handle validation error
            errorHandler.handleError(error, context);

            // Assert: Should display validation error as 'info' type
            expect(displayedMessage).toBeDefined();
            expect(displayedMessage.length).toBeGreaterThan(0);
            expect(displayedType).toBe('info');

            // Verify error details are preserved
            const logs = errorHandler.getErrorLogs();
            const lastLog = logs[logs.length - 1];
            expect(lastLog.error).toBe(error);
            expect((lastLog.error as ValidationError).details).toEqual(validationDetails);
          }
        ),
        { numRuns: 100 }
      );
    });

    it('should provide correction guidance for validation errors', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('VAL_001', 'VAL_002', 'VAL_003'),
          fc.string({ minLength: 10, maxLength: 100 }),
          async (errorCode, errorMessage) => {
            // Arrange: Create validation error with specific code
            const error = new AppError(errorCode, errorMessage);
            const context: ErrorContext = {
              component: 'FormComponent',
              action: 'submit',
            };

            let displayedMessage = '';

            errorHandler.setDisplayHandler((message: string) => {
              displayedMessage = message;
            });

            // Act: Handle validation error
            errorHandler.handleError(error, context);

            // Assert: Should provide guidance in the message
            expect(displayedMessage).toBeDefined();
            expect(displayedMessage.length).toBeGreaterThan(0);
            // Validation messages should be helpful and actionable
            expect(
              displayedMessage.toLowerCase().includes('please') ||
              displayedMessage.toLowerCase().includes('check') ||
              displayedMessage.toLowerCase().includes('required')
            ).toBe(true);
          }
        ),
        { numRuns: 100 }
      );
    });
  });
});

