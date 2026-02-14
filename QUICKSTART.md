# Quick Start Guide - AI-Powered Content Studio

Get the application running in development mode in under 5 minutes!

## Prerequisites

- Node.js 18+ installed
- npm or yarn package manager
- Git (optional)

## Quick Start (Development Mode)

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

The `.env.local` file has been created with placeholder values. The app will run in development mode with limited functionality.

**For full functionality**, replace the placeholder values in `.env.local` with real API keys:

#### Required for Core Features:
- **Supabase** (Database & Auth): https://supabase.com
  - Create a free project
  - Get URL and anon key from Settings → API
  
- **Google Generative AI** (Content Generation): https://makersuite.google.com/app/apikey
  - Free tier: 60 requests/minute
  
- **Hugging Face** (NLP & Transcription): https://huggingface.co/settings/tokens
  - Free tier available
  
- **Unsplash** (Image Search): https://unsplash.com/developers
  - Free tier: 50 requests/hour

#### Optional (for Publishing Features):
- **Twitter API**: https://developer.twitter.com/
- **Meta Graph API**: https://developers.facebook.com/
- **YouTube Data API**: https://console.cloud.google.com/

### 3. Set Up Supabase Database

If you're using Supabase, run the schema:

```bash
# Copy the SQL from supabase/schema.sql
# Paste it into your Supabase SQL Editor
# Or use the Supabase CLI:
supabase db push
```

### 4. Start Development Server

```bash
npm run dev
```

The application will be available at: **http://localhost:3000**

## What Works Without API Keys?

With placeholder API keys, you can:
- ✅ View the UI and navigation
- ✅ Test responsive design
- ✅ Explore component layouts
- ✅ Review code structure

With placeholder API keys, these features will be disabled:
- ❌ User authentication (requires Supabase)
- ❌ AI content generation (requires Google AI)
- ❌ Image search (requires Unsplash)
- ❌ Voice transcription (requires Hugging Face)
- ❌ Social media publishing (requires platform APIs)

## Development Workflow

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run specific test file
npm test -- src/services/__tests__/auth.service.test.ts
```

### Building for Production

```bash
# Create production build
npm run build

# Start production server
npm start
```

### Code Quality

```bash
# Run linter
npm run lint

# Fix linting issues
npm run lint:fix

# Type checking
npm run type-check
```

## Common Issues & Solutions

### Issue: "Module not found" errors

**Solution:**
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Issue: "Port 3000 already in use"

**Solution:**
```bash
# Kill process on port 3000 (Windows)
npx kill-port 3000

# Or use a different port
PORT=3001 npm run dev
```

### Issue: Supabase connection errors

**Solution:**
1. Verify your Supabase URL and anon key in `.env.local`
2. Check that your Supabase project is active
3. Ensure you've run the database schema

### Issue: API rate limits

**Solution:**
- Google AI: 60 requests/minute (free tier)
- Hugging Face: ~1,000 requests/day
- Unsplash: 50 requests/hour (demo)
- Consider implementing caching or upgrading to paid tiers

## Project Structure

```
ai-powered-content-studio/
├── src/
│   ├── app/              # Next.js app router pages
│   ├── components/       # React components
│   ├── services/         # API integration services
│   ├── types/           # TypeScript type definitions
│   └── utils/           # Utility functions
├── public/              # Static assets
├── supabase/           # Database schema
├── docs/               # Documentation
└── .env.local          # Environment variables (not in git)
```

## Key Features

1. **Authentication** - Secure user login/signup with Supabase
2. **Draft Management** - Create and save content drafts
3. **AI Content Generation** - Generate content with AI assistance
4. **Voice Transcription** - Convert audio to text
5. **Image Search** - Find and integrate images
6. **Content Scheduling** - Schedule posts with calendar view
7. **Multi-Platform Publishing** - Publish to Twitter, Instagram, Facebook, YouTube
8. **Analytics Dashboard** - Track performance metrics
9. **Responsive Design** - Works on mobile, tablet, and desktop

## Next Steps

1. **Get API Keys** - Sign up for required services and add real API keys
2. **Set Up Supabase** - Create database and run schema
3. **Explore Features** - Test each feature with real API keys
4. **Read Documentation** - Check `/docs` folder for detailed guides
5. **Run Tests** - Ensure everything works: `npm test`

## Getting Help

- **Documentation**: Check the `/docs` folder
- **Setup Guide**: See `SETUP.md` for detailed setup instructions
- **API Integration**: See `docs/API_INTEGRATION.md`
- **User Guide**: See `docs/USER_GUIDE.md`

## Production Deployment

Before deploying to production:

1. Review `PRODUCTION_READINESS_CHECKLIST.md`
2. Review `SECURITY_REVIEW.md`
3. Fix all failing tests
4. Set up production environment variables
5. Configure CI/CD pipeline
6. Set up monitoring and error tracking

See `DEPLOYMENT.md` for detailed deployment instructions.

## Development Tips

### Hot Reload
Next.js supports hot module replacement. Changes to files will automatically reload in the browser.

### Environment Variables
- Prefix with `NEXT_PUBLIC_` to expose to browser
- Never commit `.env.local` to version control
- Use `.env.local.example` as a template

### Debugging
- Use browser DevTools for frontend debugging
- Check terminal for server-side errors
- Enable debug logging: `LOG_LEVEL=debug` in `.env.local`

### Performance
- Use React DevTools Profiler to identify slow components
- Check Network tab for API call performance
- Monitor bundle size with `npm run analyze`

## Contributing

1. Create a feature branch
2. Make your changes
3. Run tests: `npm test`
4. Run linter: `npm run lint`
5. Create a pull request

## License

[Your License Here]

## Support

For issues and questions:
- Create an issue on GitHub
- Check existing documentation
- Review the troubleshooting section above

---

**Happy Coding! 🚀**
