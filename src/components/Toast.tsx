'use client';

import { useEffect, useState } from 'react';
import { ErrorType } from '@/services/error-handler.service';

export interface ToastMessage {
  id: string;
  message: string;
  type: ErrorType;
  retryAfter?: number;
}

interface ToastProps {
  message: ToastMessage;
  onClose: (id: string) => void;
}

export function Toast({ message, onClose }: ToastProps) {
  const [countdown, setCountdown] = useState(message.retryAfter);

  useEffect(() => {
    // Auto-dismiss after 5 seconds (or longer if retryAfter is set)
    const dismissTime = message.retryAfter ? message.retryAfter * 1000 : 5000;
    const timer = setTimeout(() => {
      onClose(message.id);
    }, dismissTime);

    return () => clearTimeout(timer);
  }, [message.id, message.retryAfter, onClose]);

  useEffect(() => {
    if (countdown && countdown > 0) {
      const interval = setInterval(() => {
        setCountdown((prev) => (prev && prev > 0 ? prev - 1 : 0));
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [countdown]);

  const getBackgroundColor = () => {
    switch (message.type) {
      case 'error':
        return 'bg-red-500';
      case 'warning':
        return 'bg-yellow-500';
      case 'info':
        return 'bg-blue-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getIcon = () => {
    switch (message.type) {
      case 'error':
        return '✕';
      case 'warning':
        return '⚠';
      case 'info':
        return 'ℹ';
      default:
        return '•';
    }
  };

  return (
    <div
      className={`${getBackgroundColor()} text-white px-6 py-4 rounded-lg shadow-lg flex items-start gap-3 min-w-[300px] max-w-[500px] animate-slide-in`}
      role="alert"
    >
      <span className="text-xl flex-shrink-0">{getIcon()}</span>
      <div className="flex-1">
        <p className="text-sm">{message.message}</p>
        {countdown !== undefined && countdown > 0 && (
          <p className="text-xs mt-1 opacity-90">
            Retry available in {countdown}s
          </p>
        )}
      </div>
      <button
        onClick={() => onClose(message.id)}
        className="text-white hover:text-gray-200 flex-shrink-0 text-lg leading-none"
        aria-label="Close notification"
      >
        ×
      </button>
    </div>
  );
}

interface ToastContainerProps {
  messages: ToastMessage[];
  onClose: (id: string) => void;
}

export function ToastContainer({ messages, onClose }: ToastContainerProps) {
  return (
    <div
      className="fixed top-4 right-4 z-50 flex flex-col gap-2"
      aria-live="polite"
      aria-atomic="true"
    >
      {messages.map((message) => (
        <Toast key={message.id} message={message} onClose={onClose} />
      ))}
    </div>
  );
}
