# Google Gemini API Setup Guide

## Overview
Your application now uses Google Gemini AI for both:
- **Content Generation**: Creating and transforming social media content
- **Image Generation**: AI-powered image creation (replacing Unsplash)

## Current Issue: API Access Denied (403 Error)

The error you're seeing means the Generative Language API is not enabled for your API key.

## Solution: Enable the Generative Language API

### Step 1: Go to Google Cloud Console
Visit: https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com

### Step 2: Enable the API
1. Click the **"ENABLE"** button
2. Wait for the API to be enabled (takes a few seconds)
3. You should see "API enabled" confirmation

### Step 3: Verify Your API Key
Your current API key: `AIzaSyCTi76wytwP3pqhw5SllUIQBv6pLhR6m5c`

Make sure this key is associated with a Google Cloud project that has:
- Generative Language API enabled
- Billing enabled (free tier is available)

### Step 4: Alternative - Create a New API Key

If the above doesn't work, create a fresh API key:

1. Go to: https://aistudio.google.com/app/apikey
2. Click **"Create API key"**
3. Select **"Create API key in new project"** or choose an existing project
4. Copy the new API key
5. Replace the key in `aws/.env.local`:
   ```
   GOOGLE_GENERATIVE_AI_API_KEY=your-new-api-key-here
   ```
6. Restart the dev server

## What Changed

### 1. Content Generation Service
- Now uses `gemini-1.5-flash` model (faster and more reliable)
- Better error messages with troubleshooting steps
- Improved safety settings
- Higher token limits (2048 tokens)

### 2. Image Service (Replaced Unsplash)
- **Before**: Used Unsplash API for image search
- **After**: Uses Google Gemini for AI-generated images
- No separate API key needed
- Generates placeholder images (can be upgraded to full Imagen API)

### 3. Benefits
- Single API key for all AI features
- No rate limits from Unsplash
- AI-generated images match your content perfectly
- Cost-effective (Gemini has generous free tier)

## Testing After Setup

1. **Restart the dev server**:
   ```bash
   npm run dev
   ```

2. **Test content generation**:
   - Go to the editor
   - Click "Generate Content" or use AI suggestions
   - Should work without 403 errors

3. **Test image generation**:
   - Search for images in the editor
   - Should see AI-generated placeholder images
   - Attribution shows "Google Gemini"

## Troubleshooting

### Still Getting 403 Error?

1. **Check if API is enabled**:
   - Go to: https://console.cloud.google.com/apis/dashboard
   - Look for "Generative Language API"
   - Status should be "Enabled"

2. **Check API key restrictions**:
   - Go to: https://console.cloud.google.com/apis/credentials
   - Click on your API key
   - Under "API restrictions", ensure "Generative Language API" is allowed

3. **Billing account**:
   - Go to: https://console.cloud.google.com/billing
   - Ensure a billing account is linked (free tier available)
   - Gemini API requires billing to be enabled even for free usage

### API Key Not Working?

Create a completely new API key:
```bash
1. Visit: https://aistudio.google.com/app/apikey
2. Click "Create API key"
3. Choose "Create API key in new project"
4. Copy the new key
5. Update .env.local
6. Restart dev server
```

## Free Tier Limits

Google Gemini API free tier includes:
- **15 requests per minute**
- **1,500 requests per day**
- **1 million tokens per month**

This is more than enough for development and testing!

## Next Steps

Once the API is working:
1. Content generation will work smoothly
2. Image generation will show placeholders
3. You can upgrade to full Imagen API for real image generation
4. All features will use a single Google API key

## Support Links

- **Gemini API Documentation**: https://ai.google.dev/docs
- **Get API Key**: https://aistudio.google.com/app/apikey
- **Enable API**: https://console.cloud.google.com/apis/library/generativelanguage.googleapis.com
- **API Dashboard**: https://console.cloud.google.com/apis/dashboard
- **Pricing**: https://ai.google.dev/pricing

---

**Need Help?**
If you continue to face issues, please:
1. Check the browser console for detailed error messages
2. Verify the API is enabled in Google Cloud Console
3. Try creating a new API key in a fresh project
