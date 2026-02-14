'use client';

import { useState, useEffect } from 'react';
import { getNetworkQueue } from '@/utils/network-queue';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(true);
  const [queueSize, setQueueSize] = useState(0);

  useEffect(() => {
    // Initialize network queue with callbacks
    const queue = getNetworkQueue({
      onQueueChange: (size) => {
        setQueueSize(size);
      },
    });

    // Set initial state
    setIsOnline(queue.isNetworkOnline());
    setQueueSize(queue.getQueueSize());

    // Listen for online/offline events
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Don't show anything if online and queue is empty
  if (isOnline && queueSize === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {!isOnline ? (
        <div className="bg-red-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3">
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M18.364 5.636a9 9 0 010 12.728m0 0l-2.829-2.829m2.829 2.829L21 21M15.536 8.464a5 5 0 010 7.072m0 0l-2.829-2.829m-4.243 2.829a4.978 4.978 0 01-1.414-2.83m-1.414 5.658a9 9 0 01-2.167-9.238m7.824 2.167a1 1 0 111.414 1.414m-1.414-1.414L3 3m8.293 8.293l1.414 1.414"
            />
          </svg>
          <div>
            <div className="font-medium">You&apos;re offline</div>
            {queueSize > 0 && (
              <div className="text-sm opacity-90">
                {queueSize} {queueSize === 1 ? 'change' : 'changes'} queued
              </div>
            )}
          </div>
        </div>
      ) : queueSize > 0 ? (
        <div className="bg-blue-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3">
          <svg
            className="w-5 h-5 animate-spin"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          <div>
            <div className="font-medium">Syncing changes...</div>
            <div className="text-sm opacity-90">
              {queueSize} {queueSize === 1 ? 'operation' : 'operations'} pending
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
