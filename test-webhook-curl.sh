#!/bin/bash

echo "🧪 Testing Lemon Squeezy Webhook Endpoint with curl"
echo ""

# Test 1: Missing signature (should return 401)
echo "Test 1: Missing signature..."
curl -X POST http://localhost:3000/api/webhooks/lemonsqueezy \
  -H "Content-Type: application/json" \
  -d '{"test": "data"}' \
  -w "\nHTTP Status: %{http_code}\n" \
  -s

echo ""
echo "Expected: 401"
echo ""

# Test 2: Invalid signature (should return 401)
echo "Test 2: Invalid signature..."
curl -X POST http://localhost:3000/api/webhooks/lemonsqueezy \
  -H "Content-Type: application/json" \
  -H "X-Signature: invalid-signature" \
  -d '{"test": "data"}' \
  -w "\nHTTP Status: %{http_code}\n" \
  -s

echo ""
echo "Expected: 401"
echo ""

# Test 3: Valid signature (should return 200)
echo "Test 3: Valid signature..."
SECRET="84fdae2fc2da0e6c5c64a4aaf61e821dee0"
PAYLOAD='{"meta":{"event_name":"order_created","custom_data":{"user_id":"single-user"}},"data":{"id":"test-order-123","attributes":{"status":"paid","customer_id":12345}}}'

# Generate signature using OpenSSL
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" -hex | cut -d' ' -f2)

curl -X POST http://localhost:3000/api/webhooks/lemonsqueezy \
  -H "Content-Type: application/json" \
  -H "X-Signature: $SIGNATURE" \
  -d "$PAYLOAD" \
  -w "\nHTTP Status: %{http_code}\n" \
  -s

echo ""
echo "Expected: 200"
echo ""
echo "✅ Tests complete!"