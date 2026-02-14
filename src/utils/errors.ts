export interface APIError {
  error: {
    code: string;
    message: string;
    details?: any;
    retryAfter?: number;
  };
  status: number;
}

export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number = 500,
    public details?: any
  ) {
    super(message);
    this.name = 'AppError';
  }

  toAPIError(): APIError {
    return {
      error: {
        code: this.code,
        message: this.message,
        details: this.details,
      },
      status: this.status,
    };
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication failed', details?: any) {
    super('AUTH_001', message, 401, details);
    this.name = 'AuthenticationError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string = 'Validation failed', details?: any) {
    super('VAL_001', message, 400, details);
    this.name = 'ValidationError';
  }
}

export class APIServiceError extends AppError {
  constructor(message: string = 'External API service failed', details?: any) {
    super('API_001', message, 502, details);
    this.name = 'APIServiceError';
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded', retryAfter: number = 60) {
    super('API_002', message, 429, { retryAfter });
    this.name = 'RateLimitError';
  }
}
