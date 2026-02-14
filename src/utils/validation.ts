import { ValidationResult, ValidationError, ValidationWarning } from '@/types';

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function validatePassword(password: string): ValidationResult {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];

  if (password.length < 8) {
    errors.push({
      field: 'password',
      message: 'Password must be at least 8 characters long',
      code: 'VAL_001',
    });
  }

  if (!/[A-Z]/.test(password)) {
    warnings.push({
      field: 'password',
      message: 'Password should contain at least one uppercase letter',
      suggestion: 'Add an uppercase letter for better security',
    });
  }

  if (!/[0-9]/.test(password)) {
    warnings.push({
      field: 'password',
      message: 'Password should contain at least one number',
      suggestion: 'Add a number for better security',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function createValidationResult(
  valid: boolean,
  errors: ValidationError[] = [],
  warnings: ValidationWarning[] = []
): ValidationResult {
  return { valid, errors, warnings };
}
