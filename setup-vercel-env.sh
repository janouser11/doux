#!/bin/bash

echo "🔧 Setting up Vercel Environment Variables"
echo "==========================================="

# Check if vercel is authenticated
if ! vercel whoami > /dev/null 2>&1; then
    echo "❌ Please run 'vercel login' first"
    exit 1
fi

# Check if project is linked
if [ ! -d ".vercel" ]; then
    echo "❌ Please run 'vercel link' first"
    exit 1
fi

echo ""
echo "📝 You'll need to provide the following environment variables:"
echo ""

# Security variables
echo "🔐 Security Variables:"
read -p "SITE_PASSWORD (your app password): " SITE_PASSWORD
read -p "SESSION_SECRET (32 random characters): " SESSION_SECRET

echo ""
echo "🗄️ Database Variables:"
read -p "NEXT_PUBLIC_SUPABASE_URL: " SUPABASE_URL
read -p "NEXT_PUBLIC_SUPABASE_ANON_KEY: " SUPABASE_ANON_KEY
read -p "SUPABASE_SERVICE_KEY: " SUPABASE_SERVICE_KEY

echo ""
echo "🤖 AI Variables:"
read -p "CLAUDE_API_KEY: " CLAUDE_API_KEY

echo ""
echo "🌐 App Variables:"
read -p "NEXT_PUBLIC_APP_URL (your Vercel app URL): " APP_URL

echo ""
echo "⏳ Setting environment variables in Vercel..."

# Set each environment variable
vercel env add SITE_PASSWORD production <<< "$SITE_PASSWORD"
vercel env add SESSION_SECRET production <<< "$SESSION_SECRET"
vercel env add NEXT_PUBLIC_SUPABASE_URL production <<< "$SUPABASE_URL"
vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production <<< "$SUPABASE_ANON_KEY"
vercel env add SUPABASE_SERVICE_KEY production <<< "$SUPABASE_SERVICE_KEY"
vercel env add CLAUDE_API_KEY production <<< "$CLAUDE_API_KEY"
vercel env add NEXT_PUBLIC_APP_URL production <<< "$APP_URL"
vercel env add NODE_ENV production <<< "production"

echo ""
echo "✅ Environment variables set successfully!"
echo ""
echo "🚀 Ready to deploy! Run:"
echo "   vercel --prod"
echo ""