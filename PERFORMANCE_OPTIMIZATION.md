# Performance Optimization Guide

This document describes the performance optimizations implemented in the AI-Powered Content Studio.

## Overview

The application has been optimized for performance across multiple dimensions:
- API call optimization with request batching and caching
- Frontend performance with code splitting and lazy loading
- Database query optimization with strategic indexes
- Service worker for offline support and caching
- Image optimization and compression

## API Call Optimizations

### Request Batching

**Location**: `src/utils/request-batching.ts`

The `RequestBatcher` utility batches multiple API requests together to reduce network overhead:

```typescript
import { RequestBatcher } from '@/utils/request-batching';

const batcher = new RequestBatcher({
  maxBatchSize: 10,
  maxWaitTime: 50, // milliseconds
});

// Add requests to the batch
const result = await batcher.add('request-id', () => fetchData());
```

**Benefits**:
- Reduces number of HTTP requests
- Improves network efficiency
- Reduces server load

### Response Caching

**Location**: `src/utils/cache-manager.ts`

The `CacheManager` provides centralized caching with TTL support:

```typescript
import { CacheManager } from '@/utils/cache-manager';

const cache = new CacheManager({
  defaultTTL: 3600000, // 1 hour
  maxSize: 1000,
  maxMemory: 50 * 1024 * 1024, // 50MB
});

// Get or set with lazy loading
const data = await cache.getOrSet('key', async () => {
  return await fetchData();
}, 300000); // 5 minutes TTL
```

**Features**:
- Automatic TTL expiration
- Memory management with size limits
- Pattern-based cache invalidation
- LRU eviction strategy

### Analytics Service Optimization

**Location**: `src/services/analytics.service.ts`

The analytics service has been optimized with:
- Request batching for metrics collection
- Response caching for frequently accessed metrics
- Batch inserts for storing metrics (chunks of 100)
- Parallel metrics collection from multiple platforms

## Database Optimizations

### Indexes

**Location**: `supabase/schema.sql`

Strategic indexes have been added to improve query performance:

```sql
-- Drafts
CREATE INDEX idx_drafts_user_updated ON drafts(user_id, updated_at DESC);

-- Scheduled Content
CREATE INDEX idx_scheduled_content_user_status ON scheduled_content(user_id, status);
CREATE INDEX idx_scheduled_content_user_publish_time ON scheduled_content(user_id, publish_time);
CREATE INDEX idx_scheduled_content_status_publish_time ON scheduled_content(status, publish_time) WHERE status = 'pending';

-- Analytics
CREATE INDEX idx_analytics_user_collected ON analytics(user_id, collected_at DESC);
CREATE INDEX idx_analytics_content_platform ON analytics(content_id, platform);
CREATE INDEX idx_analytics_user_platform_collected ON analytics(user_id, platform, collected_at DESC);
CREATE INDEX idx_analytics_metric_type ON analytics(metric_type);
```

**Benefits**:
- Faster query execution for common access patterns
- Reduced database load
- Improved response times for dashboard and analytics

## Frontend Performance Optimizations

### Code Splitting and Lazy Loading

**Location**: `src/utils/lazy-load.tsx`

Components can be lazy loaded to reduce initial bundle size:

```typescript
import { lazyLoad, createLazyComponent } from '@/utils/lazy-load';

// Simple lazy loading
const LazyComponent = lazyLoad(() => import('./MyComponent'));

// With preload capability
const LazyComponent = createLazyComponent(
  () => import('./MyComponent'),
  <LoadingSpinner />
);

// Preload on hover
LazyComponent.preload();
```

### Next.js Configuration

**Location**: `next.config.js`

Optimizations include:
- Image optimization with AVIF and WebP formats
- Code splitting with strategic chunk boundaries
- Compression enabled
- SWC minification
- Optimized CSS and package imports
- Cache headers for static assets

### Bundle Optimization

The webpack configuration splits code into optimized chunks:
- **vendor**: All node_modules
- **common**: Shared code across pages
- **react**: React and React DOM
- **supabase**: Supabase client libraries

**Analyze Bundle**:
```bash
ANALYZE=true npm run build
```

## Service Worker and Offline Support

### Service Worker

**Location**: `public/sw.js`

The service worker provides:
- Offline page support
- Cache-first strategy for static assets
- Network-first strategy for API calls and navigation
- Background sync for queued requests
- Push notification support (future)

### Registration

**Location**: `src/utils/service-worker.ts`

The service worker is automatically registered in production:

```typescript
import { registerServiceWorker } from '@/utils/service-worker';

registerServiceWorker({
  onUpdate: (registration) => {
    // Show update notification
  },
  onSuccess: (registration) => {
    // Service worker registered
  },
});
```

### PWA Manifest

**Location**: `public/manifest.json`

The app can be installed as a Progressive Web App with:
- Standalone display mode
- App shortcuts for quick actions
- Custom icons and theme colors

## Image Optimization

### Image Utilities

**Location**: `src/utils/image-optimization.ts`

Utilities for optimizing images:

```typescript
import { 
  getOptimizedImageUrl, 
  compressImage,
  calculateOptimalDimensions 
} from '@/utils/image-optimization';

// Get optimized URL
const url = getOptimizedImageUrl(originalUrl, {
  width: 800,
  quality: 75,
  format: 'webp',
});

// Compress image file
const compressed = await compressImage(file, 1, 1920);

// Calculate dimensions
const { width, height } = calculateOptimalDimensions(
  originalWidth,
  originalHeight,
  maxWidth,
  maxHeight
);
```

**Features**:
- Automatic format selection (AVIF, WebP, JPEG)
- Responsive image generation
- Client-side compression
- Blur placeholder generation

## Performance Monitoring

### Performance Monitor

**Location**: `src/utils/performance-monitor.ts`

Track and report performance metrics:

```typescript
import { performanceMonitor } from '@/utils/performance-monitor';

// Mark custom metrics
performanceMonitor.mark('operation-start');
// ... do work
performanceMonitor.mark('operation-end');
performanceMonitor.measure('operation', 'operation-start', 'operation-end');

// Get metrics
const metrics = performanceMonitor.getMetrics();
console.log(metrics); // { fcp, lcp, fid, cls, ttfb, tti }

// Generate report
console.log(performanceMonitor.generateReport());
```

**Tracked Metrics**:
- **FCP**: First Contentful Paint
- **LCP**: Largest Contentful Paint
- **FID**: First Input Delay
- **CLS**: Cumulative Layout Shift
- **TTFB**: Time to First Byte
- **TTI**: Time to Interactive

## Best Practices

### API Calls

1. **Use caching** for frequently accessed data
2. **Batch requests** when fetching multiple resources
3. **Implement retry logic** with exponential backoff
4. **Set appropriate TTLs** based on data freshness requirements

### Frontend

1. **Lazy load** non-critical components
2. **Preload** critical resources on hover/interaction
3. **Use Next.js Image** component for automatic optimization
4. **Implement skeleton loaders** for better perceived performance
5. **Code split** large dependencies

### Database

1. **Use indexes** for frequently queried columns
2. **Batch inserts** for multiple records
3. **Limit query results** with pagination
4. **Use appropriate data types** to minimize storage

### Images

1. **Compress images** before upload
2. **Use responsive images** with srcset
3. **Lazy load** images below the fold
4. **Use modern formats** (AVIF, WebP) with fallbacks

## Performance Targets

### Core Web Vitals

- **LCP**: < 2.5s (Good)
- **FID**: < 100ms (Good)
- **CLS**: < 0.1 (Good)

### Additional Metrics

- **TTFB**: < 600ms
- **TTI**: < 3.8s
- **Bundle Size**: < 200KB (initial)

## Monitoring

### Development

Use the performance monitor to track metrics during development:

```typescript
// In development, metrics are logged to console
performanceMonitor.generateReport();
```

### Production

Extend the performance monitor to send metrics to your analytics service:

```typescript
// In src/utils/performance-monitor.ts
private reportMetric(name: string, value: number): void {
  // Send to Google Analytics, Sentry, etc.
  gtag('event', 'performance', {
    metric_name: name,
    metric_value: value,
  });
}
```

## Testing Performance

### Lighthouse

Run Lighthouse audits regularly:

```bash
npm run build
npm start
# Open Chrome DevTools > Lighthouse > Run audit
```

### Bundle Analysis

Analyze bundle size:

```bash
ANALYZE=true npm run build
```

### Network Throttling

Test with throttled network in Chrome DevTools:
- Network tab > Throttling > Slow 3G
- Verify offline functionality

## Future Optimizations

Potential areas for further optimization:

1. **Server-Side Rendering**: Implement SSR for critical pages
2. **Edge Caching**: Use CDN for static assets
3. **Database Connection Pooling**: Optimize database connections
4. **GraphQL**: Consider GraphQL for more efficient data fetching
5. **Web Workers**: Offload heavy computations to web workers
6. **HTTP/2 Server Push**: Push critical resources
7. **Resource Hints**: Add preconnect, prefetch, preload hints

## Conclusion

These optimizations significantly improve the application's performance, user experience, and scalability. Continue monitoring performance metrics and iterate on optimizations as the application grows.
