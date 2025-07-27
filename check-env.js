// Quick check if webhook secret is loaded
console.log('Checking environment variables...\n');

console.log('LEMONSQUEEZY_WEBHOOK_SECRET exists:', !!process.env.LEMONSQUEEZY_WEBHOOK_SECRET);
console.log('LEMONSQUEEZY_WEBHOOK_SECRET length:', process.env.LEMONSQUEEZY_WEBHOOK_SECRET?.length);
console.log('First 10 chars:', process.env.LEMONSQUEEZY_WEBHOOK_SECRET?.substring(0, 10));

// Check other required vars
console.log('\nOther Lemon Squeezy vars:');
console.log('LEMONSQUEEZY_API_KEY exists:', !!process.env.LEMONSQUEEZY_API_KEY);
console.log('LEMONSQUEEZY_STORE_ID exists:', !!process.env.LEMONSQUEEZY_STORE_ID);
console.log('LEMONSQUEEZY_VARIANT_ID exists:', !!process.env.LEMONSQUEEZY_VARIANT_ID);

// Load dotenv
require('dotenv').config({ path: '.env.local' });

console.log('\nAfter loading .env.local:');
console.log('LEMONSQUEEZY_WEBHOOK_SECRET exists:', !!process.env.LEMONSQUEEZY_WEBHOOK_SECRET);
console.log('LEMONSQUEEZY_WEBHOOK_SECRET length:', process.env.LEMONSQUEEZY_WEBHOOK_SECRET?.length);
console.log('First 10 chars:', process.env.LEMONSQUEEZY_WEBHOOK_SECRET?.substring(0, 10));