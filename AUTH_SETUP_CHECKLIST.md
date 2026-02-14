# 🔐 Authentication Setup Checklist

If you're getting errors during signup/login, follow these steps:

## ✅ Step 1: Enable Email Authentication

1. Go to Supabase Dashboard:
   ```
   https://supabase.com/dashboard/project/jenfiuhfmnlylbizfhzd
   ```

2. Click **Authentication** → **Providers** in the left sidebar

3. Find **Email** provider and ensure it's **ENABLED** (toggle should be ON)

4. Configure Email Settings:
   - **Enable Email Confirmations**: Toggle OFF for development (or ON if you want email verification)
   - **Enable Email OTP**: Can be OFF for password-based auth
   - **Secure Email Change**: Can be OFF for development

5. Click **Save**

## ✅ Step 2: Configure Site URL

1. In Supabase Dashboard, go to **Authentication** → **URL Configuration**

2. Set **Site URL**:
   ```
   http://localhost:3000
   ```

3. Add **Redirect URLs** (click "Add URL" for each):
   ```
   http://localhost:3000
   http://localhost:3000/auth/callback
   http://localhost:3000/connections/callback
   http://localhost:3000/dashboard
   ```

4. Click **Save**

## ✅ Step 3: Check Email Templates (Optional)

If email confirmations are enabled:

1. Go to **Authentication** → **Email Templates**

2. Verify these templates exist:
   - Confirm signup
   - Magic Link
   - Change Email Address
   - Reset Password

3. Make sure the redirect URLs in templates point to `http://localhost:3000`

## ✅ Step 4: Disable Email Confirmation for Testing

For easier testing during development:

1. Go to **Authentication** → **Providers** → **Email**

2. **Disable** "Confirm email" option

3. This allows users to sign up without email verification

4. Click **Save**

## ✅ Step 5: Check Rate Limiting

If you're testing repeatedly:

1. Go to **Authentication** → **Rate Limits**

2. Temporarily increase limits or disable for development:
   - Sign up: 100 per hour
   - Sign in: 100 per hour
   - Password reset: 100 per hour

## ✅ Step 6: Verify Environment Variables

Check your `.env.local` file has correct values:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://jenfiuhfmnlylbizfhzd.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_uZS0G842ciDra0Or6FqZsg_0vFisTJm
```

## ✅ Step 7: Restart Dev Server

After making changes:

```bash
# Stop the current server (Ctrl+C)
# Then restart:
npm run dev
```

## 🐛 Common Errors and Solutions

### Error: "Invalid login credentials"
**Solution**: 
- Check email/password are correct
- Verify user exists in Authentication → Users
- Try resetting password

### Error: "Email not confirmed"
**Solution**: 
- Disable email confirmation (see Step 4)
- Or check your email for confirmation link

### Error: "User already registered"
**Solution**: 
- User already exists, try logging in instead
- Or use a different email address

### Error: "Invalid API key"
**Solution**: 
- Verify `.env.local` has correct `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Restart dev server after changing env variables

### Error: "Failed to create profile"
**Solution**: 
- Verify `profiles` table exists (run `npm run verify-supabase`)
- Check RLS policies are set up correctly
- Verify user has permission to insert into profiles table

### Error: "Network request failed"
**Solution**: 
- Check internet connection
- Verify Supabase project is active
- Check if Supabase is experiencing downtime

## 🧪 Test Authentication

### Test Signup:

1. Go to: http://localhost:3000/signup
2. Enter email: `test@example.com`
3. Enter password: `password123`
4. Confirm password: `password123`
5. Click "Sign Up"
6. Should redirect to dashboard

### Test Login:

1. Go to: http://localhost:3000/login
2. Enter the same credentials
3. Click "Sign In"
4. Should redirect to dashboard

### Verify in Supabase:

1. Go to **Authentication** → **Users**
2. You should see your test user listed
3. Go to **Table Editor** → **profiles**
4. You should see a profile row for your user

## 📝 Debug Steps

If still having issues:

1. **Open Browser Console** (F12)
   - Look for error messages
   - Check Network tab for failed requests

2. **Check Supabase Logs**
   - Go to **Logs** → **Auth Logs** in Supabase dashboard
   - Look for recent authentication attempts
   - Check for error messages

3. **Verify Database**
   ```bash
   npm run verify-supabase
   ```
   - Should show all tables exist
   - Should show authentication is working

4. **Test Supabase Connection**
   - Open browser console on your app
   - Run: `console.log(window.location.origin)`
   - Should match your Site URL in Supabase

## 🆘 Still Having Issues?

Share the following information:

1. **Error message** from browser console
2. **Network request** details (from Network tab)
3. **Supabase auth logs** (from Supabase dashboard)
4. **Steps to reproduce** the error

This will help identify the exact issue!
