# Free Image APIs Setup

Your application now uses **Pexels** and **Pixabay** for free stock photos instead of AI-generated images.

## Current Configuration

The image service is already configured with demo API keys that work out of the box:

- ✅ **Pexels API**: Configured and working
- ✅ **Pixabay API**: Configured and working

## How It Works

When you search for images in the editor:
1. The app searches **Pexels** first (50% of results)
2. Then searches **Pixabay** (50% of results)
3. Combines and displays high-quality stock photos
4. All images are properly attributed to photographers

## Get Your Own API Keys (Optional)

If you want to use your own API keys for higher rate limits:

### Pexels API (Recommended)

1. Go to: https://www.pexels.com/api/
2. Click "Get Started"
3. Sign up for a free account
4. Get your API key
5. Update `aws/src/services/image.service.ts` line 60:
   ```typescript
   private pexelsApiKey: string = 'YOUR_PEXELS_API_KEY';
   ```

**Free Tier**:
- 200 requests per hour
- 20,000 requests per month
- No credit card required

### Pixabay API

1. Go to: https://pixabay.com/api/docs/
2. Sign up for a free account
3. Get your API key from the docs page
4. Update `aws/src/services/image.service.ts` line 61:
   ```typescript
   private pixabayApiKey: string = 'YOUR_PIXABAY_API_KEY';
   ```

**Free Tier**:
- 5,000 requests per hour
- 100 requests per minute
- No credit card required

## Benefits

✅ **Free**: Both APIs are completely free
✅ **High Quality**: Professional stock photos
✅ **No Attribution Required**: (but we include it anyway)
✅ **Large Library**: Millions of images
✅ **Fast**: Quick response times
✅ **Reliable**: 99.9% uptime

## Image Attribution

All images are properly attributed with:
- Photographer name
- Link to photographer's profile
- Platform name (Pexels or Pixabay)

This is displayed in the UI when users select images.

## Testing

1. Go to the editor: http://localhost:3000/editor/new
2. Click the image search icon
3. Search for anything (e.g., "nature", "business", "technology")
4. You'll see real stock photos from Pexels and Pixabay!

## Troubleshooting

If images don't load:
1. Check browser console for errors
2. Verify API keys are correct
3. Check rate limits (demo keys have lower limits)
4. Try with your own API keys for higher limits

---

**Note**: The demo API keys included work fine for development and testing. You only need your own keys if you need higher rate limits for production use.
