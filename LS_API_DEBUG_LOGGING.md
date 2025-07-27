# Lemon Squeezy API Debug Logging

## Overview
Added comprehensive logging to debug the 400 error from Lemon Squeezy API. The logging now shows the full request details and complete response body.

## Debug Logging Added

### Request Logging
```javascript
console.log('[verify-payment] ===== LEMON SQUEEZY API CALL =====');
console.log('[verify-payment] LS API URL:', lsApiUrl);
console.log('[verify-payment] LS API Headers:', {
  'Accept': lsHeaders.Accept,
  'Authorization': `Bearer ${lemonSqueezyApiKey.substring(0, 10)}...`
});
```

### Response Logging
```javascript
// Get response body regardless of status
const responseText = await lsResponse.text();
let responseData;
try {
  responseData = JSON.parse(responseText);
} catch (e) {
  responseData = responseText;
}

console.log('[verify-payment] LS API Response Status:', lsResponse.status, lsResponse.statusText);
console.log('[verify-payment] LS API Response Headers:', Object.fromEntries(lsResponse.headers.entries()));
console.log('[verify-payment] LS API Response Body:', JSON.stringify(responseData, null, 2));
```

### Error Details
```javascript
if (!lsResponse.ok) {
  console.error('[verify-payment] ❌ Lemon Squeezy API error details:');
  if (responseData?.errors) {
    console.error('[verify-payment] Errors:', JSON.stringify(responseData.errors, null, 2));
  }
}
```

## Expected Output

When the 400 error occurs, you'll now see:

```
[verify-payment] ===== LEMON SQUEEZY API CALL =====
[verify-payment] LS API URL: https://api.lemonsqueezy.com/v1/orders?filter[checkout_id]=610e445...
[verify-payment] LS API Headers: {
  Accept: 'application/vnd.api+json',
  Authorization: 'Bearer eyJ0eXAiOi...'
}
[verify-payment] LS API Response Status: 400 Bad Request
[verify-payment] LS API Response Headers: { ... }
[verify-payment] LS API Response Body: {
  "jsonapi": {
    "version": "1.0"
  },
  "errors": [
    {
      "detail": "The filter[checkout_id] is not a valid filter.",
      "status": "400",
      "title": "Invalid filter."
    }
  ]
}
[verify-payment] ❌ Lemon Squeezy API error details:
[verify-payment] Errors: [
  {
    "detail": "The filter[checkout_id] is not a valid filter.",
    "status": "400",
    "title": "Invalid filter."
  }
]
```

## Common LS API Errors

Based on the logging, you might see:
- **Invalid filter**: The parameter name or format is incorrect
- **Invalid API key**: Authentication issues
- **Resource not found**: The checkout/order doesn't exist
- **Invalid request format**: JSON API format issues

## Benefits

✅ Shows exact URL being called
✅ Shows request headers (with API key partially hidden)
✅ Shows full response body with error details
✅ Helps identify the specific LS API issue
✅ Works for both initial request and retry

The detailed logging will reveal exactly why Lemon Squeezy is returning a 400 error.