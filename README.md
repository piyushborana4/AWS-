# AI-Powered Content Studio

A unified dashboard application for content creators to generate, personalize, schedule, publish, and analyze content across multiple social media platforms using AI-powered tools.

## Features

### Content Creation
- 🤖 **AI-powered content generation** using Google Generative AI
- 🎨 **Tone & style transformation** (professional, casual, humorous, etc.)
- 🎙️ **Voice-to-text transcription** using Hugging Face Whisper
- 🖼️ **Image search and integration** with Unsplash
- #️⃣ **Smart hashtag generation** using NLP
- 👥 **Audience profiling** for personalized content

### Content Management
- 📝 **Draft management** with auto-save
- 📅 **Visual calendar scheduling** with drag-and-drop
- 🔄 **Cross-device synchronization** with conflict resolution
- 💾 **Offline support** with network queue

### Publishing & Analytics
- 🚀 **Multi-platform publishing** (Twitter, Instagram, Facebook, YouTube)
- 📊 **Analytics tracking** with engagement metrics
- 💬 **Sentiment analysis** for content and audience responses
- 📈 **Performance trends** and comparative analysis
- ⏰ **Optimal posting time suggestions** based on historical data

### User Experience
- 🎯 **Real-time AI suggestions** in the editor
- ⚡ **Progressive Web App** with offline capabilities
- ♿ **Accessibility features** (ARIA labels, keyboard navigation, screen reader support)
- 📱 **Responsive design** for mobile, tablet, and desktop
- 🔔 **Error handling** with user-friendly feedback

## Tech Stack

- **Frontend**: Next.js 14, React 18, TypeScript, Tailwind CSS
- **Backend**: Supabase (PostgreSQL, Auth, Storage, Real-time)
- **AI Services**: Google Generative AI (Gemini), Hugging Face (Whisper, BERT, KeyBERT)
- **Media**: Unsplash API
- **Social Media**: Twitter API v2, Meta Graph API, YouTube Data API v3
- **Testing**: Jest, React Testing Library, fast-check (property-based testing)
- **Performance**: Service Workers, Image Optimization, Code Splitting, Request Batching

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Supabase account (free tier available)
- API keys for:
  - **Google Generative AI** (required for content generation)
  - **Hugging Face** (required for NLP and transcription)
  - **Unsplash** (required for image search)
  - **Twitter, Meta, YouTube** (optional, for publishing features)

### Quick Start

1. **Clone and install**:
```bash
git clone <repository-url>
cd ai-powered-content-studio
npm install
```

2. **Set up environment variables**:
```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your credentials (see [Environment Variables](#environment-variables) section below).

3. **Set up database**:
   - Create a Supabase project at https://supabase.com
   - Run the SQL schema from `supabase/schema.sql` in your Supabase SQL Editor
   - See [Database Setup](#database-setup) for detailed instructions

4. **Start development server**:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Environment Variables

Create a `.env.local` file with the following variables:

```env
# Supabase (Required)
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# AI Services (Required for core features)
GOOGLE_GENERATIVE_AI_API_KEY=your-google-ai-api-key
HUGGING_FACE_API_KEY=your-hugging-face-api-key

# Image Service (Required for image search)
UNSPLASH_ACCESS_KEY=your-unsplash-access-key

# Social Media APIs (Optional - only needed for publishing)
TWITTER_CLIENT_ID=your-twitter-client-id
TWITTER_CLIENT_SECRET=your-twitter-client-secret
META_APP_ID=your-meta-app-id
META_APP_SECRET=your-meta-app-secret
YOUTUBE_CLIENT_ID=your-youtube-client-id
YOUTUBE_CLIENT_SECRET=your-youtube-client_secret
```

#### Getting API Keys

**Supabase**:
1. Create a project at https://supabase.com
2. Go to Settings → API
3. Copy the Project URL and anon/public key

**Google Generative AI**:
1. Visit https://makersuite.google.com/app/apikey
2. Create an API key
3. Note: Free tier includes 60 requests per minute

**Hugging Face**:
1. Create account at https://huggingface.co
2. Go to Settings → Access Tokens
3. Create a new token with read permissions

**Unsplash**:
1. Create account at https://unsplash.com/developers
2. Create a new application
3. Copy the Access Key
4. Note: Free tier includes 50 requests per hour

**Social Media APIs** (optional):
- **Twitter**: https://developer.twitter.com/ (requires approval)
- **Meta** (Instagram/Facebook): https://developers.facebook.com/
- **YouTube**: https://console.cloud.google.com/ (enable YouTube Data API v3)

### Database Setup

1. **Create Supabase project**:
   - Go to https://supabase.com and sign up/login
   - Click "New Project"
   - Choose organization, name, database password, and region
   - Wait for project provisioning (2-3 minutes)

2. **Run database schema**:
   - In your Supabase dashboard, navigate to SQL Editor
   - Click "New Query"
   - Copy the entire contents of `supabase/schema.sql`
   - Paste into the SQL Editor
   - Click "Run" to execute

3. **Verify setup**:
   - Go to Table Editor in Supabase dashboard
   - You should see these tables:
     - `profiles` - User profile data
     - `drafts` - Content drafts
     - `scheduled_content` - Scheduled posts
     - `analytics` - Performance metrics
     - `platform_connections` - Social media OAuth tokens

4. **Security**:
   - Row Level Security (RLS) is automatically enabled
   - Users can only access their own data
   - Authentication is handled by Supabase Auth

### Development

**Start development server**:
```bash
npm run dev
```

**Build for production**:
```bash
npm run build
npm start
```

**Lint code**:
```bash
npm run lint
```

### Testing

**Run all tests**:
```bash
npm test
```

**Run tests in watch mode**:
```bash
npm run test:watch
```

**Test coverage**:
The project uses a dual testing approach:
- **Unit tests**: Specific examples and edge cases
- **Property-based tests**: Universal correctness properties using fast-check

All property tests run a minimum of 100 iterations to ensure comprehensive coverage.

## Project Structure

```
ai-powered-content-studio/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── layout.tsx          # Root layout with providers
│   │   ├── page.tsx            # Landing page
│   │   ├── dashboard/          # Main dashboard
│   │   ├── login/              # Authentication pages
│   │   ├── signup/
│   │   ├── profile/
│   │   ├── drafts/             # Draft management
│   │   ├── editor/[id]/        # Content editor
│   │   ├── schedule/           # Calendar scheduler
│   │   ├── publish/            # Publishing panel
│   │   ├── analytics/          # Analytics dashboard
│   │   ├── connections/        # Platform connections
│   │   └── api/                # API routes (OAuth callbacks)
│   │
│   ├── components/             # React components
│   │   ├── Dashboard.tsx       # Main dashboard component
│   │   ├── TextEditor.tsx      # AI-powered editor
│   │   ├── CalendarScheduler.tsx
│   │   ├── PublishingPanel.tsx
│   │   ├── AnalyticsDashboard.tsx
│   │   ├── DraftList.tsx
│   │   ├── Navigation.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── OfflineIndicator.tsx
│   │   └── __tests__/          # Component tests
│   │
│   ├── services/               # Business logic & API integrations
│   │   ├── auth.service.ts
│   │   ├── draft.service.ts
│   │   ├── content-generation.service.ts
│   │   ├── audience-profiling.service.ts
│   │   ├── nlp.service.ts
│   │   ├── transcription.service.ts
│   │   ├── image.service.ts
│   │   ├── scheduling.service.ts
│   │   ├── twitter-publisher.service.ts
│   │   ├── meta-publisher.service.ts
│   │   ├── youtube-publisher.service.ts
│   │   ├── analytics.service.ts
│   │   ├── posting-optimization.service.ts
│   │   ├── platform-connection.service.ts
│   │   ├── error-handler.service.ts
│   │   ├── feedback.service.ts
│   │   └── __tests__/          # Service tests
│   │
│   ├── types/                  # TypeScript definitions
│   │   └── index.ts            # All type definitions
│   │
│   ├── utils/                  # Utility functions
│   │   ├── validation.ts       # Input validation
│   │   ├── errors.ts           # Error classes
│   │   ├── auto-save.ts        # Auto-save functionality
│   │   ├── network-queue.ts    # Offline queue
│   │   ├── realtime-sync.ts    # Cross-device sync
│   │   ├── conflict-resolution.ts
│   │   ├── cache-manager.ts
│   │   ├── request-batching.ts
│   │   ├── image-optimization.ts
│   │   ├── lazy-load.tsx
│   │   ├── performance-monitor.ts
│   │   ├── service-worker.ts
│   │   └── __tests__/          # Utility tests
│   │
│   ├── lib/                    # Library configurations
│   │   └── supabase.ts         # Supabase client
│   │
│   └── __tests__/              # Integration & E2E tests
│       └── e2e.test.ts
│
├── supabase/
│   └── schema.sql              # Database schema
│
├── public/                     # Static assets
│   ├── manifest.json           # PWA manifest
│   ├── sw.js                   # Service worker
│   └── offline.html            # Offline fallback
│
├── docs/                       # Additional documentation
│   ├── DATA_PERSISTENCE.md
│   ├── ERROR_HANDLING_USAGE.md
│   ├── PERFORMANCE_OPTIMIZATION.md
│   └── UI_POLISH_IMPLEMENTATION.md
│
├── .kiro/specs/                # Feature specifications
│   └── ai-powered-content-studio/
│       ├── requirements.md
│       ├── design.md
│       └── tasks.md
│
├── .env.local.example          # Environment variables template
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.js
├── jest.config.js
└── README.md
```

## Usage Guide

### Creating Content

1. **Sign up / Login**:
   - Navigate to `/signup` or `/login`
   - Create an account or sign in with existing credentials

2. **Create a draft**:
   - Go to Dashboard and click "New Draft"
   - Or navigate to `/editor/new`

3. **Use AI features**:
   - **Generate content**: Enter a prompt and click "Generate"
   - **Transform tone**: Select text and choose a tone (professional, casual, humorous, etc.)
   - **Transform style**: Choose a style (concise, detailed, storytelling, etc.)
   - **Voice transcription**: Upload an audio file to convert speech to text
   - **Image search**: Search Unsplash for relevant images
   - **Generate hashtags**: Click "Generate Hashtags" for AI-powered suggestions

4. **Save draft**:
   - Drafts auto-save every 30 seconds
   - Manual save with Ctrl+S (Cmd+S on Mac)

### Scheduling Content

1. **Open calendar**:
   - Navigate to `/schedule`
   - View all scheduled content in calendar format

2. **Schedule a post**:
   - Click on a date/time in the calendar
   - Select a draft or create new content
   - Choose target platforms
   - Set publish time
   - Click "Schedule"

3. **Manage scheduled posts**:
   - Drag and drop to reschedule
   - Click to edit or cancel
   - View conflict warnings for overlapping posts

### Publishing Content

1. **Connect platforms**:
   - Navigate to `/connections`
   - Click "Connect" for each platform (Twitter, Instagram, Facebook, YouTube)
   - Complete OAuth flow
   - Verify connection status

2. **Publish content**:
   - Navigate to `/publish`
   - Select a draft or create new content
   - Choose target platforms
   - Review platform-specific validation
   - Click "Publish Now" or "Schedule"

3. **View publishing status**:
   - See real-time status for each platform
   - Handle errors with retry options
   - View published content IDs

### Viewing Analytics

1. **Access analytics**:
   - Navigate to `/analytics`
   - View engagement metrics across all platforms

2. **Filter data**:
   - Select time range (last 7 days, 30 days, 90 days, custom)
   - Filter by platform
   - View comparative trends

3. **Analyze performance**:
   - View charts for likes, comments, shares, reach
   - See sentiment analysis trends
   - Get optimal posting time suggestions
   - Export data for further analysis

### Managing Profile

1. **Update profile**:
   - Navigate to `/profile`
   - Update display name, avatar, timezone
   - Set default preferences (tone, platforms, auto-save interval)

2. **Manage connections**:
   - View all connected platforms
   - Test connection health
   - Disconnect platforms
   - Refresh expired tokens

## Architecture Overview

### Frontend Architecture
- **Framework**: Next.js 14 with App Router
- **State Management**: React hooks and context
- **Styling**: Tailwind CSS with responsive design
- **Real-time**: Supabase subscriptions for cross-device sync
- **Offline**: Service workers with network queue

### Backend Architecture
- **Database**: PostgreSQL via Supabase
- **Authentication**: Supabase Auth with JWT tokens
- **Storage**: Supabase Storage for media files
- **API**: Next.js API routes for OAuth callbacks

### External Integrations
- **AI**: Google Generative AI (Gemini) for content generation
- **NLP**: Hugging Face (BERT, KeyBERT) for hashtags and sentiment
- **Transcription**: Hugging Face Whisper for voice-to-text
- **Images**: Unsplash API for image search
- **Social Media**: Twitter API v2, Meta Graph API, YouTube Data API v3

### Data Flow
1. User interacts with React components
2. Components call service layer methods
3. Services interact with Supabase or external APIs
4. Data is cached and synchronized across devices
5. Real-time updates via Supabase subscriptions

## Performance Optimizations

- **Code splitting**: Lazy loading for routes and components
- **Image optimization**: Next.js Image component with automatic optimization
- **Request batching**: Combine multiple API calls
- **Response caching**: Cache AI responses and social media data
- **Service worker**: Offline support and background sync
- **Database indexes**: Optimized queries for fast data retrieval

## Security Features

- **Authentication**: Secure JWT-based authentication via Supabase
- **Row Level Security**: Database-level access control
- **API key protection**: Environment variables, never exposed to client
- **OAuth tokens**: Encrypted storage in Supabase
- **HTTPS only**: All API communications over HTTPS
- **Input validation**: Server-side validation for all inputs
- **XSS protection**: React's built-in XSS prevention
- **CSRF protection**: Next.js CSRF tokens

## Troubleshooting

### Common Issues

**"Supabase connection failed"**:
- Verify `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`
- Check Supabase project status at https://supabase.com
- Ensure database schema has been executed

**"AI service unavailable"**:
- Verify API keys in `.env.local`
- Check API quota limits (Google AI: 60 req/min, Hugging Face: varies by model)
- Review error messages for specific issues

**"Publishing failed"**:
- Verify platform connection status in `/connections`
- Check if OAuth tokens have expired (reconnect if needed)
- Ensure content meets platform-specific requirements
- Review platform API status pages

**"Tests failing"**:
- Run `npm install` to ensure all dependencies are installed
- Check that `.env.local` has test-compatible values
- Review test output for specific errors
- Property-based tests may occasionally find edge cases - review and fix

**"Build errors"**:
- Clear Next.js cache: `rm -rf .next`
- Reinstall dependencies: `rm -rf node_modules && npm install`
- Check TypeScript errors: `npx tsc --noEmit`

### Getting Help

- **Documentation**: Check `docs/` folder for detailed guides
- **Issues**: Report bugs or request features via GitHub issues
- **API Documentation**: 
  - Supabase: https://supabase.com/docs
  - Google AI: https://ai.google.dev/docs
  - Hugging Face: https://huggingface.co/docs
  - Social Media APIs: Check respective developer portals

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Make changes and add tests
4. Run tests: `npm test`
5. Commit changes: `git commit -am 'Add new feature'`
6. Push to branch: `git push origin feature/your-feature`
7. Submit a pull request

### Development Guidelines

- Follow TypeScript best practices
- Write tests for new features (unit + property-based)
- Maintain accessibility standards (WCAG 2.1 AA)
- Use semantic HTML and ARIA labels
- Keep components small and focused
- Document complex logic with comments
- Update documentation for new features

## Deployment

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment instructions including:
- Production environment setup
- CI/CD pipeline configuration
- Supabase production instance setup
- Monitoring and error tracking
- Performance optimization for production

## License

MIT License - see LICENSE file for details

## Acknowledgments

- Google Generative AI for content generation
- Hugging Face for NLP and transcription models
- Unsplash for image API
- Supabase for backend infrastructure
- Next.js team for the excellent framework
#   A W S -  
 #   A W S -  
 #   Z X C V B N  
 #   Z X C V B N  
 