# Deployment Guide

This guide covers deploying the AI-Powered Content Studio to production, including environment setup, CI/CD configuration, database setup, and monitoring.

## Table of Contents

1. [Pre-Deployment Checklist](#pre-deployment-checklist)
2. [Production Environment Setup](#production-environment-setup)
3. [Supabase Production Configuration](#supabase-production-configuration)
4. [Deployment Platforms](#deployment-platforms)
5. [CI/CD Pipeline](#cicd-pipeline)
6. [Monitoring and Error Tracking](#monitoring-and-error-tracking)
7. [Performance Optimization](#performance-optimization)
8. [Security Hardening](#security-hardening)
9. [Backup and Recovery](#backup-and-recovery)
10. [Post-Deployment](#post-deployment)

---

## Pre-Deployment Checklist

Before deploying to production, ensure:

### Code Quality
- [ ] All tests pass (`npm test`)
- [ ] No TypeScript errors (`npx tsc --noEmit`)
- [ ] No ESLint errors (`npm run lint`)
- [ ] Build succeeds (`npm run build`)
- [ ] Property-based tests run successfully (100+ iterations)

### Environment Configuration
- [ ] Production environment variables configured
- [ ] API keys for production obtained
- [ ] OAuth redirect URLs updated for production domain
- [ ] Database schema applied to production Supabase instance
- [ ] Row Level Security (RLS) policies verified

### API Integrations
- [ ] Google Generative AI production key obtained
- [ ] Hugging Face production token obtained
- [ ] Unsplash production access key obtained (5,000 req/hour)
- [ ] Twitter API production credentials configured
- [ ] Meta API production app created and approved
- [ ] YouTube API production credentials configured

### Security
- [ ] Secrets not committed to version control
- [ ] HTTPS configured for production domain
- [ ] CORS policies configured
- [ ] Rate limiting implemented
- [ ] Input validation in place

### Documentation
- [ ] README updated with production setup
- [ ] API documentation complete
- [ ] User guide finalized
- [ ] Deployment runbook created

---

## Production Environment Setup

### 1. Environment Variables

Create a `.env.production` file (never commit this):

```env
# Application
NODE_ENV=production
NEXT_PUBLIC_APP_URL=https://your-production-domain.com

# Supabase Production
NEXT_PUBLIC_SUPABASE_URL=https://your-prod-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-production-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# AI Services - Production Keys
GOOGLE_GENERATIVE_AI_API_KEY=your-production-google-key
HUGGING_FACE_API_KEY=your-production-hf-key

# Image Service - Production
UNSPLASH_ACCESS_KEY=your-production-unsplash-key

# Social Media APIs - Production
TWITTER_CLIENT_ID=your-production-twitter-id
TWITTER_CLIENT_SECRET=your-production-twitter-secret
META_APP_ID=your-production-meta-id
META_APP_SECRET=your-production-meta-secret
YOUTUBE_CLIENT_ID=your-production-youtube-id
YOUTUBE_CLIENT_SECRET=your-production-youtube-secret

# Monitoring (Optional)
SENTRY_DSN=your-sentry-dsn
SENTRY_AUTH_TOKEN=your-sentry-auth-token

# Analytics (Optional)
NEXT_PUBLIC_GA_MEASUREMENT_ID=your-google-analytics-id
```

### 2. OAuth Redirect URLs

Update OAuth redirect URLs in each platform's developer console:

**Twitter**:
- Callback URL: `https://your-domain.com/api/oauth/callback/twitter`

**Meta**:
- Redirect URI: `https://your-domain.com/api/oauth/callback/meta`

**YouTube**:
- Authorized redirect URI: `https://your-domain.com/api/oauth/callback/youtube`

### 3. Domain Configuration

- Purchase and configure domain
- Set up DNS records
- Configure SSL/TLS certificate
- Set up CDN (optional but recommended)

---

## Supabase Production Configuration

### 1. Create Production Project

1. Go to https://supabase.com
2. Create a new project for production
3. Choose appropriate region (closest to users)
4. Use strong database password
5. Wait for provisioning

### 2. Apply Database Schema

1. Navigate to SQL Editor in Supabase dashboard
2. Copy contents of `supabase/schema.sql`
3. Execute the SQL
4. Verify all tables created:
   - profiles
   - drafts
   - scheduled_content
   - analytics
   - platform_connections

### 3. Configure Row Level Security

Verify RLS policies are active:

```sql
-- Check RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';

-- All tables should have rowsecurity = true
```

### 4. Set Up Database Backups

1. Go to Database → Backups in Supabase dashboard
2. Enable automatic daily backups
3. Configure backup retention (7-30 days recommended)
4. Test backup restoration process

### 5. Configure Storage

1. Go to Storage in Supabase dashboard
2. Create buckets:
   - `avatars` - User profile pictures
   - `media` - Content images and videos
3. Set up storage policies:

```sql
-- Allow users to upload their own avatars
CREATE POLICY "Users can upload own avatar"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Allow users to read their own avatars
CREATE POLICY "Users can read own avatar"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
```

### 6. Configure Auth Settings

1. Go to Authentication → Settings
2. Configure:
   - Site URL: `https://your-domain.com`
   - Redirect URLs: Add production URLs
   - Email templates: Customize for your brand
   - JWT expiry: 3600 seconds (1 hour)
   - Refresh token rotation: Enabled

### 7. Set Up Realtime

1. Go to Database → Replication
2. Enable realtime for tables:
   - drafts
   - scheduled_content
   - analytics
3. Configure realtime policies

### 8. Database Optimization

```sql
-- Create indexes for common queries
CREATE INDEX IF NOT EXISTS idx_drafts_user_updated 
ON drafts(user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_scheduled_publish_time 
ON scheduled_content(publish_time) 
WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_analytics_user_collected 
ON analytics(user_id, collected_at DESC);

-- Analyze tables for query optimization
ANALYZE drafts;
ANALYZE scheduled_content;
ANALYZE analytics;
ANALYZE platform_connections;
```

---

## Deployment Platforms

### Option 1: Vercel (Recommended for Next.js)

#### Setup

1. **Install Vercel CLI**:
```bash
npm install -g vercel
```

2. **Login**:
```bash
vercel login
```

3. **Configure Project**:
```bash
vercel
```

4. **Set Environment Variables**:
```bash
# Set each variable
vercel env add NEXT_PUBLIC_SUPABASE_URL production
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
vercel env add GOOGLE_GENERATIVE_AI_API_KEY production
# ... repeat for all variables
```

Or use Vercel dashboard:
- Go to project settings
- Navigate to Environment Variables
- Add all production variables

5. **Deploy**:
```bash
vercel --prod
```

#### Vercel Configuration

Create `vercel.json`:

```json
{
  "buildCommand": "npm run build",
  "devCommand": "npm run dev",
  "installCommand": "npm install",
  "framework": "nextjs",
  "regions": ["iad1"],
  "env": {
    "NODE_ENV": "production"
  },
  "headers": [
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "X-XSS-Protection",
          "value": "1; mode=block"
        }
      ]
    }
  ]
}
```

### Option 2: Netlify

1. **Install Netlify CLI**:
```bash
npm install -g netlify-cli
```

2. **Login**:
```bash
netlify login
```

3. **Initialize**:
```bash
netlify init
```

4. **Configure Build**:

Create `netlify.toml`:

```toml
[build]
  command = "npm run build"
  publish = ".next"

[build.environment]
  NODE_VERSION = "18"

[[plugins]]
  package = "@netlify/plugin-nextjs"
```

5. **Deploy**:
```bash
netlify deploy --prod
```

### Option 3: Docker + Cloud Platform

#### Dockerfile

```dockerfile
FROM node:18-alpine AS base

# Install dependencies only when needed
FROM base AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# Rebuild the source code only when needed
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED 1

RUN npm run build

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT 3000

CMD ["node", "server.js"]
```

#### Build and Deploy

```bash
# Build image
docker build -t ai-content-studio .

# Run locally to test
docker run -p 3000:3000 --env-file .env.production ai-content-studio

# Push to registry
docker tag ai-content-studio your-registry/ai-content-studio:latest
docker push your-registry/ai-content-studio:latest

# Deploy to cloud platform (AWS ECS, Google Cloud Run, etc.)
```

---

## CI/CD Pipeline

### GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Production

on:
  push:
    branches:
      - main

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run linter
        run: npm run lint
      
      - name: Run type check
        run: npx tsc --noEmit
      
      - name: Run tests
        run: npm test
        env:
          NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}
      
      - name: Build
        run: npm run build
        env:
          NEXT_PUBLIC_SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          NEXT_PUBLIC_SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}

  deploy:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v3
      
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: '--prod'
```

### Required GitHub Secrets

Add these secrets in GitHub repository settings:

- `VERCEL_TOKEN`: Vercel authentication token
- `VERCEL_ORG_ID`: Vercel organization ID
- `VERCEL_PROJECT_ID`: Vercel project ID
- `SUPABASE_URL`: Production Supabase URL
- `SUPABASE_ANON_KEY`: Production Supabase anon key
- All other API keys as needed

---

## Monitoring and Error Tracking

### 1. Sentry Integration

#### Install Sentry

```bash
npm install @sentry/nextjs
```

#### Configure Sentry

Create `sentry.client.config.js`:

```javascript
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 1.0,
  beforeSend(event, hint) {
    // Filter out sensitive data
    if (event.request) {
      delete event.request.cookies;
      delete event.request.headers;
    }
    return event;
  },
});
```

Create `sentry.server.config.js`:

```javascript
import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 1.0,
});
```

### 2. Application Monitoring

#### Health Check Endpoint

Create `src/app/api/health/route.ts`:

```typescript
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET() {
  const checks = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    services: {
      database: 'unknown',
      api: 'healthy',
    },
  };

  try {
    // Check database connection
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    
    const { error } = await supabase.from('profiles').select('count').limit(1);
    checks.services.database = error ? 'unhealthy' : 'healthy';
    
    if (error) {
      checks.status = 'degraded';
    }
  } catch (error) {
    checks.services.database = 'unhealthy';
    checks.status = 'unhealthy';
  }

  const statusCode = checks.status === 'healthy' ? 200 : 503;
  return NextResponse.json(checks, { status: statusCode });
}
```

### 3. Logging

#### Structured Logging

Create `src/utils/logger.ts`:

```typescript
type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context?: Record<string, any>;
}

class Logger {
  private log(level: LogLevel, message: string, context?: Record<string, any>) {
    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      context,
    };

    if (process.env.NODE_ENV === 'production') {
      // Send to logging service (e.g., CloudWatch, Datadog)
      console.log(JSON.stringify(entry));
    } else {
      console[level](message, context);
    }
  }

  debug(message: string, context?: Record<string, any>) {
    this.log('debug', message, context);
  }

  info(message: string, context?: Record<string, any>) {
    this.log('info', message, context);
  }

  warn(message: string, context?: Record<string, any>) {
    this.log('warn', message, context);
  }

  error(message: string, context?: Record<string, any>) {
    this.log('error', message, context);
  }
}

export const logger = new Logger();
```

### 4. Performance Monitoring

#### Web Vitals

Create `src/app/layout.tsx` (add to existing):

```typescript
'use client';

import { useReportWebVitals } from 'next/web-vitals';

export function WebVitals() {
  useReportWebVitals((metric) => {
    // Send to analytics service
    if (process.env.NODE_ENV === 'production') {
      fetch('/api/analytics/vitals', {
        method: 'POST',
        body: JSON.stringify(metric),
      });
    }
  });

  return null;
}
```

---

## Performance Optimization

### 1. Next.js Configuration

Update `next.config.js`:

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  
  // Image optimization
  images: {
    domains: ['images.unsplash.com', 'your-supabase-project.supabase.co'],
    formats: ['image/avif', 'image/webp'],
  },
  
  // Compression
  compress: true,
  
  // Production optimizations
  productionBrowserSourceMaps: false,
  
  // Headers for security and caching
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
        ],
      },
      {
        source: '/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
```

### 2. Database Optimization

```sql
-- Add indexes for common queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_drafts_user_updated 
ON drafts(user_id, updated_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_scheduled_status_time 
ON scheduled_content(status, publish_time) 
WHERE status = 'pending';

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_analytics_user_platform_time 
ON analytics(user_id, platform, collected_at DESC);

-- Vacuum and analyze
VACUUM ANALYZE drafts;
VACUUM ANALYZE scheduled_content;
VACUUM ANALYZE analytics;
```

### 3. CDN Configuration

- Enable CDN for static assets
- Configure cache headers
- Use edge caching for API responses where appropriate
- Implement stale-while-revalidate strategy

---

## Security Hardening

### 1. Environment Variables

- Never commit `.env` files
- Use secrets management service (AWS Secrets Manager, Vault)
- Rotate API keys regularly
- Use different keys for dev/staging/production

### 2. Rate Limiting

Create `src/middleware.ts`:

```typescript
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const rateLimit = new Map<string, { count: number; resetTime: number }>();

export function middleware(request: NextRequest) {
  const ip = request.ip ?? 'unknown';
  const now = Date.now();
  const windowMs = 60000; // 1 minute
  const maxRequests = 100;

  const record = rateLimit.get(ip);

  if (!record || now > record.resetTime) {
    rateLimit.set(ip, { count: 1, resetTime: now + windowMs });
    return NextResponse.next();
  }

  if (record.count >= maxRequests) {
    return new NextResponse('Too Many Requests', { status: 429 });
  }

  record.count++;
  return NextResponse.next();
}

export const config = {
  matcher: '/api/:path*',
};
```

### 3. Content Security Policy

Add to `next.config.js`:

```javascript
async headers() {
  return [
    {
      source: '/:path*',
      headers: [
        {
          key: 'Content-Security-Policy',
          value: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: https:",
            "font-src 'self' data:",
            "connect-src 'self' https://*.supabase.co https://api.openai.com",
          ].join('; '),
        },
      ],
    },
  ];
},
```

---

## Backup and Recovery

### 1. Database Backups

- Automated daily backups via Supabase
- Manual backups before major changes
- Test restoration process monthly
- Store backups in multiple regions

### 2. Disaster Recovery Plan

1. **Database Failure**:
   - Restore from latest Supabase backup
   - Verify data integrity
   - Update DNS if needed

2. **Application Failure**:
   - Rollback to previous deployment
   - Check logs for root cause
   - Fix and redeploy

3. **API Service Outage**:
   - Enable graceful degradation
   - Show cached data
   - Queue operations for retry

### 3. Backup Script

```bash
#!/bin/bash
# backup.sh - Manual backup script

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="./backups"

mkdir -p $BACKUP_DIR

# Backup environment variables (encrypted)
gpg --encrypt --recipient your@email.com .env.production > $BACKUP_DIR/env_$DATE.gpg

# Backup database (via Supabase CLI)
supabase db dump -f $BACKUP_DIR/database_$DATE.sql

# Compress
tar -czf $BACKUP_DIR/backup_$DATE.tar.gz $BACKUP_DIR/*_$DATE.*

# Upload to S3 or similar
# aws s3 cp $BACKUP_DIR/backup_$DATE.tar.gz s3://your-backup-bucket/

echo "Backup completed: backup_$DATE.tar.gz"
```

---

## Post-Deployment

### 1. Smoke Tests

Run these tests after deployment:

```bash
# Health check
curl https://your-domain.com/api/health

# Test authentication
# - Sign up new user
# - Log in
# - Access protected routes

# Test core features
# - Create draft
# - Schedule content
# - Connect platform
# - View analytics
```

### 2. Monitoring Setup

- Set up uptime monitoring (UptimeRobot, Pingdom)
- Configure alerts for:
  - Application downtime
  - High error rates
  - Slow response times
  - Database connection issues
  - API rate limit warnings

### 3. Performance Baseline

- Run Lighthouse audit
- Measure Core Web Vitals
- Test load times from different regions
- Benchmark API response times

### 4. Documentation Updates

- Update README with production URL
- Document deployment process
- Create runbook for common issues
- Update API documentation

---

## Rollback Procedure

If deployment fails:

1. **Immediate Rollback**:
```bash
# Vercel
vercel rollback

# Or redeploy previous version
git revert HEAD
git push origin main
```

2. **Database Rollback** (if schema changed):
```sql
-- Restore from backup
-- Run migration rollback scripts
```

3. **Verify Rollback**:
- Check health endpoint
- Test critical user flows
- Monitor error rates

---

## Maintenance

### Regular Tasks

**Daily**:
- Monitor error logs
- Check API usage and quotas
- Review performance metrics

**Weekly**:
- Review and address user feedback
- Check for security updates
- Analyze usage patterns

**Monthly**:
- Update dependencies
- Review and optimize database
- Test backup restoration
- Security audit

**Quarterly**:
- Rotate API keys
- Review and update documentation
- Performance optimization review
- Disaster recovery drill

---

## Support

For deployment issues:
- Check deployment logs
- Review error tracking (Sentry)
- Consult platform documentation
- Contact platform support if needed

---

## Conclusion

Following this deployment guide ensures a secure, performant, and reliable production deployment of the AI-Powered Content Studio. Regular monitoring and maintenance will keep the application running smoothly.

For questions or issues, refer to the main README or contact the development team.
