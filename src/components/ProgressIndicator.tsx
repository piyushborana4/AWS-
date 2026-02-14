'use client';

interface ProgressIndicatorProps {
  message?: string;
  progress?: number; // 0-100, undefined for indeterminate
  size?: 'small' | 'medium' | 'large';
  className?: string;
}

export function ProgressIndicator({
  message,
  progress,
  size = 'medium',
  className = '',
}: ProgressIndicatorProps) {
  const sizeClasses = {
    small: 'w-4 h-4',
    medium: 'w-8 h-8',
    large: 'w-12 h-12',
  };

  return (
    <div className={`flex flex-col items-center gap-3 ${className}`} role="status">
      {progress !== undefined ? (
        // Determinate progress (with percentage)
        <div className="relative">
          <svg
            className={`${sizeClasses[size]} transform -rotate-90`}
            viewBox="0 0 100 100"
          >
            {/* Background circle */}
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              className="text-gray-200"
            />
            {/* Progress circle */}
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="none"
              stroke="currentColor"
              strokeWidth="8"
              strokeDasharray={`${2 * Math.PI * 45}`}
              strokeDashoffset={`${2 * Math.PI * 45 * (1 - progress / 100)}`}
              className="text-blue-500 transition-all duration-300"
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-gray-700">
            {Math.round(progress)}%
          </span>
        </div>
      ) : (
        // Indeterminate spinner
        <svg
          className={`${sizeClasses[size]} animate-spin text-blue-500`}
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
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      )}
      
      {message && (
        <p className="text-sm text-gray-600 text-center">{message}</p>
      )}
      
      <span className="sr-only">Loading...</span>
    </div>
  );
}

interface LoadingOverlayProps {
  isLoading: boolean;
  message?: string;
  progress?: number;
}

export function LoadingOverlay({ isLoading, message, progress }: LoadingOverlayProps) {
  if (!isLoading) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50"
      role="dialog"
      aria-modal="true"
      aria-label="Loading"
    >
      <div className="bg-white rounded-lg shadow-xl p-8">
        <ProgressIndicator message={message} progress={progress} size="large" />
      </div>
    </div>
  );
}

interface InlineLoaderProps {
  size?: 'small' | 'medium' | 'large';
  className?: string;
}

export function InlineLoader({ size = 'small', className = '' }: InlineLoaderProps) {
  return <ProgressIndicator size={size} className={className} />;
}
