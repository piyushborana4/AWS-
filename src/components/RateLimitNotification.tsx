'use client';

import { useEffect, useState } from 'react';

interface RateLimitNotificationProps {
  retryAfter: number; // seconds
  message?: string;
  onRetry?: () => void;
  onClose: () => void;
}

export function RateLimitNotification({
  retryAfter,
  message = 'Rate limit exceeded. Please wait before trying again.',
  onRetry,
  onClose,
}: RateLimitNotificationProps) {
  const [countdown, setCountdown] = useState(retryAfter);

  useEffect(() => {
    if (countdown <= 0) {
      if (onRetry) {
        onRetry();
      }
      return;
    }

    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [countdown, onRetry]);

  const formatTime = (seconds: number): string => {
    if (seconds < 60) {
      return `${seconds}s`;
    }
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  return (
    <div
      className="bg-yellow-50 border-l-4 border-yellow-400 p-4 rounded shadow-lg"
      role="alert"
    >
      <div className="flex items-start">
        <div className="flex-shrink-0">
          <svg
            className="h-5 w-5 text-yellow-400"
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path
              fillRule="evenodd"
              d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
              clipRule="evenodd"
            />
          </svg>
        </div>
        
        <div className="ml-3 flex-1">
          <h3 className="text-sm font-medium text-yellow-800">Rate Limit Reached</h3>
          <p className="mt-1 text-sm text-yellow-700">{message}</p>
          
          <div className="mt-3 flex items-center gap-4">
            <div className="flex items-center gap-2">
              <svg
                className="w-5 h-5 text-yellow-600 animate-spin"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              <span className="text-sm font-semibold text-yellow-800">
                {countdown > 0 ? formatTime(countdown) : 'Ready!'}
              </span>
            </div>
            
            {countdown === 0 && onRetry && (
              <button
                onClick={onRetry}
                className="text-sm font-medium text-yellow-800 hover:text-yellow-900 underline"
              >
                Retry now
              </button>
            )}
          </div>
        </div>
        
        <button
          onClick={onClose}
          className="ml-3 flex-shrink-0 text-yellow-400 hover:text-yellow-500"
          aria-label="Close notification"
        >
          <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
