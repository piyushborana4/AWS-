# Supabase Setup Guide

## Project Information
- **Project Name**: AWS SHINJINI
- **Project ID**: jenfiuhfmnlylbizfhzd
- **Project URL**: https://jenfiuhfmnlylbizfhzd.supabase.co
- **API Key**: sb_publishable_uZS0G842ciDra0Or6FqZsg_0vFisTJm

## Step 1: Access Supabase Dashboard

1. Go to https://supabase.com/dashboard
2. Sign in to your account
3. Select your project: **AWS SHINJINI** (jenfiuhfmnlylbizfhzd)

## Step 2: Execute SQL Schema

### Option A: Using Supabase Dashboard (Recommended)

1. In your Supabase dashboard, click on **SQL Editor** in the left sidebar
2. Click **New Query**
3. Copy the entire contents of `supabase/schema.sql` file
4. Paste it into the SQL editor
5. Click **Run** or press `Ctrl+Enter` (Windows) / `Cmd+Enter` (Mac)
6. Wait for the query to complete (you should see "Success" message)

### Option B: Using Supabase CLI

If you have Supabase CLI installed:

```bash
# Navigate to the project directory
cd aws

# Link to your Supabase project
supabase link --project-ref jenfiuhfmnlylbizfhzd

# Push the schema
supabase db push
```

## Step 3: Configure Authentication

### Enable Email Authentication

1. In Supabase dashboard, go to **Authentication** → **Providers**
2. Enable **Email** provider (should be enabled by default)
3. Configure email templates if needed:
   - Go to **Authentication** → **Email Templates**
   - Customize confirmation, reset password, and magic link emails

### Enable OAuth Providers (Optional)

For social media login:

1. Go to **Authentication** → **Providers**
2. Enable the providers you want:
   - **Google**: For Google sign-in
   - **GitHub**: For GitHub sign-in
   - **Twitter**: For Twitter sign-in
3. Add the required credentials for each provider

### Configure Site URL

1. Go to **Authentication** → **URL Configuration**
2. Set **Site URL**: `http://localhost:3000` (for development)
3. Add **Redirect URLs**:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/connections/callback`

## Step 4: Verify Database Setup

After running the SQL schema, verify the tables were created:

1. Go to **Table Editor** in the left sidebar
2. You should see the following tables:
   - `profiles` - User profile information
   - `drafts` - Content drafts
   - `scheduled_content` - Scheduled posts
   - `analytics` - Analytics data
   - `platform_connections` - Social media connections

## Step 5: Test the Connection

1. Make sure your `.env.local` file has been updated with the correct credentials
2. Restart your development server:
   ```bash
   npm run dev
   ```
3. Open http://localhost:3000
4. Try to sign up or sign in

## Database Schema Overview

### Tables Created

1. **profiles**
   - Extends Supabase auth.users with additional user data
   - Stores display name, avatar, timezone, and preferences

2. **drafts**
   - Stores content drafts
   - Supports images, hashtags, tone, and metadata

3. **scheduled_content**
   - Stores scheduled posts
   - Tracks publish time, status, and target platforms

4. **analytics**
   - Stores analytics data from social media platforms
   - Tracks metrics like likes, comments, shares, etc.

5. **platform_connections**
   - Stores OAuth tokens for social media platforms
   - Manages connections to Twitter, Instagram, Facebook, YouTube

### Security Features

- **Row Level Security (RLS)** enabled on all tables
- Users can only access their own data
- Automatic `updated_at` timestamp triggers
- Proper foreign key constraints and cascading deletes

## Troubleshooting

### Issue: "relation does not exist" error
**Solution**: Make sure you ran the entire schema.sql file in the SQL Editor

### Issue: "permission denied" error
**Solution**: Check that RLS policies are properly set up and you're authenticated

### Issue: Can't connect to Supabase
**Solution**: 
- Verify your API keys in `.env.local`
- Check that your Supabase project is active
- Ensure you're using the correct project URL

### Issue: Authentication not working
**Solution**:
- Verify email provider is enabled in Authentication settings
- Check Site URL and Redirect URLs are configured correctly
- Make sure you restarted the dev server after updating `.env.local`

## Next Steps

After setup is complete:

1. Test user registration at http://localhost:3000/signup
2. Test user login at http://localhost:3000/login
3. Create a draft to verify database connectivity
4. Configure social media API keys for full functionality

## Additional Configuration

### For Production Deployment

When deploying to production:

1. Update `.env.production` with production Supabase credentials
2. Update Site URL in Supabase dashboard to your production domain
3. Add production redirect URLs
4. Enable email confirmations if desired
5. Configure custom SMTP for email delivery

### Social Media API Setup

To enable social media publishing:

1. **Twitter/X API**: https://developer.twitter.com/
2. **Meta (Facebook/Instagram)**: https://developers.facebook.com/
3. **YouTube API**: https://console.cloud.google.com/

Add the credentials to your `.env.local` file.

## Support

For issues with:
- **Supabase**: https://supabase.com/docs
- **This Application**: Check the main README.md file
