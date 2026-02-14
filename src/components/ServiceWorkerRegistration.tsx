'use client';

import { useEffect } from 'react';
import { registerServiceWorker, showUpdateNotification } from '@/utils/service-worker';

/**
 * Service Worker Registration Component
 * Registers the service worker and handles updates
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    // Only run in browser
    if (typeof window === 'undefined') {
      return;
    }

    // Register service worker
    registerServiceWorker({
      onUpdate: (registration) => {
        console.log('New service worker available');
        showUpdateNotification(() => {
          // Skip waiting and reload
          if (registration.waiting) {
            registration.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
        });
      },
      onSuccess: (registration) => {
        console.log('Service worker registered successfully');
      },
      onError: (error) => {
        console.error('Service worker registration failed:', error);
      },
    });

    // Listen for controller change (new service worker activated)
    navigator.serviceWorker?.addEventListener('controllerchange', () => {
      console.log('Service worker controller changed');
    });
  }, []);

  return null;
}
