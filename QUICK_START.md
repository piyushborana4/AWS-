# 🚀 Quick Start Guide

Your Supabase credentials have been configured! Follow these steps to complete the setup.

## ✅ Step 1: Run SQL Schema in Supabase

### Method 1: Using Supabase Dashboard (Easiest)

1. **Open Supabase Dashboard**
   - Go to: https://supabase.com/dashboard/project/jenfiuhfmnlylbizfhzd
   - Or visit: https://supabase.com/dashboard and select "AWS SHINJINI"

2. **Open SQL Editor**
   - Click on **"SQL Editor"** in the left sidebar
   - Click **"New Query"** button

3. **Copy and Paste Schema**
   - Open the file: `supabase/schema.sql`
   - Copy ALL the contents (Ctrl+A, Ctrl+C)
   - Paste into the SQL Editor in Supabase

4. **Execute the Query**
   - Click **"Run"** button (or press Ctrl+Enter)
   - Wait for completion (should take 2-3 seconds)
   - You should see "Success. No rows returned" message

5. **Verify Tables Created**
   - Click on **"Table Editor"** in the left sidebar
   - You should see 5 tables:
     - ✓ profiles
     - ✓ drafts
     - ✓ scheduled_content
     - ✓ analytics
     - ✓ platform_connections

### Method 2: Using Supabase CLI (Advanced)

```bash
# Install Supabase CLI (if not installed)
npm install -g supabase

# Link to your project
supabase link --project-ref jenfiuhfmnlylbizfhzd

# Push the schema
supabase db push
```

## ✅ Step 2: Configure Authentication

1. **Go to Authentication Settings**
   - In Supabase dashboard, click **"Authentication"** → **"Providers"**

2. **Enable Email Provider**
   - Email provider should be enabled by default
   - If not, toggle it ON

3. **Configure Site URL**
   - Go to **"Authentication"** → **"URL Configuration"**
   - Set **Site URL**: `http://localhost:3000`
   - Add **Redirect URLs**:
     ```
     http://localhost:3000/auth/callback
     http://localhost:3000/connections/callback
     ```

4. **Save Changes**

## ✅ Step 3: Verify Setup

Run the verification script:

```bash
npm run verify-supabase
```

You should see:
```
✅ Connection successful!
✅ Table "profiles" exists
✅ Table "drafts" exists
✅ Table "scheduled_content" exists
✅ Table "analytics" exists
✅ Table "platform_connections" exists
✅ Authentication system is working
```

## ✅ Step 4: Start Development Server

```bash
npm run dev
```

The app will be available at: http://localhost:3000

## ✅ Step 5: Test the Application

1. **Sign Up**
   - Go to: http://localhost:3000/signup
   - Create a new account with your email
   - Check your email for confirmation (if enabled)

2. **Sign In**
   - Go to: http://localhost:3000/login
   - Log in with your credentials

3. **Create a Draft**
   - Navigate to the dashboard
   - Create your first content draft
   - This will verify database connectivity

## 📋 Current Configuration

Your `.env.local` file has been configured with:

```
NEXT_PUBLIC_SUPABASE_URL=https://jenfiuhfmnlylbizfhzd.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_uZS0G842ciDra0Or6FqZsg_0vFisTJm
```

## 🔧 Optional: Add API Keys

For full functionality, add these API keys to `.env.local`:

### AI Services (for content generation)
```bash
# Google AI: https://makersuite.google.com/app/apikey
GOOGLE_GENERATIVE_AI_API_KEY=your-key-here

# Hugging Face: https://huggingface.co/settings/tokens
HUGGING_FACE_API_KEY=your-key-here
```

### Image Service (for image search)
```bash
# Unsplash: https://unsplash.com/developers
UNSPLASH_ACCESS_KEY=your-key-here
```

### Social Media APIs (for publishing)
```bash
# Twitter: https://developer.twitter.com/
TWITTER_CLIENT_ID=your-id-here
TWITTER_CLIENT_SECRET=your-secret-here

# Meta (Facebook/Instagram): https://developers.facebook.com/
META_APP_ID=your-id-here
META_APP_SECRET=your-secret-here

# YouTube: https://console.cloud.google.com/
YOUTUBE_CLIENT_ID=your-id-here
YOUTUBE_CLIENT_SECRET=your-secret-here
```

After adding any API keys, restart the dev server.

## 🐛 Troubleshooting

### Issue: "Could not find the table 'public.profiles'"
**Solution**: You need to run the SQL schema in Supabase dashboard (see Step 1)

### Issue: Can't sign up or login
**Solution**: 
- Check that email provider is enabled in Supabase Authentication settings
- Verify Site URL is set to `http://localhost:3000`
- Make sure you restarted the dev server after updating `.env.local`

### Issue: "Invalid API key"
**Solution**: 
- Double-check the API key in `.env.local` matches your Supabase project
- Make sure there are no extra spaces or quotes around the key

### Issue: Dev server won't start
**Solution**:
```bash
# Clean and reinstall
npm run clean
npm install
npm run dev
```

## 📚 Next Steps

Once everything is working:

1. ✅ Explore the dashboard at http://localhost:3000/dashboard
2. ✅ Create and manage content drafts
3. ✅ Schedule posts for publishing
4. ✅ Connect social media accounts (requires API keys)
5. ✅ View analytics and insights

## 📖 Documentation

- **Full Setup Guide**: See `SUPABASE_SETUP.md`
- **User Guide**: See `docs/USER_GUIDE.md`
- **API Integration**: See `docs/API_INTEGRATION.md`
- **Deployment**: See `DEPLOYMENT.md`

## 🆘 Need Help?

- **Supabase Docs**: https://supabase.com/docs
- **Next.js Docs**: https://nextjs.org/docs
- **Project Issues**: Check the main README.md

---

**Current Status**: ✅ Environment configured, ⏳ Waiting for SQL schema execution

Run `npm run verify-supabase` after executing the SQL schema to verify everything is working!
