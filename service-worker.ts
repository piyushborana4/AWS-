/**
 * Service Worker Registration Utility
 */

export interface ServiceWorkerConfig {
  onUpdate?: (registration: ServiceWorkerRegistration) => void;
  onSuccess?: (registration: ServiceWorkerRegistration) => void;
  onError?: (error: Error) => void;
}

/**
 * Register service worker
 */
export async function registerServiceWorker(config?: ServiceWorkerConfig): Promise<void> {
  // Only register in production and if service workers are supported
  if (
    process.env.NODE_ENV !== 'production' ||
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    });

    // Check for updates
    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      
      if (!newWorker) {
        return;
      }

      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          // New service worker available
          if (config?.onUpdate) {
            config.onUpdate(registration);
          }
        }
      });
    });

    // Service worker registered successfully
    if (config?.onSuccess) {
      config.onSuccess(registration);
    }

    // Check for updates periodically
    setInterval(() => {
      registration.update();
    }, 60000); // Check every minute
  } catch (error) {
    if (config?.onError) {
      config.onError(error as Error);
    }
    console.error('Service worker registration failed:', error);
  }
}

/**
 * Unregister service worker
 */
export async function unregisterServiceWorker(): Promise<boolean> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return false;
  }

  try {
    const registration = await navigator.serviceWorker.ready;
    return await registration.unregister();
  } catch (error) {
    console.error('Service worker unregistration failed:', error);
    return false;
  }
}

/**
 * Check if service worker is supported
 */
export function isServiceWorkerSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator;
}

/**
 * Get service worker registration
 */
export async function getServiceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!isServiceWorkerSupported()) {
    return null;
  }

  try {
    return await navigator.serviceWorker.ready;
  } catch (error) {
    console.error('Failed to get service worker registration:', error);
    return null;
  }
}

/**
 * Request background sync
 */
export async function requestBackgroundSync(tag: string): Promise<void> {
  const registration = await getServiceWorkerRegistration();
  
  if (!registration || !('sync' in registration)) {
    console.warn('Background sync not supported');
    return;
  }

  try {
    await (registration as any).sync.register(tag);
  } catch (error) {
    console.error('Background sync registration failed:', error);
  }
}

/**
 * Show update notification
 */
export function showUpdateNotification(onUpdate: () => void): void {
  if (typeof window === 'undefined') {
    return;
  }

  const notification = document.createElement('div');
  notification.style.cssText = `
    position: fixed;
    bottom: 20px;
    right: 20px;
    background: #1f2937;
    color: white;
    padding: 16px 24px;
    border-radius: 8px;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
    z-index: 10000;
    display: flex;
    align-items: center;
    gap: 16px;
    max-width: 400px;
  `;

  notification.innerHTML = `
    <div style="flex: 1;">
      <div style="font-weight: 600; margin-bottom: 4px;">Update Available</div>
      <div style="font-size: 14px; opacity: 0.9;">A new version is available. Refresh to update.</div>
    </div>
    <button id="sw-update-btn" style="
      background: #667eea;
      color: white;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      cursor: pointer;
      font-weight: 600;
      white-space: nowrap;
    ">
      Refresh
    </button>
    <button id="sw-dismiss-btn" style="
      background: transparent;
      color: white;
      border: none;
      padding: 8px;
      cursor: pointer;
      opacity: 0.7;
      font-size: 20px;
      line-height: 1;
    ">
      ×
    </button>
  `;

  document.body.appendChild(notification);

  // Handle refresh button
  const updateBtn = document.getElementById('sw-update-btn');
  if (updateBtn) {
    updateBtn.addEventListener('click', () => {
      onUpdate();
      window.location.reload();
    });
  }

  // Handle dismiss button
  const dismissBtn = document.getElementById('sw-dismiss-btn');
  if (dismissBtn) {
    dismissBtn.addEventListener('click', () => {
      notification.remove();
    });
  }
}
