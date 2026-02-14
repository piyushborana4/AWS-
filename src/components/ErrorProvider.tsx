'use client';

import { useEffect, useState, ReactNode } from 'react';
import { errorHandler, ErrorType } from '@/services/error-handler.service';
import { ToastContainer, ToastMessage } from './Toast';

interface ErrorProviderProps {
  children: ReactNode;
}

export function ErrorProvider({ children }: ErrorProviderProps) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    // Register the display handler with the error handler service
    errorHandler.setDisplayHandler((message: string, type: ErrorType, retryAfter?: number) => {
      const newToast: ToastMessage = {
        id: `toast-${Date.now()}-${Math.random()}`,
        message,
        type,
        retryAfter,
      };
      
      setToasts((prev) => [...prev, newToast]);
    });
  }, []);

  const handleCloseToast = (id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  return (
    <>
      {children}
      <ToastContainer messages={toasts} onClose={handleCloseToast} />
    </>
  );
}
