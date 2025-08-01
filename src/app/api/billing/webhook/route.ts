import { NextRequest, NextResponse } from 'next/server';

// This is a redirect handler to the actual webhook at /api/webhooks/lemonsqueezy
// LemonSqueezy is configured to use /api/billing/webhook, so we redirect here

export async function POST(request: NextRequest) {
  console.log('=== BILLING WEBHOOK REDIRECT ===');
  console.log('Redirecting to /api/webhooks/lemonsqueezy');
  console.log('Original URL:', request.url);
  console.log('Method:', request.method);
  console.log('Headers:', Object.fromEntries(request.headers.entries()));

  // Clone the request to forward to the actual webhook handler
  const body = await request.text();

  // Create new URL for the actual webhook
  const url = new URL(request.url);
  url.pathname = '/api/webhooks/lemonsqueezy';

  console.log('Forwarding to:', url.toString());

  // Forward the request to the actual webhook handler
  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: Object.fromEntries(request.headers.entries()),
    body: body,
  });

  const responseText = await response.text();
  console.log('Response status:', response.status);
  console.log('Response body:', responseText);

  // Return the response from the actual webhook
  return new NextResponse(responseText, {
    status: response.status,
    headers: Object.fromEntries(response.headers.entries()),
  });
}

export async function GET(request: NextRequest) {
  console.log('=== BILLING WEBHOOK GET REQUEST ===');
  console.log('This endpoint redirects to /api/webhooks/lemonsqueezy');
  return NextResponse.json({
    status: 'Webhook endpoint active',
    message: 'This endpoint redirects POST requests to /api/webhooks/lemonsqueezy',
    actualWebhookUrl: '/api/webhooks/lemonsqueezy',
  });
}
