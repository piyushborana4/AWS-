# Error Handling and User Feedback Usage Guide

This document explains how to use the error handling and user feedback system in the AI-Powered Content Studio.

## Overview

The application provides a comprehensive error handling and user feedback system with the following components:

1. **Error Handler Service** - Centralized error handling and logging
2. **Feedback Service** - User feedback for success, progress, and rate limits
3. **Display Components** - Toast notifications, modals, inline errors, progress indicators
4. **Providers** - Global providers that integrate everything

## Quick Start

The providers are already integrated in the root layout (`src/app/layout.tsx`), so you can use the services anywhere in your application.

## Using the Error Handler

### Basic Error Handling

```typescript
import { errorHandler } from '@/services/error-handler.service';
import { AppError } from '@/utils/errors';

// In your component or service
try {
  await someOperation();
} catch (error) {
  errorHandler.handleError(error as Error, {
    component: 'MyComponent',
    action: 'someOperation',
    userId: user?.id,
  });
}
```

### Displaying Errors Directly

```typescript
import { errorHandler } from '@/services/error-handler.service';

// Show an error message
errorHandler.displayError('Something went wrong', 'error');

// Show a warning
errorHandler.displayError('Please check your input', 'warning');

// Show info
errorHandler.displayError('This field is required', 'info');
```

### Throwing Custom Errors

```typescript
import { AuthenticationError, ValidationError, RateLimitError } from '@/utils/errors';

// Authentication error
throw new AuthenticationError('Invalid credentials');

// Validation error
throw new ValidationError('Email is required', { field: 'email' });

// Rate limit error
throw new RateLimitError('Too many requests', 60); // 60 seconds retry
```

## Using the Feedback Service

### Success Messages

```typescript
import { feedbackService } from '@/services/feedback.service';

// Show success message
feedbackService.showSuccess('Draft saved successfully!');

// With custom duration (default is 3000ms)
feedbackService.showSuccess('Published!', 5000);
```

### Progress Indicators

```typescript
import { feedbackService } from '@/services/feedback.service';

// Show indeterminate progress
feedbackService.showProgress('Publishing to platforms...');

// Show progress with percentage
feedbackService.showProgress('Uploading video...', 45);

// Hide progress
feedbackService.hideProgress();
```

### Wrapping Operations

```typescript
import { feedbackService } from '@/services/feedback.service';

// With progress only
const result = await feedbackService.withProgress(
  async () => await publishContent(),
  'Publishing...'
);

// With progress and success message
const result = await feedbackService.withSuccess(
  async () => await saveDraft(),
  'Draft saved!',
  'Saving draft...'
);
```

### Rate Limit Notifications

```typescript
import { feedbackService } from '@/services/feedback.service';

// Show rate limit notification
feedbackService.showRateLimit(
  60, // retry after 60 seconds
  'Rate limit exceeded. Please wait.',
  () => {
    // Optional: callback when retry is available
    retryOperation();
  }
);
```

## Using Display Components

### Toast Notifications

Toasts are automatically shown when using `errorHandler.displayError()` or `feedbackService.showSuccess()`.

### Error Modal

```typescript
import { ErrorModal } from '@/components/ErrorModal';

function MyComponent() {
  const [showModal, setShowModal] = useState(false);

  return (
    <ErrorModal
      isOpen={showModal}
      title="Operation Failed"
      message="Unable to publish content"
      type="error"
      details="Network connection error"
      onClose={() => setShowModal(false)}
      onRetry={() => retryOperation()}
    />
  );
}
```

### Inline Errors

```typescript
import { InlineError, FieldError } from '@/components/InlineError';

function MyForm() {
  return (
    <div>
      <input type="email" />
      <InlineError message="Invalid email format" />
      
      {/* Or with touched state */}
      <FieldError error="Required field" touched={true} />
    </div>
  );
}
```

### Progress Indicators

```typescript
import { ProgressIndicator, LoadingOverlay, InlineLoader } from '@/components/ProgressIndicator';

function MyComponent() {
  return (
    <>
      {/* Inline spinner */}
      <InlineLoader size="small" />
      
      {/* Progress with message */}
      <ProgressIndicator message="Loading..." />
      
      {/* Progress with percentage */}
      <ProgressIndicator message="Uploading..." progress={75} />
      
      {/* Full-screen overlay */}
      <LoadingOverlay isLoading={true} message="Processing..." />
    </>
  );
}
```

### Validation Highlighting

```typescript
import { ValidationHighlight, FormErrorSummary } from '@/components/ValidationHighlight';

function MyForm() {
  const [errors, setErrors] = useState({ email: 'Invalid email' });
  const [touched, setTouched] = useState({ email: true });

  return (
    <form>
      {/* Error summary at top of form */}
      <FormErrorSummary errors={errors} touched={touched} />
      
      {/* Individual field with validation */}
      <ValidationHighlight
        error={errors.email}
        touched={touched.email}
        label="Email"
        required
        helpText="Enter your email address"
      >
        <input
          type="email"
          className="w-full px-3 py-2 border rounded"
        />
      </ValidationHighlight>
    </form>
  );
}
```

## Error Codes Reference

### Authentication Errors (AUTH_*)
- `AUTH_001`: Invalid credentials
- `AUTH_002`: Session expired
- `AUTH_003`: Insufficient permissions

### Validation Errors (VAL_*)
- `VAL_001`: Invalid input format
- `VAL_002`: Content exceeds platform limits
- `VAL_003`: Missing required field

### API Errors (API_*)
- `API_001`: External service failure
- `API_002`: Rate limit exceeded
- `API_003`: Request timeout

### Database Errors (DB_*)
- `DB_001`: Database connection failure
- `DB_002`: Constraint violation

### Business Logic Errors (BIZ_*)
- `BIZ_001`: Scheduling conflict
- `BIZ_002`: Insufficient data

## Best Practices

1. **Always provide context** when handling errors:
   ```typescript
   errorHandler.handleError(error, {
     component: 'ComponentName',
     action: 'actionName',
     userId: user?.id,
     additionalData: { /* relevant data */ }
   });
   ```

2. **Use appropriate error types**:
   - Use `error` for critical failures
   - Use `warning` for non-critical issues
   - Use `info` for validation messages

3. **Provide actionable feedback**:
   - Tell users what went wrong
   - Suggest how to fix it
   - Provide retry options when applicable

4. **Show progress for long operations**:
   ```typescript
   feedbackService.showProgress('Publishing...');
   try {
     await longOperation();
     feedbackService.hideProgress();
     feedbackService.showSuccess('Published!');
   } catch (error) {
     feedbackService.hideProgress();
     errorHandler.handleError(error, context);
   }
   ```

5. **Handle rate limits gracefully**:
   ```typescript
   if (error instanceof RateLimitError) {
     feedbackService.showRateLimit(
       error.details.retryAfter,
       'Too many requests',
       () => retryOperation()
     );
   }
   ```

## Integration with Existing Services

All existing services should be updated to use the error handler:

```typescript
// Before
catch (error) {
  console.error(error);
  throw error;
}

// After
catch (error) {
  errorHandler.handleError(error as Error, {
    component: 'ServiceName',
    action: 'methodName',
  });
  throw error; // Re-throw if needed
}
```

## Testing

When testing components that use error handling:

```typescript
import { errorHandler } from '@/services/error-handler.service';

// Mock the display handler
const mockDisplayHandler = jest.fn();
errorHandler.setDisplayHandler(mockDisplayHandler);

// Test error handling
expect(mockDisplayHandler).toHaveBeenCalledWith(
  'Error message',
  'error',
  undefined
);
```
