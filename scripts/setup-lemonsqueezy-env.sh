#!/bin/bash

# Script to set up LemonSqueezy environment variables in Vercel

echo "🍋 Setting up LemonSqueezy environment variables in Vercel"
echo ""
echo "This script will help you add the LemonSqueezy environment variables to your Vercel project."
echo ""

# Check if Vercel CLI is installed
if ! command -v vercel &> /dev/null; then
    echo "❌ Vercel CLI is not installed. Please install it first:"
    echo "   npm i -g vercel"
    exit 1
fi

# Prompt for environment selection
echo "Select environment to configure:"
echo "1) Development (Preview branches)"
echo "2) Production (main branch)"
echo "3) Both"
read -p "Enter choice (1-3): " ENV_CHOICE

# Set environment flags based on choice
case $ENV_CHOICE in
    1)
        ENV_FLAGS="--environment=preview"
        ENV_NAME="Preview"
        ;;
    2)
        ENV_FLAGS="--environment=production"
        ENV_NAME="Production"
        ;;
    3)
        ENV_FLAGS=""
        ENV_NAME="All environments"
        ;;
    *)
        echo "Invalid choice"
        exit 1
        ;;
esac

echo ""
echo "Adding LemonSqueezy variables to $ENV_NAME..."
echo ""

# Create temporary files for values
echo "eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiJ9.eyJhdWQiOiI5NGQ1OWNlZi1kYmI4LTRlYTUtYjE3OC1kMjU0MGZjZDY5MTkiLCJqdGkiOiIxODUzYmViNTI0YWNlNjNlZTQ3ZmZlOWQxNGUyZjVkZTRiYzFkNDExNmM0NzdkOTBiMzU3ZmU5MTU4YzA2ZGY5NmRjYTdjMzFiN2ZiYjc1YiIsImlhdCI6MTc1MTA0ODY0Ny42NDg0NiwibmJmIjoxNzUxMDQ4NjQ3LjY0ODQ4LCJleHAiOjIwNjY1ODE0NDcuNTk1MDY4LCJzdWIiOiI0MzQ1MDcxIiwic2NvcGVzIjpbXX0.ixeWy3rFxgNLVm_D51YtdX5TX0Iz-yO2vt2nJhtj6WTQYTWhKsFdltsSrr2oLHfBVxPwuR_XYcSgq2o1gFVD1rx7c0E2IYrXeGOg5sK22b251167BuVoi0lwgwVObdf6dBiBQITmlS1wSi5j_j8FlrwdhrOMIXEGIWjnN2fJxVDC0gGK5TQzhQUEanIi1W9uKqlYTZ6O8UfQ8e6n0ioSqX8rGXDukwLPZeKyJ6MeJU3IaWsR0-h0KSmD9mkyslae2Q4yD7ntBuTuJD9gN0q0aQWRQFijtBrUpYp2ARV2Roi5sTxvLViaqpjS29b05si4uBcNAHdnFPDXQnxk_5OFndUA4C-amF-WiCM41iuJQIkwpzZKaGaaaQ2nGMENinjbYIj-f1pb2Z5kmCG5j-VDqXHr2sy6ts03wUzwEB0AlidBwVp6qB2_UJ9XVh6zqJjpguoVUoqMiltdsOrdsq71IbeMCQXGvwEf3t0qi0hDDTAhnyyjPMCQTuW2RNK61_OY" > /tmp/lemonsqueezy_api_key.txt
echo "195464" > /tmp/lemonsqueezy_store_id.txt
echo "douxezpeezy" > /tmp/lemonsqueezy_webhook_secret.txt
echo "562383" > /tmp/lemonsqueezy_product_id.txt
echo "874614" > /tmp/lemonsqueezy_variant_id.txt

# Add environment variables based on environment choice
if [ "$ENV_CHOICE" = "1" ]; then
    # Preview only
    vercel env add LEMONSQUEEZY_API_KEY preview < /tmp/lemonsqueezy_api_key.txt
    vercel env add LEMONSQUEEZY_STORE_ID preview < /tmp/lemonsqueezy_store_id.txt
    vercel env add LEMONSQUEEZY_WEBHOOK_SECRET preview < /tmp/lemonsqueezy_webhook_secret.txt
    vercel env add LEMONSQUEEZY_PRODUCT_ID preview < /tmp/lemonsqueezy_product_id.txt
    vercel env add LEMONSQUEEZY_VARIANT_ID preview < /tmp/lemonsqueezy_variant_id.txt
elif [ "$ENV_CHOICE" = "2" ]; then
    # Production only
    vercel env add LEMONSQUEEZY_API_KEY production < /tmp/lemonsqueezy_api_key.txt
    vercel env add LEMONSQUEEZY_STORE_ID production < /tmp/lemonsqueezy_store_id.txt
    vercel env add LEMONSQUEEZY_WEBHOOK_SECRET production < /tmp/lemonsqueezy_webhook_secret.txt
    vercel env add LEMONSQUEEZY_PRODUCT_ID production < /tmp/lemonsqueezy_product_id.txt
    vercel env add LEMONSQUEEZY_VARIANT_ID production < /tmp/lemonsqueezy_variant_id.txt
else
    # Both environments
    vercel env add LEMONSQUEEZY_API_KEY production preview development < /tmp/lemonsqueezy_api_key.txt
    vercel env add LEMONSQUEEZY_STORE_ID production preview development < /tmp/lemonsqueezy_store_id.txt
    vercel env add LEMONSQUEEZY_WEBHOOK_SECRET production preview development < /tmp/lemonsqueezy_webhook_secret.txt
    vercel env add LEMONSQUEEZY_PRODUCT_ID production preview development < /tmp/lemonsqueezy_product_id.txt
    vercel env add LEMONSQUEEZY_VARIANT_ID production preview development < /tmp/lemonsqueezy_variant_id.txt
fi

# Clean up temporary files
rm -f /tmp/lemonsqueezy_*.txt

echo ""
echo "✅ LemonSqueezy environment variables added to $ENV_NAME!"
echo ""
echo "Next steps:"
echo "1. Verify variables in Vercel dashboard: https://vercel.com/[your-team]/doux/settings/environment-variables"
echo "2. Redeploy your application to use the new variables"
echo "3. Configure webhook URL in LemonSqueezy:"
echo "   - Staging: https://doux-staging.vercel.app/api/webhooks/lemonsqueezy"
echo "   - Production: https://doux.today/api/webhooks/lemonsqueezy"
echo ""