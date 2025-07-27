# API Endpoint Consolidation Summary

## Problem
We had two endpoints returning similar credit/billing data:
1. `/api/billing/status` - Used by billing page (uses `user_id: null`)
2. `/api/user/credits` - Used by credit indicator dropdown (uses `tenantId` from session)

This caused inconsistencies where:
- Billing page showed correct Pro data (0/100)
- Dropdown showed wrong Free data (0/10)

## Solution
Updated the credit store to use the `/api/billing/status` endpoint for both components.

## Changes Made
1. Modified `src/stores/creditStore.ts` to:
   - Fetch from `/api/billing/status` instead of `/api/user/credits`
   - Transform the billing response format to match the expected credit status format
   - Use the same data source as the billing page

## Benefits
- Single source of truth for subscription/credit data
- Consistent display across all UI components
- Eliminates the multi-tenant vs single-user mode confusion

## To Apply Changes
1. Clear browser localStorage: `localStorage.removeItem("credit-store")`
2. Refresh the page
3. Both billing page and dropdown should now show "0/100" for Pro users

## Future Recommendation
Consider removing the `/api/user/credits` endpoint entirely since it's no longer used.