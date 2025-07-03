# Payment System Monitoring

This document describes the comprehensive monitoring system for Doux's payment features.

## Overview

The payment monitoring system provides real-time insights into:
- User subscription tiers and credit usage
- Payment processing and webhook events
- System health and error tracking
- Conversion metrics and revenue tracking

## Components

### 1. Admin Dashboard (`/admin/payments`)

A protected dashboard that displays:
- **Key Metrics**: Total users, Pro users, estimated MRR, failed payments
- **Credit Usage**: Average daily usage by tier, total credits consumed
- **Subscription Status**: Distribution of active, past due, cancelled, expired
- **Webhook Stats**: Processing success rates and recent events
- **System Health**: Real-time status of all payment components

**Access Control**: Only users whose email is listed in `ADMIN_EMAILS` environment variable can access this dashboard.

### 2. Payment Metrics API (`/api/admin/payment-metrics`)

Protected API endpoint that returns comprehensive metrics:

```typescript
GET /api/admin/payment-metrics?days=30

Response:
{
  overview: {
    total_users: number,
    pro_users: number,
    free_users: number,
    conversion_rate: string,
    estimated_mrr: number
  },
  tier_distribution: {...},
  subscription_status: {...},
  credit_usage: {...},
  conversion_metrics: {...},
  webhook_stats: {...},
  recent_events: [...]
}
```

### 3. Health Check Endpoint (`/api/health/payments`)

Monitors the health of payment system components:

```typescript
GET /api/health/payments

Response:
{
  database: boolean,
  lemonsqueezy: boolean,
  credits: boolean,
  webhooks: boolean,
  lastChecked: string
}
```

Returns HTTP 200 if all systems are healthy, 503 if any component is down.

### 4. Payment Logger (`/lib/payment-logger.ts`)

Structured logging system for payment operations:

```typescript
// Log credit usage
paymentLogger.logCreditUsage(userId, creditsUsed, remaining);

// Log subscription changes
paymentLogger.logSubscriptionChange(userId, 'free', 'pro', 'subscription_created');

// Log payment failures
paymentLogger.logPaymentFailure(userId, 'Card declined', metadata);

// Log system errors
paymentLogger.logSystemError(error, 'webhook_processing');
```

Logs are:
- Written to console in development
- Persisted to database in production
- Trigger alerts for critical issues

### 5. Database Monitoring Views

SQL views for efficient monitoring queries:

- `credit_usage_patterns`: Daily credit usage trends
- `subscription_metrics`: Subscription distribution and health
- `critical_payment_events`: Recent errors and failures

## Configuration

### Environment Variables

```bash
# Admin access control
ADMIN_EMAILS=admin@example.com,support@example.com
NEXT_PUBLIC_ADMIN_EMAILS=admin@example.com

# LemonSqueezy configuration
LEMONSQUEEZY_API_KEY=ls_api_...
LEMONSQUEEZY_STORE_ID=12345
LEMONSQUEEZY_WEBHOOK_SECRET=whsec_...
```

### Database Setup

Run the monitoring migration:

```bash
psql $DATABASE_URL < sql/payment-monitoring-migration.sql
```

## Usage

### Accessing the Admin Dashboard

1. Ensure your email is in `ADMIN_EMAILS`
2. Sign in with Google OAuth
3. Navigate to `/admin/payments`

### Monitoring Webhooks

All webhook events are logged with:
- Event type and subscription ID
- Processing status
- Error details if failed

Example webhook log:
```
[PAYMENT-INFO] [webhook_processing] Webhook received: subscription_created
```

### Credit Usage Tracking

Every AI operation is tracked:
```
[PAYMENT-INFO] [credit_usage] Credit used: 5 used, 95 remaining
```

When limits are reached:
```
[PAYMENT-WARNING] [credit_usage] Daily credit limit exhausted (10)
```

### Error Handling

All payment errors are logged with context:
```
[PAYMENT-ERROR] [webhook_processing] Webhook processing failed: subscription_updated
[PAYMENT-CRITICAL] [payment_failure] Payment failed: Card declined
```

## Alerts

Critical events trigger immediate logging:
- Payment failures
- System errors
- High error rates
- Many users hitting credit limits

In production, these can be extended to send:
- Email notifications
- Slack alerts
- PagerDuty incidents

## Security

- Admin endpoints require authentication
- Admin emails are server-side validated
- Webhook signatures are verified
- All logs are sanitized to prevent data leaks

## Monitoring Best Practices

1. **Check health endpoint regularly** (every 5 minutes)
2. **Review dashboard daily** for trends
3. **Set up alerts** for critical metrics
4. **Archive old logs** monthly
5. **Monitor webhook success rates** closely

## Troubleshooting

### Common Issues

**No webhook events showing**:
- Check `LEMONSQUEEZY_WEBHOOK_SECRET` is set
- Verify webhook URL in LemonSqueezy dashboard
- Check logs for signature verification errors

**Credits not deducting**:
- Check database connectivity
- Verify user_credits table has records
- Check for errors in payment logs

**Health check failing**:
- Check individual component status
- Verify environment variables
- Check database connection

### Debug Mode

Enable detailed logging:
```typescript
// In development
process.env.ENABLE_DEBUG_LOGS = 'true'
```

## Future Enhancements

- [ ] Email alerts for critical events
- [ ] Slack integration for team notifications
- [ ] Grafana dashboards for metrics
- [ ] Automated report generation
- [ ] Revenue forecasting
- [ ] Churn prediction models