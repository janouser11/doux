# Doux Payment System Developer Guide

This guide provides technical documentation for developers working with the Doux payment system.

## Table of Contents

1. [System Architecture](#system-architecture)
2. [API Endpoints](#api-endpoints)
3. [Database Schema](#database-schema)
4. [Testing Procedures](#testing-procedures)
5. [Deployment Instructions](#deployment-instructions)
6. [Rollback Procedures](#rollback-procedures)
7. [Common Issues and Solutions](#common-issues-and-solutions)

## System Architecture

### Overview

The payment system is built with:
- **Payment Processor**: LemonSqueezy
- **Database**: Supabase (PostgreSQL)
- **Backend**: Next.js API Routes
- **Credit System**: Database-backed with automatic daily reset
- **Webhook Processing**: Queue-based with deduplication

### Component Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Frontend UI   │────▶│  Next.js API     │────▶│   Supabase DB   │
│  Credit Display │     │   Routes         │     │  Credit Tables  │
│  Upgrade Flow   │     │                  │     │                 │
└─────────────────┘     └──────────────────┘     └─────────────────┘
                               │                           ▲
                               ▼                           │
                        ┌──────────────────┐              │
                        │  LemonSqueezy    │              │
                        │  Checkout/API    │──────────────┘
                        └──────────────────┘    (webhooks)
```

### Key Components

1. **Credit Management** (`/src/lib/payment-credits.ts`)
   - Check credit availability
   - Deduct credits on AI usage
   - Initialize new users
   - Handle subscription status

2. **Webhook Processing** (`/src/lib/webhook-queue.ts`)
   - Queue-based processing with retries
   - Deduplication to prevent double processing
   - Dead letter queue for failed webhooks
   - Automatic cleanup of old entries

3. **Payment Logger** (`/src/lib/payment-logger.ts`)
   - Structured logging for all payment events
   - Credit usage tracking
   - Error monitoring
   - Performance metrics

4. **Cache Layer** (`/src/lib/payment-cache.ts`)
   - Redis-compatible caching for credit checks
   - 60-second TTL for credit status
   - Automatic invalidation on credit use

## API Endpoints

### Credit Management

#### GET `/api/credits`
Check current credit status for authenticated user.

**Response:**
```json
{
  "can_use_ai": true,
  "credits_used": 3,
  "daily_limit": 10,
  "subscription_tier": "free",
  "reset_at": "2024-01-01T00:00:00Z",
  "remaining": 7
}
```

#### GET `/api/user/credits`
Alternative endpoint with NextAuth integration.

**Response:** Same as `/api/credits`

### Subscription Management

#### POST `/api/subscription/checkout`
Create a LemonSqueezy checkout session.

**Request:**
```json
{
  "returnUrl": "https://doux.today/settings"
}
```

**Response:**
```json
{
  "checkoutUrl": "https://lemonsqueezy.com/checkout/...",
  "checkoutId": "checkout_123"
}
```

#### GET `/api/subscription/status`
Get current subscription details.

**Response:**
```json
{
  "subscription_tier": "pro",
  "subscription_status": "active",
  "subscription_id": "sub_123",
  "current_period_end": "2024-02-01T00:00:00Z",
  "cancel_at_period_end": false,
  "payment_method": {
    "card_brand": "visa",
    "card_last_four": "4242"
  }
}
```

#### POST `/api/subscription/cancel`
Cancel subscription at end of billing period.

**Response:**
```json
{
  "success": true,
  "message": "Subscription will cancel at end of period",
  "cancel_at": "2024-02-01T00:00:00Z"
}
```

#### GET `/api/subscription/invoices`
Retrieve billing history.

**Response:**
```json
{
  "invoices": [
    {
      "id": "inv_123",
      "amount": 999,
      "currency": "usd",
      "status": "paid",
      "created_at": "2024-01-01T00:00:00Z",
      "invoice_url": "https://lemonsqueezy.com/invoice/..."
    }
  ]
}
```

#### POST `/api/subscription/update-payment`
Get URL to update payment method.

**Response:**
```json
{
  "updateUrl": "https://lemonsqueezy.com/billing/..."
}
```

### Webhook Handling

#### POST `/api/webhooks/lemonsqueezy`
Receive and process LemonSqueezy webhooks.

**Headers Required:**
- `x-signature`: HMAC signature for verification

**Handled Events:**
- `subscription_created`
- `subscription_updated`
- `subscription_cancelled`
- `subscription_resumed`
- `subscription_expired`
- `subscription_payment_success`
- `subscription_payment_failed`

### Admin Endpoints

#### GET `/api/admin/payment-metrics`
Payment system metrics (admin only).

**Response:**
```json
{
  "metrics": {
    "total_users": 1000,
    "pro_users": 150,
    "credits_used_today": 5230,
    "revenue_mtd": 149850
  },
  "credit_usage": {
    "free_tier": { "users": 850, "credits_used": 3230 },
    "pro_tier": { "users": 150, "credits_used": 2000 }
  }
}
```

#### GET `/api/health/payments`
Payment system health check.

**Response:**
```json
{
  "status": "healthy",
  "checks": {
    "database": "connected",
    "lemonsqueezy": "reachable",
    "webhook_queue": "operational",
    "cache": "connected"
  }
}
```

## Database Schema

### Tables

#### `user_credits`
Primary table for credit tracking and subscription status.

```sql
CREATE TABLE user_credits (
  user_id UUID REFERENCES auth.users(id),
  subscription_tier TEXT DEFAULT 'free',
  daily_limit INTEGER DEFAULT 10,
  credits_used INTEGER DEFAULT 0,
  last_reset TIMESTAMPTZ DEFAULT NOW(),
  subscription_id TEXT,
  subscription_status TEXT,
  customer_id TEXT,
  variant_id TEXT,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `subscription_events`
Webhook event history for debugging and audit.

```sql
CREATE TABLE subscription_events (
  id SERIAL PRIMARY KEY,
  event_id TEXT UNIQUE NOT NULL,
  event_type TEXT NOT NULL,
  user_id UUID,
  subscription_id TEXT,
  payload JSONB NOT NULL,
  processed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `payment_methods`
Store payment method info for display.

```sql
CREATE TABLE payment_methods (
  id SERIAL PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  card_brand TEXT,
  card_last_four TEXT,
  is_default BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Database Functions

#### `can_use_ai_operation(user_id)`
Check if user has credits available.

```sql
-- Returns record with credit status
-- Automatically handles daily reset
-- Initializes new users
```

#### `use_ai_credit(user_id)`
Deduct one credit from user.

```sql
-- Returns updated credit status
-- Enforces daily limits
-- Thread-safe with row locking
```

#### `update_subscription_status(...)`
Handle webhook subscription updates.

```sql
-- Updates user_credits table
-- Manages payment methods
-- Handles all subscription states
```

### Indexes and Performance

```sql
-- Optimized indexes for common queries
CREATE INDEX idx_user_credits_user_id ON user_credits(user_id);
CREATE INDEX idx_user_credits_reset ON user_credits(last_reset);
CREATE INDEX idx_subscription_events_user ON subscription_events(user_id);
CREATE INDEX idx_payment_methods_user ON payment_methods(user_id);
```

## Testing Procedures

### Unit Tests

Located in `/src/__tests__/`

```bash
# Run payment-specific tests
npm test payment

# Run with coverage
npm run test:ci
```

Key test files:
- `api/payment-system.test.ts` - API endpoint tests
- `lib/payment-credits.test.ts` - Credit management tests
- `integration/payment-integration.test.ts` - Full flow tests

### Integration Testing

1. **Setup test environment:**
```bash
npm run setup-payment-testing
```

2. **Run integration tests:**
```bash
npm run test:integration
```

3. **Load testing:**
```bash
npm run payment:load-test
```

### Testing Checklist

- [ ] Credit allocation for new users
- [ ] Credit deduction on AI usage
- [ ] Daily reset at midnight UTC
- [ ] Subscription creation flow
- [ ] Webhook processing
- [ ] Payment method updates
- [ ] Subscription cancellation
- [ ] Edge cases (network failures, race conditions)

### Test Mode

Set `TEST_MODE=true` in environment to:
- Use LemonSqueezy test mode
- Enable detailed logging
- Skip certain validations
- Use test webhook signatures

## Deployment Instructions

### Prerequisites

1. **Environment Variables**
```env
# LemonSqueezy Configuration
LEMONSQUEEZY_API_KEY=your_api_key
LEMONSQUEEZY_STORE_ID=your_store_id
LEMONSQUEEZY_WEBHOOK_SECRET=your_webhook_secret
LEMONSQUEEZY_PRODUCT_ID=your_product_id
LEMONSQUEEZY_VARIANT_ID=your_variant_id

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_url
SUPABASE_SERVICE_KEY=your_service_key

# Redis Cache (optional)
REDIS_URL=your_redis_url
```

2. **Database Migration**
```bash
# Run migration scripts in order
psql $DATABASE_URL < sql/payment-system-migration.sql
psql $DATABASE_URL < sql/payment-monitoring-migration.sql
psql $DATABASE_URL < sql/payment-performance-optimization.sql
```

3. **Verify Migration**
```bash
psql $DATABASE_URL < sql/payment-system-verify.sql
```

### Deployment Steps

1. **Pre-deployment:**
   - Backup database
   - Review environment variables
   - Test webhook endpoint locally
   - Verify LemonSqueezy product setup

2. **Deploy application:**
```bash
# Using the deploy script
npm run deploy

# Or manual deployment
git checkout main
git pull
npm run build
# Deploy to your platform
```

3. **Post-deployment:**
   - Configure webhook URL in LemonSqueezy
   - Test checkout flow
   - Verify credit system
   - Monitor logs for errors

### LemonSqueezy Setup

1. **Create Product:**
   - Name: "Doux Pro"
   - Price: $9.99/month
   - Billing cycle: Monthly

2. **Configure Webhooks:**
   - URL: `https://your-domain.com/api/webhooks/lemonsqueezy`
   - Events: All subscription events
   - Get webhook secret for env vars

3. **Test Mode:**
   - Use test mode for staging
   - Test cards: 4242 4242 4242 4242
   - Verify webhook delivery

## Rollback Procedures

### Quick Rollback

If issues arise after deployment:

1. **Immediate rollback:**
```bash
# Revert application code
git revert HEAD
npm run deploy

# Or use platform-specific rollback
```

2. **Database rollback:**
```bash
# Run rollback script
psql $DATABASE_URL < sql/payment-system-rollback.sql
```

### Partial Rollback

To disable payments without full rollback:

1. **Set environment variable:**
```env
DISABLE_PAYMENTS=true
```

2. **This will:**
   - Allow all AI operations without credit checks
   - Hide payment UI elements
   - Return mock data from payment endpoints

### Data Recovery

If data corruption occurs:

1. **Check backups:**
```sql
-- View subscription event history
SELECT * FROM subscription_events 
WHERE created_at > NOW() - INTERVAL '1 day'
ORDER BY created_at DESC;
```

2. **Rebuild credit status:**
```sql
-- Reconstruct from events
SELECT update_subscription_status(
  p_user_id := user_id,
  p_subscription_id := subscription_id,
  -- ... other params from latest event
) FROM subscription_events
WHERE event_type = 'subscription_updated';
```

## Common Issues and Solutions

### Issue: Credits not resetting

**Symptoms:** Users report credits not resetting at midnight

**Diagnosis:**
```sql
-- Check last reset time
SELECT user_id, last_reset, credits_used 
FROM user_credits 
WHERE last_reset < CURRENT_DATE;
```

**Solution:**
```sql
-- Force reset
UPDATE user_credits 
SET credits_used = 0, last_reset = NOW() 
WHERE last_reset < CURRENT_DATE;
```

### Issue: Webhook failures

**Symptoms:** Subscriptions not updating after payment

**Diagnosis:**
```bash
# Check webhook logs
curl https://your-domain.com/api/webhooks/lemonsqueezy
```

**Solution:**
1. Verify webhook secret
2. Check signature validation
3. Manually replay webhooks from LemonSqueezy

### Issue: Race conditions

**Symptoms:** Credits over-deducted or duplicate webhooks processed

**Solution:**
- Database uses row-level locking
- Webhook queue has deduplication
- If issues persist, check:
  ```sql
  -- Find duplicate events
  SELECT event_id, COUNT(*) 
  FROM subscription_events 
  GROUP BY event_id 
  HAVING COUNT(*) > 1;
  ```

### Issue: Performance degradation

**Symptoms:** Slow credit checks or timeouts

**Diagnosis:**
```sql
-- Check query performance
EXPLAIN ANALYZE 
SELECT * FROM can_use_ai_operation('user-id');
```

**Solution:**
1. Verify indexes exist
2. Enable Redis cache
3. Check connection pooling
4. Consider read replicas

### Monitoring Queries

```sql
-- Daily credit usage
SELECT 
  subscription_tier,
  COUNT(*) as users,
  SUM(credits_used) as total_credits
FROM user_credits
GROUP BY subscription_tier;

-- Subscription health
SELECT 
  subscription_status,
  COUNT(*) as count
FROM user_credits
WHERE subscription_id IS NOT NULL
GROUP BY subscription_status;

-- Recent errors
SELECT * FROM subscription_events
WHERE payload->>'error' IS NOT NULL
ORDER BY created_at DESC
LIMIT 10;
```

## Security Considerations

1. **Webhook Validation**: Always verify signatures
2. **Rate Limiting**: Implement on all payment endpoints
3. **PCI Compliance**: Never store full card numbers
4. **Audit Trail**: Keep all subscription events
5. **Access Control**: Admin endpoints require authentication

## Performance Optimization

1. **Caching Strategy**:
   - Cache credit status for 60 seconds
   - Invalidate on credit use
   - Use Redis for production

2. **Database Optimization**:
   - Proper indexes on all foreign keys
   - Partitioning for event tables (future)
   - Connection pooling configured

3. **Webhook Processing**:
   - Queue-based with retries
   - Batch processing where possible
   - Dead letter queue for failures

## Development Workflow

1. **Feature Branch**:
```bash
git checkout -b feature/payment-enhancement
```

2. **Test Locally**:
```bash
# Use test mode
TEST_MODE=true npm run dev
```

3. **Run Tests**:
```bash
npm run test:payment
```

4. **Deploy to Staging**:
```bash
git push origin feature/payment-enhancement
# Create PR to dev branch
```

5. **Production Deploy**:
```bash
# After staging validation
# Create PR from dev to main
```

## Support and Debugging

### Debug Mode

Enable detailed logging:
```env
PAYMENT_DEBUG=true
```

### Common Debug Commands

```bash
# Check webhook queue
curl http://localhost:3000/api/webhooks/lemonsqueezy

# Test credit check
curl http://localhost:3000/api/credits \
  -H "Cookie: session=..."

# Force webhook replay
curl -X POST http://localhost:3000/api/admin/replay-webhook \
  -H "Content-Type: application/json" \
  -d '{"eventId": "evt_123"}'
```

### Log Analysis

```bash
# Payment-specific logs
grep "payment:" logs/application.log

# Credit usage patterns
grep "credit_used" logs/application.log | \
  awk '{print $4}' | sort | uniq -c

# Webhook processing
grep "webhook_received" logs/application.log
```

## Conclusion

The Doux payment system is designed to be:
- **Reliable**: Queue-based processing with retries
- **Scalable**: Cached operations and optimized queries
- **Maintainable**: Comprehensive logging and monitoring
- **Secure**: Validated webhooks and secure storage

For additional support or questions, consult the operations guide or contact the development team.