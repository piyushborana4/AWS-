# 🔑 How to Get API Keys

Your app is working! Now you need API keys for AI content generation and other features.

## 🎯 Required: Google AI API Key (For Content Generation)

### **Step 1: Get Google AI API Key**

1. **Go to Google AI Studio**:
   ```
   https://aistudio.google.com/app/apikey
   ```

2. **Sign in** with your Google account

3. **Click "Create API Key"**

4. **Select a Google Cloud project** (or create a new one)

5. **Copy the API key** (starts with `AIza...`)

6. **Add to `.env.local`**:
   ```bash
   GOOGLE_GENERATIVE_AI_API_KEY=AIzaSyD...your-actual-key-here
   ```

7. **Restart dev server**:
   ```bash
   npm run dev
   ```

### **Important Notes:**
- ✅ Google AI API is **FREE** with generous limits
- ✅ No credit card required for basic usage
- ✅ 60 requests per minute free tier
- ✅ Perfect for development and testing

---

## 🖼️ Optional: Unsplash API Key (For Image Search)

### **Step 1: Get Unsplash Access Key**

1. **Go to Unsplash Developers**:
   ```
   https://unsplash.com/developers
   ```

2. **Sign up / Log in**

3. **Create a New Application**:
   - Click "New Application"
   - Accept terms
   - Fill in application details:
     - Name: "AI Content Studio"
     - Description: "Content creation app"

4. **Copy the "Access Key"**

5. **Add to `.env.local`**:
   ```bash
   UNSPLASH_ACCESS_KEY=your-access-key-here
   ```

---

## 🤖 Optional: Hugging Face API Key (For NLP Features)

### **Step 1: Get Hugging Face Token**

1. **Go to Hugging Face**:
   ```
   https://huggingface.co/settings/tokens
   ```

2. **Sign up / Log in**

3. **Create a New Token**:
   - Click "New token"
   - Name: "AI Content Studio"
   - Role: "Read"

4. **Copy the token**

5. **Add to `.env.local`**:
   ```bash
   HUGGING_FACE_API_KEY=hf_...your-token-here
   ```

---

## 📱 Optional: Social Media API Keys (For Publishing)

### **Twitter/X API**

1. Go to: https://developer.twitter.com/
2. Create a new app
3. Get Client ID and Secret
4. Add to `.env.local`:
   ```bash
   TWITTER_CLIENT_ID=your-client-id
   TWITTER_CLIENT_SECRET=your-client-secret
   ```

### **Meta (Facebook/Instagram) API**

1. Go to: https://developers.facebook.com/
2. Create a new app
3. Add Facebook Login and Instagram Basic Display
4. Get App ID and Secret
5. Add to `.env.local`:
   ```bash
   META_APP_ID=your-app-id
   META_APP_SECRET=your-app-secret
   ```

### **YouTube API**

1. Go to: https://console.cloud.google.com/
2. Create a new project
3. Enable YouTube Data API v3
4. Create OAuth 2.0 credentials
5. Add to `.env.local`:
   ```bash
   YOUTUBE_CLIENT_ID=your-client-id
   YOUTUBE_CLIENT_SECRET=your-client-secret
   ```

---

## 📝 Your Current `.env.local` Should Look Like:

```bash
# Supabase (Already configured ✅)
NEXT_PUBLIC_SUPABASE_URL=https://jenfiuhfmnlylbizfhzd.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...

# Google AI (REQUIRED for content generation)
GOOGLE_GENERATIVE_AI_API_KEY=AIzaSyD...your-key-here

# Unsplash (Optional - for image search)
UNSPLASH_ACCESS_KEY=your-key-here

# Hugging Face (Optional - for NLP)
HUGGING_FACE_API_KEY=hf_...your-key-here

# Social Media (Optional - for publishing)
TWITTER_CLIENT_ID=your-id
TWITTER_CLIENT_SECRET=your-secret
META_APP_ID=your-id
META_APP_SECRET=your-secret
YOUTUBE_CLIENT_ID=your-id
YOUTUBE_CLIENT_SECRET=your-secret
```

---

## 🚀 After Adding API Keys

1. **Restart the dev server**:
   ```bash
   npm run dev
   ```

2. **Test content generation**:
   - Go to http://localhost:3000/editor/new
   - Try generating content with AI

3. **Test image search** (if you added Unsplash key):
   - Search for images in the editor

---

## 💡 Quick Start (Minimum Required)

To get started quickly, you only need:

1. ✅ **Supabase** (Already done!)
2. ✅ **Google AI API Key** (Free, no credit card)

Get your Google AI key here: https://aistudio.google.com/app/apikey

Then add it to `.env.local` and restart the server!

---

## 🆘 Troubleshooting

### Error: "API key not valid"
- Check that you copied the full key
- Make sure there are no spaces or quotes around the key
- Restart the dev server after adding the key

### Error: "Quota exceeded"
- You've hit the free tier limit
- Wait for the quota to reset (usually 1 minute)
- Or upgrade to a paid plan

### Error: "API not enabled"
- Make sure the API is enabled in Google Cloud Console
- For Google AI, it should be enabled automatically

---

## 📚 API Documentation

- **Google AI**: https://ai.google.dev/docs
- **Unsplash**: https://unsplash.com/documentation
- **Hugging Face**: https://huggingface.co/docs/api-inference
- **Twitter**: https://developer.twitter.com/en/docs
- **Meta**: https://developers.facebook.com/docs
- **YouTube**: https://developers.google.com/youtube/v3

---

**Next Step**: Get your Google AI API key and add it to `.env.local`!
