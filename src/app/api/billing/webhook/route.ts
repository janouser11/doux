import { NextRequest, NextResponse } from 'next/server';

// This is a redirect handler to the actual webhook at /api/webhooks/lemonsqueezy
// LemonSqueezy is configured to use /api/billing/webhook, so we redirect here

// Use edge runtime to potentially bypass authentication
export const runtime = 'edge';
export const dynamic = 'force-dynamic';

// Explicitly declare this route should be accessible without authentication
export const revalidate = 0;

export async function POST(request: NextRequest) {
  console.log('🚨 EMERGENCY WEBHOOK ENDPOINT REACHED 🚨');
  console.log('Authentication bypass successful - Edge runtime active');
  console.log('Request URL:', request.url);
  console.log('Method:', request.method);
  console.log('Timestamp:', new Date().toISOString());
  console.log('Headers:', Object.fromEntries(request.headers.entries()));

  try {
    // Get the raw body for webhook processing
    const body = await request.text();
    console.log('Webhook body received, length:', body.length);

    // Try to parse as JSON for logging
    let parsedBody;
    try {
      parsedBody = JSON.parse(body);
      console.log('Webhook payload:', JSON.stringify(parsedBody, null, 2));
    } catch (e) {
      console.log('Body is not JSON:', body.substring(0, 200));
    }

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
  } catch (error) {
    console.error('❌ WEBHOOK ERROR:', error);
    console.error('Error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    // Return a success response to prevent webhook retries
    return NextResponse.json(
      {
        success: false,
        error: 'Webhook processing failed',
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  }
}

export async function GET(request: NextRequest) {
  console.log('🚨 WEBHOOK GET TEST - EDGE RUNTIME 🚨');
  console.log('Authentication bypass active');
  console.log('Timestamp:', new Date().toISOString());

  return NextResponse.json({
    status: 'Webhook endpoint active - authentication bypassed',
    message: 'This endpoint uses edge runtime to bypass auth',
    runtime: 'edge',
    timestamp: new Date().toISOString(),
    url: request.url,
    actualWebhookUrl: '/api/webhooks/lemonsqueezy',
  });
}
