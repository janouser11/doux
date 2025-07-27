# Lemon Squeezy Redirect Parameter Debugging

## Overview
Added comprehensive debugging to the `/api/verify-payment` endpoint to log ALL parameters that Lemon Squeezy sends when redirecting after payment completion.

## Debugging Code Added

### 1. Full Parameter Logging
```javascript
// Debug: Log ALL parameters from Lemon Squeezy
console.log('[verify-payment] Full request URL:', req.url);
console.log('[verify-payment] All URL parameters:', Object.fromEntries(req.nextUrl.searchParams));
console.log('[verify-payment] Search params entries:', Array.from(req.nextUrl.searchParams.entries()));
console.log('[verify-payment] Request method:', req.method);
console.log('[verify-payment] Request headers:', Object.fromEntries(req.headers.entries()));

// Log individual params for clarity
const searchParams = req.nextUrl.searchParams;
console.log('[verify-payment] Individual params:');
searchParams.forEach((value, key) => {
  console.log(`  - ${key}: ${value}`);
});
```

### 2. Flexible Parameter Extraction
The endpoint now checks for multiple possible parameter names:
```javascript
const orderId = searchParams.get('order_id') || 
               searchParams.get('order') || 
               searchParams.get('checkout_id') || 
               searchParams.get('checkout') ||
               searchParams.get('subscription_id');

// Also check for custom data
const customData = searchParams.get('custom_data');
const state = searchParams.get('state');
```

### 3. Enhanced Parameter Logging
```javascript
console.log('[verify-payment] Extracted parameters:', {
  orderId: orderId ? `${orderId.substring(0, 8)}...` : 'null',
  customData: customData ? 'present' : 'null',
  state: state ? 'present' : 'null',
  parameterUsed: orderId ? 
    (searchParams.has('order_id') ? 'order_id' : 
     searchParams.has('order') ? 'order' :
     searchParams.has('checkout_id') ? 'checkout_id' :
     searchParams.has('checkout') ? 'checkout' :
     'subscription_id') : 'none'
});
```

## Expected Server Logs

When Lemon Squeezy redirects after payment, you'll see logs like:

```
[verify-payment] === Starting order verification ===
[verify-payment] Full request URL: https://app.com/api/verify-payment?checkout_id=123&customer_email=user@example.com
[verify-payment] All URL parameters: { checkout_id: '123', customer_email: 'user@example.com' }
[verify-payment] Search params entries: [ ['checkout_id', '123'], ['customer_email', 'user@example.com'] ]
[verify-payment] Request method: GET
[verify-payment] Request headers: { ... }
[verify-payment] Individual params:
  - checkout_id: 123
  - customer_email: user@example.com
[verify-payment] Extracted parameters: {
  orderId: '123...',
  customData: 'null',
  state: 'null',
  parameterUsed: 'checkout_id'
}
```

## Common Lemon Squeezy Parameters

Based on LS documentation, possible redirect parameters include:
- `checkout_id` - The checkout session ID
- `order_id` - The completed order ID
- `subscription_id` - For subscription products
- `customer_email` - Customer's email address
- `custom_data` - Any custom data passed during checkout
- `state` - OAuth-style state parameter

## Next Steps

1. **Test with Real Checkout**: Complete a test checkout and observe the logs
2. **Adapt Verification Logic**: Based on what parameters LS actually sends, update the verification logic
3. **Remove Debug Logs**: Once parameters are understood, remove verbose logging for production

## Testing Instructions

1. Start the development server
2. Log in to the application
3. Initiate a checkout
4. Complete payment in Lemon Squeezy test mode
5. Check server logs for the debug output
6. Note which parameters Lemon Squeezy actually includes

The endpoint will continue to work with the existing logic while providing detailed debugging information about what Lemon Squeezy is sending.