# Payment System Performance Optimization Guide

This guide documents the performance optimizations implemented in the Doux payment system and provides best practices for maintaining optimal performance.

## Overview

The payment system has been optimized with:
- **In-memory caching** with stale-while-revalidate pattern
- **Request deduplication** to prevent duplicate API calls
- **Database query optimization** with strategic indexes
- **Connection pooling** for efficient database connections
- **Performance monitoring** to track and identify bottlenecks

## Caching Strategy

### 1. Credit Status Caching

Credit status checks are cached for 30 seconds with a 60-second stale window:

```typescript
// Cache configuration
CREDIT_STATUS_TTL = 30 * 1000; // 30 seconds fresh
CREDIT_STATUS_STALE_TTL = 60 * 1000; // 60 seconds stale
```

**Benefits:**
- Reduces database load by ~90% for credit checks
- Sub-millisecond response times for cached hits
- Graceful degradation with stale-while-revalidate

### 2. Subscription Status Caching

Subscription data is cached for 5 minutes:

```typescript
SUBSCRIPTION_STATUS_TTL = 5 * 60 * 1000; // 5 minutes
```

**Benefits:**
- Reduces expensive subscription queries
- Suitable for data that changes infrequently

### 3. Cache Invalidation

Cache is automatically invalidated when:
- Credits are used (`useCredit` function)
- Subscription status changes (webhook processing)
- Manual invalidation via `invalidateCreditCache()`

## Database Optimizations

### 1. Strategic Indexes

```sql
-- Composite index for credit checks (most common query)
CREATE INDEX idx_user_credits_status_check 
ON user_credits(user_id, credits_reset_at, credits_used, daily_limit);

-- Covering index for subscription queries
CREATE INDEX idx_user_credits_subscription_covering 
ON user_credits(user_id, subscription_tier, subscription_status) 
INCLUDE (customer_id, subscription_expires_at);

-- Partial index for active Pro subscriptions
CREATE INDEX idx_user_credits_active_pro 
ON user_credits(user_id, subscription_expires_at) 
WHERE subscription_tier = 'pro' AND subscription_status = 'active';
```

### 2. Materialized Views

For frequently accessed data, use the materialized view:

```sql
-- Refresh every minute via cron job
SELECT refresh_credit_status_view();
```

### 3. Connection Pooling

Configure your database connection with pooling:

```typescript
const supabase = createClient(url, key, {
  db: {
    schema: 'public',
  },
  global: {
    headers: {
      'x-connection-pool': 'payment-system',
    },
  },
});
```

## Request Deduplication

### 1. API Request Deduplication

The payment cache prevents duplicate concurrent requests:

```typescript
// Multiple simultaneous calls return the same promise
const result1 = checkCredits(userId); // Makes API call
const result2 = checkCredits(userId); // Returns same promise
const result3 = checkCredits(userId); // Returns same promise
```

### 2. Webhook Deduplication

The webhook queue prevents duplicate processing:

```typescript
// Duplicate webhooks are automatically filtered
webhookQueue.enqueue(eventId, eventType, payload);
```

**Features:**
- 5-minute deduplication window
- Automatic retry with exponential backoff
- Queue size limits to prevent memory issues

## Performance Monitoring

### 1. Built-in Metrics

Access performance metrics via:

```typescript
const metrics = getPerformanceMetrics();
console.log(metrics);
// {
//   metrics: {
//     checkCredits: {
//       count: 1000,
//       avgDuration: 2.5,
//       p95Duration: 5,
//       p99Duration: 10,
//       cacheHitRate: 92.5
//     }
//   },
//   cacheStats: { size: 45, hits: 925, misses: 75 }
// }
```

### 2. Database Query Monitoring

Enable query performance logging:

```sql
-- Log slow queries automatically
SELECT log_query_performance('checkCredits', 125, user_id, false);

-- View performance summary
SELECT * FROM payment_performance_summary;
```

### 3. Alert Thresholds

Monitor these key metrics:
- **Cache hit rate**: Should be >90% for credit checks
- **P95 response time**: Should be <50ms for cached, <200ms for uncached
- **Webhook processing time**: Should be <500ms per webhook
- **Queue depth**: Should be <100 pending webhooks

## Best Practices

### 1. Credit Checking

```typescript
// ❌ Bad: Multiple database calls
const canUse1 = await checkCredits(userId);
const canUse2 = await checkCredits(userId);
const canUse3 = await checkCredits(userId);

// ✅ Good: Leverage caching
const canUse = await checkCredits(userId); // Subsequent calls use cache
```

### 2. Webhook Processing

```typescript
// ❌ Bad: Process webhooks synchronously
await processWebhook(payload);

// ✅ Good: Use the queue system
await webhookQueue.enqueue(eventId, eventType, payload);
```

### 3. Subscription Updates

```typescript
// ❌ Bad: Direct database update without cache invalidation
await supabase.from('user_credits').update({ subscription_tier: 'pro' });

// ✅ Good: Use provided functions that handle caching
await updateSubscriptionStatus(userId, 'pro');
invalidateCreditCache(userId);
```

## Load Testing Recommendations

### 1. Test Scenarios

1. **High-frequency credit checks**: 1000 req/s
2. **Concurrent webhook processing**: 100 webhooks/s
3. **Cache invalidation storms**: 50 updates/s
4. **Mixed workload**: 80% reads, 20% writes

### 2. Performance Targets

- **Credit check latency**: P50 < 5ms, P99 < 50ms
- **Webhook processing**: P50 < 200ms, P99 < 1s
- **Database connections**: < 50% of pool capacity
- **Memory usage**: < 500MB for cache

### 3. Load Testing Tools

```bash
# Example using k6
k6 run --vus 100 --duration 30s payment-load-test.js

# Example using Apache Bench
ab -n 10000 -c 100 https://your-api/credits/check
```

## Troubleshooting

### 1. High Database Load

**Symptoms**: Slow queries, connection pool exhaustion

**Solutions**:
- Check cache hit rates: `getPerformanceMetrics()`
- Ensure materialized view is refreshing: `SELECT * FROM mv_current_credit_status LIMIT 1;`
- Review slow query log: `SELECT * FROM payment_performance_summary;`

### 2. Memory Issues

**Symptoms**: Increasing memory usage, OOM errors

**Solutions**:
- Clear old cache entries: `paymentCache.clearAll()`
- Check webhook queue size: `webhookQueue.getStats()`
- Review cache configuration (reduce TTL if needed)

### 3. Webhook Processing Delays

**Symptoms**: Webhooks backing up, stale subscription data

**Solutions**:
- Check queue stats: `webhookQueue.getStats()`
- Review webhook error logs: `SELECT * FROM critical_payment_events;`
- Ensure webhook deduplication is working

## Maintenance Tasks

### Daily
- Review performance metrics dashboard
- Check for critical payment events
- Monitor cache hit rates

### Weekly
- Clean up old payment data: `SELECT cleanup_old_payment_data(90);`
- Analyze database tables: `ANALYZE user_credits, subscription_events;`
- Review slow query patterns

### Monthly
- Review and optimize slow queries
- Update database statistics
- Capacity planning based on growth

## Optimization Checklist

- [ ] Caching enabled and configured
- [ ] Database indexes created
- [ ] Materialized view refresh scheduled
- [ ] Connection pooling configured
- [ ] Performance monitoring enabled
- [ ] Webhook deduplication active
- [ ] Load testing completed
- [ ] Alert thresholds configured
- [ ] Maintenance tasks scheduled

## Further Optimizations

Consider these advanced optimizations for scale:

1. **Redis/Memcached**: For distributed caching across multiple servers
2. **Read replicas**: For scaling read-heavy workloads
3. **Webhook workers**: Dedicated workers for webhook processing
4. **CDN**: For static subscription data
5. **GraphQL**: For efficient data fetching with field-level caching