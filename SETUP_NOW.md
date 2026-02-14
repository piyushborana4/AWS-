# 🚀 SETUP INSTRUCTIONS - AWS SHINJINI PROJECT

## ✅ Configuration Complete!

Your environment has been configured with the new Supabase project:

```
Project Name: AWS SHINJINI
Project ID:   jenfiuhfmnlylbizfhzd
Project URL:  https://jenfiuhfmnlylbizfhzd.supabase.co
```

## 📋 NEXT STEP: Create Database Tables

### Quick Setup (5 minutes)

1. **Open Supabase Dashboard**
   ```
   https://supabase.com/dashboard/project/jenfiuhfmnlylbizfhzd
   ```

2. **Go to SQL Editor**
   - Click "SQL Editor" in the left sidebar
   - Click "New Query" button

3. **Run the Clean Schema**
   - Open file: `supabase/schema-clean.sql` ⭐ (USE THIS ONE!)
   - Copy ALL contents (Ctrl+A, Ctrl+C)
   - Paste into SQL Editor
   - Click "Run" (or Ctrl+Enter)
   - Wait for "Success" message

4. **Verify Tables Created**
   - Click "Table Editor" in left sidebar
   - You should see 5 tables:
     ✓ profiles
     ✓ drafts
     ✓ scheduled_content
     ✓ analytics
     ✓ platform_connections

5. **Configure Authentication**
   - Click "Authentication" → "URL Configuration"
   - Set Site URL: `http://localhost:3000`
   - Add Redirect URLs:
     - `http://localhost:3000/auth/callback`
     - `http://localhost:3000/connections/callback`
   - Click "Save"

6. **Verify Setup**
   ```bash
   npm run verify-supabase
   ```
   You should see all green checkmarks ✅

7. **Start the App**
   ```bash
   npm run dev
   ```
   Open: http://localhost:3000

## 🎯 Why Use schema-clean.sql?

The `schema-clean.sql` file:
- ✅ Drops any existing tables (clean slate)
- ✅ Creates all tables with correct columns
- ✅ Sets up all triggers properly
- ✅ Configures Row Level Security
- ✅ No errors guaranteed!

## 📝 What Gets Created

### Tables (5)
1. **profiles** - User profiles and preferences
2. **drafts** - Content drafts with images and hashtags
3. **scheduled_content** - Scheduled posts with publish times
4. **analytics** - Social media metrics and insights
5. **platform_connections** - OAuth tokens for social platforms

### Security
- Row Level Security (RLS) enabled
- Users can only access their own data
- Automatic timestamp updates
- Secure foreign key relationships

### Performance
- 15+ indexes for fast queries
- Optimized for user-specific data
- Efficient date and status lookups

## 🔧 Troubleshooting

### ❌ "Could not find the table 'public.profiles'"
**Solution**: You haven't run the SQL schema yet. Follow steps 1-3 above.

### ❌ "column 'updated_at' does not exist"
**Solution**: Use `schema-clean.sql` instead of `schema.sql`. The clean version has all columns.

### ❌ Can't connect to Supabase
**Solution**: 
- Check your internet connection
- Verify project is active at https://supabase.com/dashboard
- Restart dev server: `npm run dev`

### ❌ Authentication not working
**Solution**:
- Enable Email provider in Authentication → Providers
- Set Site URL to `http://localhost:3000`
- Add redirect URLs (see step 5 above)

## 🎉 After Setup

Once tables are created:

1. ✅ Sign up at http://localhost:3000/signup
2. ✅ Create your first draft
3. ✅ Schedule a post
4. ✅ Connect social media accounts (requires API keys)

## 📚 Additional Resources

- **Full Documentation**: `SUPABASE_SETUP.md`
- **Quick Start Guide**: `QUICK_START.md`
- **User Guide**: `docs/USER_GUIDE.md`

---

**Current Status**: 
- ✅ Environment configured
- ⏳ Waiting for SQL schema execution
- 🎯 Next: Run `schema-clean.sql` in Supabase dashboard

**Estimated Time**: 5 minutes to complete setup
