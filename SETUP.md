# Setup Instructions

This document provides detailed instructions for setting up the AI-Powered Content Studio project.

## ✅ Completed Setup Tasks

The following infrastructure has been set up:

### 1. Next.js Project with TypeScript
- ✅ Next.js 14 with App Router
- ✅ TypeScript configuration
- ✅ ESLint configuration
- ✅ Tailwind CSS for styling

### 2. Supabase Configuration
- ✅ Supabase client setup (`src/lib/supabase.ts`)
- ✅ Environment variables template (`.env.local.example`)
- ✅ Database schema (`supabase/schema.sql`)

### 3. Database Schema
The following tables have been defined in `supabase/schema.sql`:
- ✅ `profiles` - User profile data
- ✅ `drafts` - Content drafts
- ✅ `scheduled_content` - Scheduled posts
- ✅ `analytics` - Performance metrics
- ✅ `platform_connections` - Social media OAuth tokens
- ✅ Indexes for query optimization
- ✅ Row Level Security (RLS) policies
- ✅ Triggers for `updated_at` timestamps

### 4. Authentication
- ✅ Supabase Auth integration
- ✅ AuthService with signUp, signIn, signOut, getUser, updateProfile methods
- ✅ Profile creation on user registration

### 5. Testing Framework
- ✅ Jest configured with Next.js
- ✅ React Testing Library
- ✅ fast-check for property-based testing
- ✅ Test setup verified and working

### 6. Project Structure
```
src/
├── app/              # Next.js app directory
│   ├── layout.tsx    # Root layout
│   ├── page.tsx      # Home page
│   └── globals.css   # Global styles
├── components/       # React components (ready for implementation)
├── services/         # Business logic and API integrations
│   ├── auth.service.ts    # Authentication service
│   └── draft.service.ts   # Draft management service
├── types/            # TypeScript type definitions
│   └── index.ts      # All core types defined
├── utils/            # Utility functions
│   ├── validation.ts # Validation helpers
│   └── errors.ts     # Error classes
└── lib/              # Library configurations
    └── supabase.ts   # Supabase client
```

## 🔧 Next Steps - Manual Configuration Required

### 1. Create Supabase Project
1. Go to https://supabase.com and create a new project
2. Wait for the project to be provisioned
3. Note your project URL and anon key

### 2. Set Up Database
1. In your Supabase dashboard, go to SQL Editor
2. Copy the contents of `supabase/schema.sql`
3. Paste and execute the SQL to create all tables, indexes, and policies

### 3. Configure Environment Variables
1. Copy `.env.local.example` to `.env.local`:
   ```bash
   cp .env.local.example .env.local
   ```

2. Fill in your Supabase credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

3. Add API keys for AI services (required for later tasks):
   - Google Generative AI: https://makersuite.google.com/app/apikey
   - Hugging Face: https://huggingface.co/settings/tokens
   - Unsplash: https://unsplash.com/developers

### 4. Verify Setup
Run the following commands to verify everything is working:

```bash
# Install dependencies (already done)
npm install

# Run tests
npm test

# Build the project
npm run build

# Start development server
npm run dev
```

## 📋 Type Definitions

All core types have been defined in `src/types/index.ts`:
- User, UserProfile, UserPreferences
- Draft, DraftMetadata
- ScheduledContent, PublishedContent
- Image, ImageAttribution
- Metric, Connection
- AI types (GenerationParams, AudienceProfile, SentimentResult)
- Validation types (ValidationResult, ValidationError, ValidationWarning)

## 🔐 Security Features

- Row Level Security (RLS) enabled on all tables
- Users can only access their own data
- Secure token storage for platform connections
- Environment variables for sensitive API keys

## 🧪 Testing

The testing framework is configured with:
- Jest for unit testing
- React Testing Library for component testing
- fast-check for property-based testing
- Minimum 100 iterations per property test

Run tests with:
```bash
npm test              # Run all tests
npm run test:watch    # Run tests in watch mode
```

## 📝 Notes

- The project uses the Next.js App Router (not Pages Router)
- All API routes should be created in `src/app/api/`
- Components should be placed in `src/components/`
- Services contain business logic and external API integrations
- Types are centralized in `src/types/index.ts`

## ✨ Ready for Implementation

The infrastructure is now ready for implementing the remaining tasks:
- Task 2: Authentication and user management (AuthService already created)
- Task 3: Draft management system (DraftService already created)
- Task 4+: AI content generation, NLP, publishing, analytics, etc.

Refer to `.kiro/specs/ai-powered-content-studio/tasks.md` for the complete implementation plan.
