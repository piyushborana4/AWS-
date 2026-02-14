/**
 * Performance Monitoring Utility
 * Tracks and reports performance metrics
 */

export interface PerformanceMetrics {
  fcp?: number; // First Contentful Paint
  lcp?: number; // Largest Contentful Paint
  fid?: number; // First Input Delay
  cls?: number; // Cumulative Layout Shift
  ttfb?: number; // Time to First Byte
  tti?: number; // Time to Interactive
}

export interface CustomMetric {
  name: string;
  value: number;
  timestamp: number;
}

class PerformanceMonitor {
  private metrics: PerformanceMetrics = {};
  private customMetrics: CustomMetric[] = [];
  private observers: PerformanceObserver[] = [];

  constructor() {
    if (typeof window === 'undefined') {
      return;
    }

    this.initializeObservers();
  }

  /**
   * Initialize performance observers
   */
  private initializeObservers(): void {
    // Observe paint metrics (FCP, LCP)
    if ('PerformanceObserver' in window) {
      try {
        // First Contentful Paint
        const paintObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.name === 'first-contentful-paint') {
              this.metrics.fcp = entry.startTime;
              this.reportMetric('FCP', entry.startTime);
            }
          }
        });
        paintObserver.observe({ entryTypes: ['paint'] });
        this.observers.push(paintObserver);

        // Largest Contentful Paint
        const lcpObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const lastEntry = entries[entries.length - 1] as any;
          this.metrics.lcp = lastEntry.renderTime || lastEntry.loadTime;
          if (this.metrics.lcp !== undefined) {
            this.reportMetric('LCP', this.metrics.lcp);
          }
        });
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
        this.observers.push(lcpObserver);

        // First Input Delay
        const fidObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const fidEntry = entry as any;
            this.metrics.fid = fidEntry.processingStart - fidEntry.startTime;
            this.reportMetric('FID', this.metrics.fid);
          }
        });
        fidObserver.observe({ entryTypes: ['first-input'] });
        this.observers.push(fidObserver);

        // Cumulative Layout Shift
        let clsValue = 0;
        const clsObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const layoutShift = entry as any;
            if (!layoutShift.hadRecentInput) {
              clsValue += layoutShift.value;
              this.metrics.cls = clsValue;
            }
          }
          if (this.metrics.cls !== undefined) {
            this.reportMetric('CLS', this.metrics.cls);
          }
        });
        clsObserver.observe({ entryTypes: ['layout-shift'] });
        this.observers.push(clsObserver);

        // Navigation timing (TTFB)
        const navigationObserver = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const navEntry = entry as PerformanceNavigationTiming;
            this.metrics.ttfb = navEntry.responseStart - navEntry.requestStart;
            this.reportMetric('TTFB', this.metrics.ttfb);
          }
        });
        navigationObserver.observe({ entryTypes: ['navigation'] });
        this.observers.push(navigationObserver);
      } catch (error) {
        console.error('Failed to initialize performance observers:', error);
      }
    }

    // Calculate Time to Interactive
    if ('performance' in window && 'timing' in performance) {
      window.addEventListener('load', () => {
        setTimeout(() => {
          const timing = performance.timing;
          this.metrics.tti = timing.domInteractive - timing.navigationStart;
          this.reportMetric('TTI', this.metrics.tti);
        }, 0);
      });
    }
  }

  /**
   * Get all collected metrics
   */
  getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  /**
   * Get custom metrics
   */
  getCustomMetrics(): CustomMetric[] {
    return [...this.customMetrics];
  }

  /**
   * Mark a custom performance metric
   */
  mark(name: string): void {
    if (typeof window === 'undefined' || !('performance' in window)) {
      return;
    }

    performance.mark(name);
  }

  /**
   * Measure time between two marks
   */
  measure(name: string, startMark: string, endMark: string): number | null {
    if (typeof window === 'undefined' || !('performance' in window)) {
      return null;
    }

    try {
      performance.measure(name, startMark, endMark);
      const measure = performance.getEntriesByName(name)[0];
      
      if (measure) {
        const metric: CustomMetric = {
          name,
          value: measure.duration,
          timestamp: Date.now(),
        };
        this.customMetrics.push(metric);
        this.reportMetric(name, measure.duration);
        return measure.duration;
      }
    } catch (error) {
      console.error('Failed to measure performance:', error);
    }

    return null;
  }

  /**
   * Track a custom metric
   */
  trackMetric(name: string, value: number): void {
    const metric: CustomMetric = {
      name,
      value,
      timestamp: Date.now(),
    };
    this.customMetrics.push(metric);
    this.reportMetric(name, value);
  }

  /**
   * Report metric (can be extended to send to analytics service)
   */
  private reportMetric(name: string, value: number): void {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[Performance] ${name}: ${value.toFixed(2)}ms`);
    }

    // TODO: Send to analytics service
    // This could be extended to send metrics to Google Analytics, Sentry, etc.
  }

  /**
   * Get resource timing information
   */
  getResourceTiming(): PerformanceResourceTiming[] {
    if (typeof window === 'undefined' || !('performance' in window)) {
      return [];
    }

    return performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  }

  /**
   * Get slow resources (loading time > threshold)
   */
  getSlowResources(thresholdMs: number = 1000): PerformanceResourceTiming[] {
    return this.getResourceTiming().filter(
      (resource) => resource.duration > thresholdMs
    );
  }

  /**
   * Get memory usage (if available)
   */
  getMemoryUsage(): any {
    if (typeof window === 'undefined') {
      return null;
    }

    const performance = (window as any).performance;
    return performance?.memory || null;
  }

  /**
   * Clear all marks and measures
   */
  clear(): void {
    if (typeof window === 'undefined' || !('performance' in window)) {
      return;
    }

    performance.clearMarks();
    performance.clearMeasures();
    this.customMetrics = [];
  }

  /**
   * Disconnect all observers
   */
  disconnect(): void {
    this.observers.forEach((observer) => observer.disconnect());
    this.observers = [];
  }

  /**
   * Generate performance report
   */
  generateReport(): string {
    const metrics = this.getMetrics();
    const customMetrics = this.getCustomMetrics();
    const slowResources = this.getSlowResources();
    const memory = this.getMemoryUsage();

    let report = '=== Performance Report ===\n\n';

    report += 'Core Web Vitals:\n';
    if (metrics.fcp) report += `  FCP: ${metrics.fcp.toFixed(2)}ms\n`;
    if (metrics.lcp) report += `  LCP: ${metrics.lcp.toFixed(2)}ms\n`;
    if (metrics.fid) report += `  FID: ${metrics.fid.toFixed(2)}ms\n`;
    if (metrics.cls) report += `  CLS: ${metrics.cls.toFixed(4)}\n`;
    if (metrics.ttfb) report += `  TTFB: ${metrics.ttfb.toFixed(2)}ms\n`;
    if (metrics.tti) report += `  TTI: ${metrics.tti.toFixed(2)}ms\n`;

    if (customMetrics.length > 0) {
      report += '\nCustom Metrics:\n';
      customMetrics.forEach((metric) => {
        report += `  ${metric.name}: ${metric.value.toFixed(2)}ms\n`;
      });
    }

    if (slowResources.length > 0) {
      report += '\nSlow Resources (>1s):\n';
      slowResources.forEach((resource) => {
        report += `  ${resource.name}: ${resource.duration.toFixed(2)}ms\n`;
      });
    }

    if (memory) {
      report += '\nMemory Usage:\n';
      report += `  Used: ${(memory.usedJSHeapSize / 1048576).toFixed(2)}MB\n`;
      report += `  Total: ${(memory.totalJSHeapSize / 1048576).toFixed(2)}MB\n`;
      report += `  Limit: ${(memory.jsHeapSizeLimit / 1048576).toFixed(2)}MB\n`;
    }

    return report;
  }
}

// Export singleton instance
export const performanceMonitor = new PerformanceMonitor();

/**
 * Hook for tracking component render performance
 */
export function usePerformanceTracking(componentName: string): (() => void) | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }

  const startMark = `${componentName}-start`;
  const endMark = `${componentName}-end`;

  // Mark start
  performanceMonitor.mark(startMark);

  // Mark end on unmount
  return () => {
    performanceMonitor.mark(endMark);
    performanceMonitor.measure(componentName, startMark, endMark);
  };
}
