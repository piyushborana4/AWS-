'use client';

import { useEffect, useState, ReactNode } from 'react';
import { feedbackService } from '@/services/feedback.service';
import { SuccessToast } from './SuccessToast';
import { LoadingOverlay } from './ProgressIndicator';
import { RateLimitNotification } from './RateLimitNotification';

interface FeedbackProviderProps {
  children: ReactNode;
}

interface SuccessMessage {
  id: string;
  message: string;
  duration?: number;
}

interface ProgressState {
  isVisible: boolean;
  message: string;
  progress?: number;
}

interface RateLimitState {
  isVisible: boolean;
  retryAfter: number;
  message?: string;
  onRetry?: () => void;
}

export function FeedbackProvider({ children }: FeedbackProviderProps) {
  const [successMessages, setSuccessMessages] = useState<SuccessMessage[]>([]);
  const [progressState, setProgressState] = useState<ProgressState>({
    isVisible: false,
    message: '',
  });
  const [rateLimitState, setRateLimitState] = useState<RateLimitState>({
    isVisible: false,
    retryAfter: 0,
  });

  useEffect(() => {
    // Register the feedback handler with the feedback service
    feedbackService.setHandler({
      showSuccess: (message: string, duration?: number) => {
        const newMessage: SuccessMessage = {
          id: `success-${Date.now()}-${Math.random()}`,
          message,
          duration,
        };
        setSuccessMessages((prev) => [...prev, newMessage]);
      },
      
      showProgress: (message: string, progress?: number) => {
        setProgressState({
          isVisible: true,
          message,
          progress,
        });
      },
      
      hideProgress: () => {
        setProgressState({
          isVisible: false,
          message: '',
        });
      },
      
      showRateLimit: (retryAfter: number, message?: string, onRetry?: () => void) => {
        setRateLimitState({
          isVisible: true,
          retryAfter,
          message,
          onRetry,
        });
      },
    });
  }, []);

  const handleCloseSuccess = (id: string) => {
    setSuccessMessages((prev) => prev.filter((msg) => msg.id !== id));
  };

  const handleCloseRateLimit = () => {
    setRateLimitState({
      isVisible: false,
      retryAfter: 0,
    });
  };

  return (
    <>
      {children}
      
      {/* Success messages */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
        {successMessages.map((msg) => (
          <SuccessToast
            key={msg.id}
            message={msg.message}
            onClose={() => handleCloseSuccess(msg.id)}
            duration={msg.duration}
          />
        ))}
      </div>
      
      {/* Progress overlay */}
      <LoadingOverlay
        isLoading={progressState.isVisible}
        message={progressState.message}
        progress={progressState.progress}
      />
      
      {/* Rate limit notification */}
      {rateLimitState.isVisible && (
        <div className="fixed bottom-4 right-4 z-50 max-w-md">
          <RateLimitNotification
            retryAfter={rateLimitState.retryAfter}
            message={rateLimitState.message}
            onRetry={rateLimitState.onRetry}
            onClose={handleCloseRateLimit}
          />
        </div>
      )}
    </>
  );
}
