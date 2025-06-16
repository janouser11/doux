# 🚀 Vercel Deployment Guide

## Prerequisites

1. **Supabase Project**: Set up your Supabase database
2. **Claude API Key**: Get your API key from Anthropic
3. **Strong Password**: Choose a secure password for app access

## 1. Initial Vercel Setup

### Install Vercel CLI
```bash
npm install -g vercel
```

### Login to Vercel
```bash
vercel login
```

### Link Your Project
```bash
vercel link
```

## 2. Environment Variables Setup

You need to set these environment variables in Vercel:

### 🔐 **REQUIRED - Security**
```bash
SITE_PASSWORD=YourStrongPassword123!
SESSION_SECRET=your-32-character-random-string-here
```

### 🗄️ **REQUIRED - Database**
```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_KEY=your-service-key
```

### 🤖 **REQUIRED - AI**
```bash
CLAUDE_API_KEY=sk-ant-your-claude-key
```

### 🌐 **REQUIRED - App**
```bash
NEXT_PUBLIC_APP_URL=https://your-app.vercel.app
NODE_ENV=production
```

## 3. Set Environment Variables in Vercel

### Option A: Via Vercel Dashboard
1. Go to [vercel.com/dashboard](https://vercel.com/dashboard)
2. Select your project
3. Go to **Settings** → **Environment Variables**
4. Add each variable above

### Option B: Via CLI
```bash
# Set each environment variable
vercel env add SITE_PASSWORD
vercel env add SESSION_SECRET
vercel env add NEXT_PUBLIC_SUPABASE_URL
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY
vercel env add SUPABASE_SERVICE_KEY
vercel env add CLAUDE_API_KEY
vercel env add NEXT_PUBLIC_APP_URL
vercel env add NODE_ENV
```

## 4. Deploy

### First Deployment
```bash
vercel --prod
```

### Automatic Deployments
After setup, every push to `main` branch will automatically deploy via GitHub Actions.

## 5. Security Best Practices

### 🔒 **Password Security**
- Use a strong password (12+ characters, mixed case, numbers, symbols)
- Don't share the password in code or commits
- Consider using a password manager

### 🔑 **API Key Security**
- Never commit API keys to git
- Rotate keys periodically
- Monitor API usage in Anthropic dashboard

### 🛡️ **Session Security**
- Generate a random 32-character SESSION_SECRET
- Use `openssl rand -hex 32` to generate one

## 6. Verification Steps

After deployment:

1. **Visit your app**: `https://your-app.vercel.app`
2. **Test authentication**: Enter your password (required in production)
3. **Test chat functionality**: Create a task via chat
4. **Check task management**: View and delete tasks
5. **Verify version display**: Should show current version in header (no "DEV MODE" badge)

### 🔧 **Development vs Production**

**Local Development:**
- Authentication is **bypassed** automatically
- Header shows "DEV MODE" badge
- Direct access to app without password

**Production Deployment:**
- Authentication is **required**
- Password protection active
- No "DEV MODE" badge shown

## 7. Troubleshooting

### Common Issues

**Authentication fails**
- Check `SITE_PASSWORD` is set correctly
- Verify `SESSION_SECRET` is 32 characters

**Chat doesn't work**
- Verify `CLAUDE_API_KEY` is valid
- Check Anthropic API dashboard for usage

**Tasks don't save**
- Verify all Supabase environment variables
- Check database is properly set up with `database.sql`

**Build fails**
- Check all required environment variables are set
- Verify TypeScript passes: `npm run typecheck`

### Debug Commands
```bash
# Check environment variables in Vercel
vercel env ls

# Check build logs
vercel logs

# Re-deploy
vercel --prod --force
```

## 8. Monitoring

After deployment, monitor:
- **Vercel Dashboard**: Performance and errors
- **Supabase Dashboard**: Database usage
- **Anthropic Dashboard**: API usage and costs

## 🎉 You're Ready!

Your secure, production-ready Doux task manager is now deployed with:
- ✅ Password-protected access
- ✅ Encrypted sessions
- ✅ Rate limiting
- ✅ Automatic deployments
- ✅ Smart versioning

**App URL**: `https://your-app.vercel.app`