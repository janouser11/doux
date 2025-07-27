const crypto = require('crypto');

console.log('🔍 WEBHOOK CONFIGURATION VERIFICATION\n');
console.log('='.repeat(60));

console.log('\n📋 YOUR SETUP INFORMATION:');
console.log('-'.repeat(40));
console.log('Tunnel URL: https://rotten-groups-fix.loca.lt');
console.log('Webhook URL: https://rotten-groups-fix.loca.lt/api/webhooks/lemonsqueezy');
console.log('Webhook Secret: 84fdae2fc2da0e6c5c64a4aaf61e821dee0');

console.log('\n\n⚠️  CRITICAL CHECKS:');
console.log('-'.repeat(40));

console.log('\n1. Is your tunnel still running?');
console.log('   You should see: "your url is: https://rotten-groups-fix.loca.lt"');
console.log('   If not, restart: npx localtunnel --port 3000');

console.log('\n2. Is the webhook configured in Lemon Squeezy?');
console.log('   Go to: https://app.lemonsqueezy.com');
console.log('   → Settings → Webhooks');
console.log('   → Check if webhook exists and is ACTIVE');

console.log('\n3. Does the webhook URL match EXACTLY?');
console.log('   It must be: https://rotten-groups-fix.loca.lt/api/webhooks/lemonsqueezy');
console.log('   Common mistakes:');
console.log('   ❌ http:// instead of https://');
console.log('   ❌ Missing /api/webhooks/lemonsqueezy');
console.log('   ❌ Extra slash at the end');

console.log('\n4. Are the correct events selected?');
console.log('   At minimum, you need:');
console.log('   ✅ order_created');
console.log('   ✅ subscription_created');

console.log('\n\n🧪 QUICK TEST:');
console.log('-'.repeat(40));
console.log('Run this command to test if your webhook endpoint is accessible:');
console.log('\ncurl -X POST https://rotten-groups-fix.loca.lt/api/webhooks/lemonsqueezy \\');
console.log('  -H "Content-Type: application/json" \\');
console.log('  -d \'{"test": "data"}\'');
console.log('\nExpected response: {"error":"Unauthorized"} (401 status)');

console.log('\n\n📊 LEMON SQUEEZY WEBHOOK LOGS:');
console.log('-'.repeat(40));
console.log('1. Go to LS Dashboard → Settings → Webhooks');
console.log('2. Click on your webhook');
console.log('3. Look for "Recent Deliveries" or "Logs"');
console.log('4. Check if there are any failed delivery attempts');
console.log('5. Look for error messages like:');
console.log('   - Connection timeout');
console.log('   - SSL certificate error');
console.log('   - 404 Not Found');
console.log('   - Connection refused');

console.log('\n\n🔄 COMMON SOLUTIONS:');
console.log('-'.repeat(40));
console.log('\n1. Tunnel died - Restart it:');
console.log('   npx localtunnel --port 3000');
console.log('   Update webhook URL with new tunnel URL');

console.log('\n2. Webhook not created - Create it in LS:');
console.log('   Use the exact URL and secret above');

console.log('\n3. Wrong URL - Update webhook in LS:');
console.log('   Make sure it matches your current tunnel URL');

console.log('\n4. Events not selected - Edit webhook:');
console.log('   Select all order and subscription events');

console.log('\n' + '='.repeat(60));
console.log('🎯 MOST LIKELY ISSUE: Webhook not configured in Lemon Squeezy\n');