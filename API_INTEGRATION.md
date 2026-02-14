# API Integration Requirements

This document details all external API integrations required for the AI-Powered Content Studio, including setup instructions, authentication methods, rate limits, and usage guidelines.

## Overview

The application integrates with the following external services:

1. **Supabase** - Backend infrastructure (database, auth, storage)
2. **Google Generative AI** - Content generation and audience profiling
3. **Hugging Face** - NLP, sentiment analysis, and voice transcription
4. **Unsplash** - Image search and integration
5. **Twitter API v2** - Publishing and analytics
6. **Meta Graph API** - Instagram/Facebook publishing and analytics
7. **YouTube Data API v3** - Video publishing and analytics

## 1. Supabase

### Purpose
- User authentication and session management
- PostgreSQL database for all application data
- Real-time subscriptions for cross-device sync
- File storage for media uploads

### Setup Instructions

1. **Create Project**:
   - Go to https://supabase.com
   - Click "New Project"
   - Choose organization, name, password, and region
   - Wait for provisioning (2-3 minutes)

2. **Get Credentials**:
   - Navigate to Settings → API
   - Copy Project URL: `https://your-project.supabase.co`
   - Copy anon/public key (starts with `eyJ...`)

3. **Configure Environment**:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

4. **Run Database Schema**:
   - Navigate to SQL Editor in Supabase dashboard
   - Execute the SQL from `supabase/schema.sql`

### Authentication
- Uses Supabase Auth with JWT tokens
- Row Level Security (RLS) enforces data access policies
- Session tokens automatically refreshed

### Rate Limits
- Free tier: 50,000 monthly active users
- 500 MB database storage
- 1 GB file storage
- 2 GB bandwidth

### Usage in Application
```typescript
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);
```

### Documentation
- https://supabase.com/docs
- https://supabase.com/docs/guides/auth
- https://supabase.com/docs/guides/database

---

## 2. Google Generative AI (Gemini)

### Purpose
- AI-powered content generation
- Tone and style transformation
- Audience profiling and personalization

### Setup Instructions

1. **Get API Key**:
   - Visit https://makersuite.google.com/app/apikey
   - Sign in with Google account
   - Click "Create API Key"
   - Copy the generated key

2. **Configure Environment**:
   ```env
   GOOGLE_GENERATIVE_AI_API_KEY=your-api-key
   ```

### Authentication
- API key passed in request headers
- No OAuth required

### Rate Limits
- Free tier: 60 requests per minute
- 1,500 requests per day
- Consider implementing request caching to reduce API calls

### Models Used
- `gemini-pro` - Text generation and transformation
- `gemini-pro-vision` - Future: Image analysis

### Usage in Application
```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY!);
const model = genAI.getGenerativeModel({ model: 'gemini-pro' });
```

### Best Practices
- Cache responses for identical prompts
- Implement exponential backoff for rate limit errors
- Use temperature parameter to control creativity (0.0-1.0)
- Set max tokens to control response length

### Error Handling
- `429`: Rate limit exceeded - retry after delay
- `400`: Invalid request - check prompt format
- `500`: Server error - retry with exponential backoff

### Documentation
- https://ai.google.dev/docs
- https://ai.google.dev/tutorials/rest_quickstart

---

## 3. Hugging Face Inference API

### Purpose
- Hashtag generation (KeyBERT)
- Sentiment analysis (BERT)
- Keyword extraction
- Voice-to-text transcription (Whisper)

### Setup Instructions

1. **Create Account**:
   - Sign up at https://huggingface.co

2. **Generate Token**:
   - Go to Settings → Access Tokens
   - Click "New token"
   - Select "Read" permissions
   - Copy the token

3. **Configure Environment**:
   ```env
   HUGGING_FACE_API_KEY=your-token
   ```

### Authentication
- Bearer token in Authorization header
- Format: `Authorization: Bearer YOUR_TOKEN`

### Rate Limits
- Free tier: Varies by model
- Typical: 1,000 requests per day
- Some models have compute time limits

### Models Used
- **Sentiment Analysis**: `distilbert-base-uncased-finetuned-sst-2-english`
- **Keyword Extraction**: `ml6team/keyphrase-extraction-kbir-inspec`
- **Voice Transcription**: `openai/whisper-large-v3`

### Usage in Application
```typescript
const response = await fetch(
  `https://api-inference.huggingface.co/models/${modelId}`,
  {
    headers: {
      Authorization: `Bearer ${process.env.HUGGING_FACE_API_KEY}`,
      'Content-Type': 'application/json',
    },
    method: 'POST',
    body: JSON.stringify({ inputs: text }),
  }
);
```

### Best Practices
- Cache results for repeated analyses
- Use smaller models for faster responses
- Implement retry logic for model loading delays
- Validate input size before sending

### Audio Transcription Specifics
- Supported formats: mp3, wav, m4a, ogg
- Max file size: 25 MB
- Chunk large files for processing
- Response includes transcribed text

### Error Handling
- `503`: Model loading - retry after 20 seconds
- `429`: Rate limit - implement backoff
- `400`: Invalid input - check format and size

### Documentation
- https://huggingface.co/docs/api-inference
- https://huggingface.co/docs/transformers

---

## 4. Unsplash API

### Purpose
- Image search for content enhancement
- High-quality stock photos with attribution

### Setup Instructions

1. **Create Application**:
   - Go to https://unsplash.com/developers
   - Click "Register as a developer"
   - Create a new application
   - Accept API terms

2. **Get Access Key**:
   - Copy the Access Key from your application page
   - Note: Demo applications limited to 50 requests/hour

3. **Configure Environment**:
   ```env
   UNSPLASH_ACCESS_KEY=your-access-key
   ```

### Authentication
- Access key in Authorization header
- Format: `Authorization: Client-ID YOUR_ACCESS_KEY`

### Rate Limits
- Demo: 50 requests per hour
- Production: 5,000 requests per hour (requires approval)

### Usage in Application
```typescript
const response = await fetch(
  `https://api.unsplash.com/search/photos?query=${query}&per_page=20`,
  {
    headers: {
      Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}`,
    },
  }
);
```

### Attribution Requirements
**IMPORTANT**: Unsplash requires attribution for all images:
- Display photographer name
- Link to photographer's Unsplash profile
- Link to Unsplash homepage
- Trigger download endpoint when image is used

### Best Practices
- Implement pagination for search results
- Cache search results to reduce API calls
- Always call download endpoint when image is selected
- Include proper attribution in published content

### Error Handling
- `403`: Rate limit exceeded - wait until reset
- `404`: Image not found
- `401`: Invalid access key

### Documentation
- https://unsplash.com/documentation
- https://unsplash.com/documentation#guidelines--crediting

---

## 5. Twitter API v2

### Purpose
- Publish tweets with text and images
- Retrieve engagement metrics (likes, retweets, replies)

### Setup Instructions

1. **Create Developer Account**:
   - Apply at https://developer.twitter.com/
   - Wait for approval (can take several days)

2. **Create App**:
   - Go to Developer Portal
   - Create a new project and app
   - Enable OAuth 2.0
   - Set callback URL: `https://your-domain.com/api/oauth/callback/twitter`

3. **Get Credentials**:
   - Copy Client ID and Client Secret
   - Generate OAuth 2.0 tokens

4. **Configure Environment**:
   ```env
   TWITTER_CLIENT_ID=your-client-id
   TWITTER_CLIENT_SECRET=your-client-secret
   ```

### Authentication
- OAuth 2.0 with PKCE flow
- User authorizes app to post on their behalf
- Access tokens stored securely in database

### Rate Limits
- Free tier: 1,500 tweets per month
- 50 requests per 15 minutes for metrics
- Essential access: Limited endpoints

### Content Limits
- Text: 280 characters
- Images: Up to 4 per tweet
- Image formats: PNG, JPG, GIF, WEBP
- Max image size: 5 MB

### Usage in Application
```typescript
// Publishing
const response = await fetch('https://api.twitter.com/2/tweets', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ text: content }),
});

// Metrics
const metrics = await fetch(
  `https://api.twitter.com/2/tweets/${tweetId}?tweet.fields=public_metrics`,
  {
    headers: { Authorization: `Bearer ${accessToken}` },
  }
);
```

### Best Practices
- Validate character count before posting
- Handle media uploads separately
- Implement retry logic for rate limits
- Store tweet IDs for metrics retrieval

### Error Handling
- `429`: Rate limit - wait until reset time
- `403`: Forbidden - check permissions
- `401`: Unauthorized - refresh token

### Documentation
- https://developer.twitter.com/en/docs/twitter-api
- https://developer.twitter.com/en/docs/authentication/oauth-2-0

---

## 6. Meta Graph API (Instagram/Facebook)

### Purpose
- Publish posts to Instagram and Facebook
- Retrieve insights and engagement metrics

### Setup Instructions

1. **Create Meta App**:
   - Go to https://developers.facebook.com/
   - Create a new app
   - Add Instagram and Facebook products

2. **Configure OAuth**:
   - Set redirect URI: `https://your-domain.com/api/oauth/callback/meta`
   - Request permissions: `instagram_basic`, `instagram_content_publish`, `pages_read_engagement`, `pages_manage_posts`

3. **Get Credentials**:
   - Copy App ID and App Secret

4. **Configure Environment**:
   ```env
   META_APP_ID=your-app-id
   META_APP_SECRET=your-app-secret
   ```

### Authentication
- OAuth 2.0 flow
- User grants permissions to app
- Long-lived access tokens (60 days)
- Implement token refresh logic

### Rate Limits
- 200 calls per hour per user
- 4,800 calls per day per app
- Varies by endpoint

### Content Limits

**Instagram**:
- Requires at least one image
- Image formats: JPG, PNG
- Max image size: 8 MB
- Caption: 2,200 characters
- Hashtags: Up to 30

**Facebook**:
- Text: 63,206 characters
- Images: Optional
- Max image size: 4 MB

### Usage in Application
```typescript
// Instagram Publishing
const response = await fetch(
  `https://graph.facebook.com/v18.0/${userId}/media`,
  {
    method: 'POST',
    body: JSON.stringify({
      image_url: imageUrl,
      caption: content,
      access_token: accessToken,
    }),
  }
);

// Facebook Publishing
const response = await fetch(
  `https://graph.facebook.com/v18.0/${pageId}/feed`,
  {
    method: 'POST',
    body: JSON.stringify({
      message: content,
      access_token: accessToken,
    }),
  }
);
```

### Best Practices
- Instagram requires image URL (upload to Supabase Storage first)
- Validate content length before posting
- Handle two-step Instagram publishing (create container, then publish)
- Refresh tokens before expiration

### Error Handling
- `190`: Access token expired - refresh token
- `368`: Temporarily blocked - wait and retry
- `100`: Invalid parameter - check content format

### Documentation
- https://developers.facebook.com/docs/graph-api
- https://developers.facebook.com/docs/instagram-api

---

## 7. YouTube Data API v3

### Purpose
- Upload videos to YouTube
- Retrieve video statistics and analytics

### Setup Instructions

1. **Create Google Cloud Project**:
   - Go to https://console.cloud.google.com/
   - Create a new project
   - Enable YouTube Data API v3

2. **Configure OAuth**:
   - Create OAuth 2.0 credentials
   - Add redirect URI: `https://your-domain.com/api/oauth/callback/youtube`
   - Request scopes: `youtube.upload`, `youtube.readonly`

3. **Get Credentials**:
   - Copy Client ID and Client Secret

4. **Configure Environment**:
   ```env
   YOUTUBE_CLIENT_ID=your-client-id
   YOUTUBE_CLIENT_SECRET=your-client-secret
   ```

### Authentication
- OAuth 2.0 flow
- User authorizes app to upload videos
- Refresh tokens for long-term access

### Rate Limits
- 10,000 quota units per day (default)
- Upload: 1,600 units per video
- List: 1 unit per request
- Request quota increase if needed

### Content Limits
- Video size: Up to 256 GB or 12 hours
- Supported formats: MOV, MPEG4, MP4, AVI, WMV, MPEGPS, FLV, 3GPP, WebM
- Title: 100 characters
- Description: 5,000 characters

### Usage in Application
```typescript
// Resumable upload for large files
const response = await fetch(
  'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
  {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      snippet: {
        title: title,
        description: description,
      },
      status: {
        privacyStatus: 'public',
      },
    }),
  }
);
```

### Best Practices
- Use resumable uploads for videos > 5 MB
- Implement upload progress tracking
- Validate video format before upload
- Handle quota limits gracefully

### Error Handling
- `403`: Quota exceeded - wait until reset
- `401`: Invalid credentials - refresh token
- `400`: Invalid video format

### Documentation
- https://developers.google.com/youtube/v3
- https://developers.google.com/youtube/v3/guides/uploading_a_video

---

## Rate Limit Management

### Global Strategy
1. **Caching**: Cache responses to reduce API calls
2. **Batching**: Combine multiple requests where possible
3. **Retry Logic**: Implement exponential backoff
4. **Queue System**: Queue requests during rate limit periods
5. **Monitoring**: Track API usage and quotas

### Implementation Example
```typescript
class RateLimiter {
  private queue: Array<() => Promise<any>> = [];
  private processing = false;
  
  async execute<T>(fn: () => Promise<T>, retries = 3): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (error.status === 429 && retries > 0) {
        const delay = Math.pow(2, 3 - retries) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.execute(fn, retries - 1);
      }
      throw error;
    }
  }
}
```

---

## Security Best Practices

1. **API Keys**:
   - Never commit API keys to version control
   - Use environment variables
   - Rotate keys periodically
   - Use different keys for development and production

2. **OAuth Tokens**:
   - Store encrypted in database
   - Implement token refresh logic
   - Revoke tokens on user disconnect
   - Use HTTPS for all OAuth flows

3. **Request Validation**:
   - Validate all inputs before API calls
   - Sanitize user-generated content
   - Implement rate limiting on your endpoints
   - Log all API errors for monitoring

4. **Error Messages**:
   - Don't expose API keys in error messages
   - Provide user-friendly error messages
   - Log detailed errors server-side only

---

## Testing API Integrations

### Development Testing
- Use test API keys where available
- Mock API responses for unit tests
- Create test accounts for social media platforms
- Use Supabase local development environment

### Integration Testing
- Test OAuth flows end-to-end
- Verify rate limit handling
- Test error scenarios
- Validate content formatting for each platform

### Production Monitoring
- Track API usage and quotas
- Monitor error rates
- Set up alerts for rate limit warnings
- Log all API failures for debugging

---

## Cost Estimation

### Free Tier Limits
- **Supabase**: Free up to 500 MB database, 1 GB storage
- **Google AI**: 60 requests/minute, 1,500/day
- **Hugging Face**: ~1,000 requests/day (varies by model)
- **Unsplash**: 50 requests/hour (demo)
- **Twitter**: 1,500 tweets/month (free tier)
- **Meta**: 200 calls/hour per user
- **YouTube**: 10,000 quota units/day

### Scaling Considerations
- Monitor usage as user base grows
- Implement caching to reduce API calls
- Consider paid tiers for production
- Optimize database queries to reduce Supabase usage

---

## Support and Resources

### Getting Help
- Check API status pages for outages
- Review API documentation for updates
- Join developer communities for each platform
- Monitor changelog for breaking changes

### Useful Links
- Supabase Status: https://status.supabase.com/
- Google AI Status: https://status.cloud.google.com/
- Twitter API Status: https://api.twitterstat.us/
- Meta Platform Status: https://developers.facebook.com/status/
