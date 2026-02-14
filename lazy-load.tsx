/**
 * Lazy Loading Utilities
 * Provides utilities for code splitting and lazy loading components
 */

import { lazy, Suspense, ComponentType } from 'react';
import { LoadingSpinner } from '@/components/LoadingSpinner';

/**
 * Lazy load a component with a loading fallback
 */
export function lazyLoad<T extends ComponentType<any>>(
  importFunc: () => Promise<{ default: T }>,
  fallback?: React.ReactNode
) {
  const LazyComponent = lazy(importFunc);

  const LazyWrapper = (props: React.ComponentProps<T>) => (
    <Suspense fallback={fallback || <LoadingSpinner />}>
      <LazyComponent {...props} />
    </Suspense>
  );

  LazyWrapper.displayName = 'LazyWrapper';

  return LazyWrapper;
}

/**
 * Preload a lazy component
 */
export function preloadComponent<T extends ComponentType<any>>(
  importFunc: () => Promise<{ default: T }>
): void {
  importFunc();
}

/**
 * Create a lazy component with preload capability
 */
export function createLazyComponent<T extends ComponentType<any>>(
  importFunc: () => Promise<{ default: T }>,
  fallback?: React.ReactNode
) {
  const LazyComponent = lazy(importFunc);

  const Component = (props: React.ComponentProps<T>) => (
    <Suspense fallback={fallback || <LoadingSpinner />}>
      <LazyComponent {...props} />
    </Suspense>
  );

  Component.displayName = 'LazyComponent';
  Component.preload = () => preloadComponent(importFunc);

  return Component;
}

/**
 * Intersection Observer based lazy loading
 */
export function useLazyLoadOnView(
  ref: React.RefObject<HTMLElement>,
  onVisible: () => void,
  options?: IntersectionObserverInit
): (() => void) | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          onVisible();
          observer.disconnect();
        }
      });
    },
    {
      rootMargin: '50px',
      threshold: 0.01,
      ...options,
    }
  );

  if (ref.current) {
    observer.observe(ref.current);
  }

  return () => {
    observer.disconnect();
  };
}

/**
 * Prefetch route on hover
 */
export function prefetchOnHover(href: string): {
  onMouseEnter: () => void;
  onTouchStart: () => void;
} {
  const prefetch = () => {
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      requestIdleCallback(() => {
        const link = document.createElement('link');
        link.rel = 'prefetch';
        link.href = href;
        document.head.appendChild(link);
      });
    }
  };

  return {
    onMouseEnter: prefetch,
    onTouchStart: prefetch,
  };
}

/**
 * Dynamic import with retry
 */
export async function dynamicImportWithRetry<T>(
  importFunc: () => Promise<T>,
  retries: number = 3,
  delay: number = 1000
): Promise<T> {
  try {
    return await importFunc();
  } catch (error) {
    if (retries > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      return dynamicImportWithRetry(importFunc, retries - 1, delay * 2);
    }
    throw error;
  }
}
