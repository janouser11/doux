# Doux Payment System Operations Guide

This guide provides operational procedures for maintaining and troubleshooting the Doux payment system in production.

## Table of Contents

1. [System Monitoring](#system-monitoring)
2. [Handling Webhook Failures](#handling-webhook-failures)
3. [Manual Credit Adjustments](#manual-credit-adjustments)
4. [Subscription Troubleshooting](#subscription-troubleshooting)
5. [Emergency Procedures](#emergency-procedures)
6. [Maintenance Tasks](#maintenance-tasks)
7. [Incident Response](#incident-response)

## System Monitoring

### Key Metrics to Monitor

#### 1. Credit Usage Metrics
Monitor these metrics hourly:

```sql
-- Real-time credit usage
SELECT 
  DATE_TRUNC('hour', NOW()) as hour,
  subscription_tier,
  COUNT(DISTINCT user_id) as active_users,
  SUM(credits_used) as total_credits,
  AVG(credits_used) as avg_credits_per_user
FROM user_credits
WHERE last_reset >= CURRENT_DATE
GROUP BY subscription_tier;
```

**Alert Thresholds:**
- Free tier avg > 8 credits/user (80% usage)
- Pro tier avg > 80 credits/user (80% usage)
- Sudden spike: >200% normal usage

#### 2. Subscription Health
Check every 30 minutes:

```sql
-- Subscription status distribution
SELECT 
  subscription_status,
  COUNT(*) as count,
  COUNT(*) * 100.0 / SUM(COUNT(*)) OVER () as percentage
FROM user_credits
WHERE subscription_id IS NOT NULL
GROUP BY subscription_status;
```

**Alert Conditions:**
- Past due subscriptions > 5%
- Failed subscriptions > 2%
- Cancelled > 10% in 24 hours

#### 3. Webhook Processing
Monitor continuously:

```sql
-- Webhook queue health
SELECT 
  status,
  COUNT(*) as count,
  MAX(created_at) as latest,
  MIN(created_at) as oldest
FROM webhook_queue
GROUP BY status;
```

**Alert Thresholds:**
- Pending > 100 webhooks
- Failed > 10 webhooks
- Oldest pending > 5 minutes

### Monitoring Dashboard Queries

```sql
-- Daily dashboard summary
WITH daily_metrics AS (
  SELECT
    COUNT(DISTINCT user_id) as total_users,
    COUNT(DISTINCT CASE WHEN subscription_tier = 'pro' THEN user_id END) as pro_users,
    SUM(credits_used) as credits_consumed,
    COUNT(DISTINCT CASE WHEN credits_used >= daily_limit THEN user_id END) as hit_limit
  FROM user_credits
  WHERE last_reset >= CURRENT_DATE
),
webhook_health AS (
  SELECT
    COUNT(CASE WHEN status = 'completed' THEN 1 END) as webhooks_processed,
    COUNT(CASE WHEN status = 'failed' THEN 1 END) as webhooks_failed,
    AVG(EXTRACT(EPOCH FROM (completed_at - created_at))) as avg_process_time
  FROM webhook_queue
  WHERE created_at >= CURRENT_DATE
)
SELECT * FROM daily_metrics, webhook_health;
```

### Health Check Endpoints

```bash
# Overall system health
curl https://your-domain.com/api/health/payments

# Webhook queue status
curl https://your-domain.com/api/webhooks/lemonsqueezy

# Credit system check
curl https://your-domain.com/api/admin/payment-metrics \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

## Handling Webhook Failures

### Identifying Failed Webhooks

```sql
-- Find failed webhooks
SELECT 
  id,
  event_id,
  event_type,
  payload->>'subscription_id' as subscription_id,
  error_message,
  retry_count,
  created_at
FROM webhook_queue
WHERE status = 'failed'
ORDER BY created_at DESC;
```

### Manual Webhook Replay

#### Step 1: Investigate the failure
```sql
-- Get full webhook details
SELECT * FROM webhook_queue WHERE id = 'webhook_id';

-- Check related user
SELECT * FROM user_credits 
WHERE user_id = (
  SELECT user_id FROM subscription_events 
  WHERE subscription_id = 'sub_id'
  LIMIT 1
);
```

#### Step 2: Fix underlying issue
Common issues and fixes:
- **User not found**: Create user_credits record
- **Invalid data**: Update payload and retry
- **Database constraint**: Fix data inconsistency

#### Step 3: Replay webhook
```sql
-- Reset webhook for reprocessing
UPDATE webhook_queue 
SET 
  status = 'pending',
  retry_count = 0,
  error_message = NULL,
  next_retry_at = NOW()
WHERE id = 'webhook_id';

-- Or use the admin endpoint
curl -X POST https://your-domain.com/api/admin/replay-webhook \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"webhookId": "webhook_id"}'
```

### Bulk Webhook Recovery

For multiple failed webhooks:

```sql
-- Retry all failed webhooks from last hour
UPDATE webhook_queue
SET 
  status = 'pending',
  retry_count = 0,
  next_retry_at = NOW() + (random() * interval '60 seconds')
WHERE 
  status = 'failed' 
  AND created_at > NOW() - interval '1 hour'
  AND retry_count < 5;
```

## Manual Credit Adjustments

### When to Make Manual Adjustments

1. **Service disruption compensation**
2. **Customer complaint resolution**
3. **Testing and debugging**
4. **Promotional credits**

### Safe Credit Adjustment Procedures

#### 1. Grant Additional Credits
```sql
-- Give user 20 extra credits for today
UPDATE user_credits
SET daily_limit = daily_limit + 20
WHERE user_id = 'user_id'
RETURNING *;
```

#### 2. Reset Credits
```sql
-- Reset user's credits for the day
UPDATE user_credits
SET 
  credits_used = 0,
  last_reset = NOW()
WHERE user_id = 'user_id'
RETURNING *;
```

#### 3. Temporary Pro Access
```sql
-- Grant 7-day pro trial
UPDATE user_credits
SET 
  subscription_tier = 'pro',
  daily_limit = 100,
  trial_ends_at = NOW() + interval '7 days'
WHERE user_id = 'user_id'
RETURNING *;
```

### Audit Trail for Manual Changes

Always log manual adjustments:

```sql
-- Insert audit record
INSERT INTO payment_audit_log (
  admin_user,
  action_type,
  target_user_id,
  changes,
  reason,
  created_at
) VALUES (
  'admin@doux.today',
  'manual_credit_adjustment',
  'user_id',
  jsonb_build_object(
    'daily_limit', jsonb_build_object('from', 10, 'to', 30),
    'reason', 'Service disruption compensation'
  ),
  'Customer reported inability to use service during outage',
  NOW()
);
```

## Subscription Troubleshooting

### Common Subscription Issues

#### 1. Subscription Not Activating

**Symptoms:** Payment successful but user still on free tier

**Investigation:**
```sql
-- Check subscription events
SELECT * FROM subscription_events
WHERE payload->>'customer_email' = 'user@email.com'
ORDER BY created_at DESC;

-- Check user credits
SELECT * FROM user_credits
WHERE user_id = 'user_id';
```

**Resolution:**
```sql
-- Manually activate subscription
UPDATE user_credits
SET
  subscription_tier = 'pro',
  daily_limit = 100,
  subscription_id = 'sub_id_from_lemonsqueezy',
  subscription_status = 'active',
  customer_id = 'cus_id_from_lemonsqueezy'
WHERE user_id = 'user_id';
```

#### 2. Duplicate Subscriptions

**Symptoms:** User charged multiple times

**Investigation:**
```sql
-- Find duplicate active subscriptions
SELECT 
  user_id,
  COUNT(*) as subscription_count,
  array_agg(subscription_id) as subscription_ids
FROM user_credits
WHERE 
  subscription_status = 'active'
  AND subscription_id IS NOT NULL
GROUP BY user_id
HAVING COUNT(*) > 1;
```

**Resolution:**
1. Contact LemonSqueezy support to cancel duplicates
2. Update database to reflect single subscription
3. Process refund if necessary

#### 3. Failed Renewal

**Symptoms:** Subscription downgraded despite valid payment method

**Investigation:**
```sql
-- Check payment events
SELECT * FROM subscription_events
WHERE 
  subscription_id = 'sub_id'
  AND event_type LIKE '%payment%'
ORDER BY created_at DESC
LIMIT 10;
```

**Resolution:**
1. Check LemonSqueezy dashboard for payment status
2. If payment succeeded but webhook failed, replay webhook
3. If payment failed, contact user to update payment method

### Subscription State Recovery

```sql
-- Reconstruct subscription state from events
WITH latest_event AS (
  SELECT DISTINCT ON (subscription_id)
    subscription_id,
    user_id,
    event_type,
    payload,
    created_at
  FROM subscription_events
  ORDER BY subscription_id, created_at DESC
)
UPDATE user_credits uc
SET
  subscription_status = 
    CASE 
      WHEN le.event_type = 'subscription_created' THEN 'active'
      WHEN le.event_type = 'subscription_cancelled' THEN 'cancelled'
      WHEN le.event_type = 'subscription_expired' THEN 'expired'
      ELSE uc.subscription_status
    END,
  updated_at = NOW()
FROM latest_event le
WHERE uc.subscription_id = le.subscription_id;
```

## Emergency Procedures

### 1. Complete Payment System Failure

**Symptoms:** All credit checks failing, users can't use AI

**Immediate Response:**
```bash
# 1. Enable bypass mode
export DISABLE_PAYMENTS=true

# 2. Restart application
npm run restart

# 3. Notify users
echo "Payment system temporarily disabled. All users have unlimited access." > /tmp/banner.txt
```

**Recovery Steps:**
1. Identify root cause (database, API, network)
2. Fix underlying issue
3. Test credit system manually
4. Re-enable payment system
5. Process any missed webhooks

### 2. Mass Credit Depletion

**Symptoms:** All users hitting limits unexpectedly

**Immediate Response:**
```sql
-- Emergency credit grant to all active users
UPDATE user_credits
SET daily_limit = daily_limit + 50
WHERE last_reset >= CURRENT_DATE;

-- Investigate cause
SELECT 
  user_id,
  credits_used,
  last_reset,
  updated_at
FROM user_credits
WHERE credits_used > 20
ORDER BY credits_used DESC
LIMIT 100;
```

### 3. Webhook Storm

**Symptoms:** Thousands of webhooks overwhelming system

**Immediate Response:**
```sql
-- Pause webhook processing
UPDATE webhook_queue
SET status = 'paused'
WHERE status = 'pending';

-- Identify storm source
SELECT 
  event_type,
  COUNT(*) as count
FROM webhook_queue
WHERE created_at > NOW() - interval '10 minutes'
GROUP BY event_type
ORDER BY count DESC;

-- Resume processing gradually
UPDATE webhook_queue
SET status = 'pending'
WHERE 
  status = 'paused'
  AND id IN (
    SELECT id FROM webhook_queue
    WHERE status = 'paused'
    ORDER BY created_at
    LIMIT 100
  );
```

### 4. Database Connection Issues

**Symptoms:** Intermittent failures, timeouts

**Immediate Response:**
1. Switch to read replica if available
2. Enable aggressive caching
3. Reduce connection pool size
4. Implement circuit breaker

```bash
# Emergency cache mode
export PAYMENT_CACHE_TTL=300  # 5 minutes
export PAYMENT_FALLBACK_MODE=true
```

## Maintenance Tasks

### Daily Maintenance

#### 1. Credit Reset Verification (00:05 UTC)
```sql
-- Verify credits reset properly
SELECT 
  COUNT(*) as users_not_reset
FROM user_credits
WHERE 
  last_reset < CURRENT_DATE
  AND credits_used > 0;

-- Force reset if needed
UPDATE user_credits
SET 
  credits_used = 0,
  last_reset = NOW()
WHERE last_reset < CURRENT_DATE;
```

#### 2. Webhook Queue Cleanup (01:00 UTC)
```sql
-- Archive old completed webhooks
INSERT INTO webhook_queue_archive
SELECT * FROM webhook_queue
WHERE 
  status = 'completed'
  AND completed_at < NOW() - interval '7 days';

DELETE FROM webhook_queue
WHERE 
  status = 'completed'
  AND completed_at < NOW() - interval '7 days';

-- Clean up permanently failed webhooks
DELETE FROM webhook_queue
WHERE 
  status = 'failed'
  AND retry_count >= 10
  AND created_at < NOW() - interval '30 days';
```

### Weekly Maintenance

#### 1. Subscription Audit (Sundays 02:00 UTC)
```sql
-- Find orphaned subscriptions
SELECT 
  uc.user_id,
  uc.subscription_id,
  uc.subscription_status,
  MAX(se.created_at) as last_event
FROM user_credits uc
LEFT JOIN subscription_events se ON uc.subscription_id = se.subscription_id
WHERE 
  uc.subscription_id IS NOT NULL
  AND uc.subscription_status = 'active'
GROUP BY uc.user_id, uc.subscription_id, uc.subscription_status
HAVING MAX(se.created_at) < NOW() - interval '35 days'
   OR MAX(se.created_at) IS NULL;
```

#### 2. Performance Analysis
```sql
-- Identify heavy users for optimization
SELECT 
  user_id,
  subscription_tier,
  AVG(credits_used) as avg_daily_credits,
  COUNT(DISTINCT DATE(last_reset)) as active_days
FROM user_credits
WHERE last_reset > NOW() - interval '7 days'
GROUP BY user_id, subscription_tier
HAVING AVG(credits_used) > 50
ORDER BY avg_daily_credits DESC;
```

### Monthly Maintenance

#### 1. Data Archival (1st of month, 03:00 UTC)
```bash
# Backup and archive old data
pg_dump -t subscription_events -t webhook_queue_archive \
  --where="created_at < NOW() - interval '6 months'" \
  $DATABASE_URL > /backups/payment_archive_$(date +%Y%m).sql

# Clean up old records
psql $DATABASE_URL <<SQL
DELETE FROM subscription_events 
WHERE created_at < NOW() - interval '12 months';

DELETE FROM webhook_queue_archive 
WHERE created_at < NOW() - interval '6 months';
SQL
```

#### 2. Metrics Report
Generate monthly payment metrics report:

```sql
-- Monthly summary
WITH monthly_stats AS (
  SELECT
    DATE_TRUNC('month', created_at) as month,
    COUNT(DISTINCT user_id) as new_subscriptions,
    COUNT(DISTINCT CASE WHEN event_type = 'subscription_cancelled' THEN user_id END) as cancellations
  FROM subscription_events
  WHERE created_at >= NOW() - interval '3 months'
  GROUP BY DATE_TRUNC('month', created_at)
),
revenue_stats AS (
  SELECT
    DATE_TRUNC('month', NOW()) as month,
    COUNT(DISTINCT CASE WHEN subscription_tier = 'pro' THEN user_id END) as active_pro_users,
    COUNT(DISTINCT CASE WHEN subscription_tier = 'pro' THEN user_id END) * 9.99 as mrr
  FROM user_credits
  WHERE subscription_status = 'active'
)
SELECT * FROM monthly_stats
UNION ALL
SELECT * FROM revenue_stats;
```

## Incident Response

### Incident Classification

**Severity Levels:**
- **P1 (Critical)**: Complete payment system down, all users affected
- **P2 (High)**: Subset of users can't use credits or subscribe
- **P3 (Medium)**: Delayed webhook processing, minor UI issues
- **P4 (Low)**: Cosmetic issues, non-critical bugs

### Response Procedures

#### P1 Incident Response
1. **Immediate** (0-5 minutes):
   - Enable payment bypass mode
   - Page on-call engineer
   - Post status update

2. **Investigation** (5-30 minutes):
   - Check all monitoring dashboards
   - Review recent deployments
   - Analyze error logs

3. **Mitigation** (30-60 minutes):
   - Implement temporary fix
   - Restore service
   - Continue monitoring

4. **Resolution** (1-24 hours):
   - Deploy permanent fix
   - Process any missed transactions
   - Write incident report

### Incident Command Queries

```sql
-- Current system state snapshot
SELECT 
  'total_users' as metric,
  COUNT(DISTINCT user_id) as value
FROM user_credits
UNION ALL
SELECT 
  'credits_used_today',
  SUM(credits_used)
FROM user_credits
WHERE last_reset >= CURRENT_DATE
UNION ALL
SELECT 
  'pending_webhooks',
  COUNT(*)
FROM webhook_queue
WHERE status = 'pending'
UNION ALL
SELECT 
  'failed_webhooks_1hr',
  COUNT(*)
FROM webhook_queue
WHERE status = 'failed' AND created_at > NOW() - interval '1 hour';
```

### Post-Incident Checklist

- [ ] All users can access appropriate credit limits
- [ ] Webhook queue is processing normally
- [ ] No duplicate charges or subscriptions
- [ ] Monitoring alerts are cleared
- [ ] Incident report completed
- [ ] Customer communications sent
- [ ] Preventive measures identified

## Operational Best Practices

### 1. Change Management
- Always test payment changes in staging
- Deploy during low-traffic hours
- Have rollback plan ready
- Monitor for 30 minutes post-deploy

### 2. Communication
- Maintain status page for payment system
- Proactive communication for maintenance
- Clear messaging about credit limits
- Quick response to payment issues

### 3. Security
- Regular audit of admin access
- Monitor for unusual credit usage
- Validate all webhook signatures
- Encrypt sensitive payment data

### 4. Performance
- Keep webhook queue under 1000 entries
- Archive old data monthly
- Monitor query performance
- Cache credit checks aggressively

### 5. Reliability
- Test disaster recovery quarterly
- Maintain runbooks up-to-date
- Document all manual procedures
- Cross-train team members

## Support Escalation

### Level 1: Customer Support
- Basic credit inquiries
- Subscription status checks
- Payment method updates
- Known issue workarounds

### Level 2: Technical Support
- Failed webhook investigation
- Manual credit adjustments
- Subscription state issues
- Complex troubleshooting

### Level 3: Engineering
- System failures
- Data corruption
- Performance issues
- Code-level fixes

### Escalation Criteria
- Any data loss incident → Engineering
- P1/P2 incidents → Engineering
- Repeated failures → Technical Support
- Customer complaints → Start at Level 1

## Conclusion

This operations guide provides the foundation for maintaining a reliable payment system. Key principles:

1. **Monitor Proactively**: Catch issues before users notice
2. **Respond Quickly**: Have procedures ready for common issues
3. **Document Everything**: Keep audit trails and runbooks current
4. **Test Regularly**: Verify procedures work before you need them
5. **Communicate Clearly**: Keep users and team informed

Remember: The payment system directly impacts user experience and revenue. Treat it with appropriate care and urgency.