# 🔧 Fix "Failed to fetch" Error

## Problem
The error "Failed to fetch" means the Supabase client can't connect. This is usually because:
1. The API key is incomplete or wrong
2. CORS is not configured
3. The Supabase project is not accessible

## Solution: Get the Correct API Key

### Step 1: Get Your Full Anon Key

1. Go to: https://supabase.com/dashboard/project/jenfiuhfmnlylbizfhzd

2. Click **Settings** (gear icon) in the left sidebar

3. Click **API** in the settings menu

4. Find the **Project API keys** section

5. Copy the **"anon" "public"** key (NOT the service_role key!)
   - It's a VERY LONG key (200+ characters)
   - It starts with `eyJ...`
   - Example format: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6...`

### Step 2: Update .env.local

Open `aws/.env.local` and replace the NEXT_PUBLIC_SUPABASE_ANON_KEY line with your full key:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://jenfiuhfmnlylbizfhzd.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.YOUR_FULL_KEY_HERE...
```

### Step 3: Restart Dev Server

```bash
# Stop the server (Ctrl+C in terminal)
# Then restart:
npm run dev
```

### Step 4: Test Again

Go to http://localhost:3000/signup and try signing up again.

## Alternative: Check Project URL

Also verify your project URL is correct:

1. In Supabase dashboard, go to **Settings** → **API**
2. Check the **Project URL** matches: `https://jenfiuhfmnlylbizfhzd.supabase.co`
3. If different, update `.env.local` with the correct URL

## Verify Configuration

After updating, run:

```bash
npm run verify-supabase
```

Should show:
- ✅ Connection successful
- ✅ All tables exist

## Still Having Issues?

If you still get "Failed to fetch":

1. **Check Supabase Project Status**
   - Go to dashboard and verify project is active
   - Check if there are any service disruptions

2. **Check Network Tab in Browser**
   - Open DevTools (F12)
   - Go to Network tab
   - Try signing up
   - Look for the failed request
   - Check the error details

3. **Verify CORS Settings**
   - In Supabase dashboard, go to **Settings** → **API**
   - Scroll to **CORS Configuration**
   - Add `http://localhost:3000` if not present

4. **Check Firewall/Antivirus**
   - Some firewalls block Supabase connections
   - Try temporarily disabling to test

## Quick Test

To verify your API key works, open browser console on your app and run:

```javascript
fetch('https://jenfiuhfmnlylbizfhzd.supabase.co/rest/v1/', {
  headers: {
    'apikey': 'YOUR_ANON_KEY_HERE',
    'Authorization': 'Bearer YOUR_ANON_KEY_HERE'
  }
})
.then(r => r.json())
.then(console.log)
.catch(console.error)
```

If this works, your key is correct!
