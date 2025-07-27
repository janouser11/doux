import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('X-Signature');
    const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
    
    if (!signature || !secret) {
      return NextResponse.json({ error: 'Missing signature or secret' }, { status: 401 });
    }
    
    // Create HMAC
    const hmac = createHmac('sha256', secret);
    hmac.update(rawBody);
    const digest = Buffer.from(hmac.digest('hex'), 'utf8');
    const signatureBuffer = Buffer.from(signature, 'utf8');
    
    // Debug info
    const debugInfo = {
      secretExists: !!secret,
      secretLength: secret.length,
      digestLength: digest.length,
      signatureLength: signatureBuffer.length,
      digestSample: digest.toString('utf8').substring(0, 20),
      signatureSample: signature.substring(0, 20),
      match: digest.length === signatureBuffer.length && timingSafeEqual(digest, signatureBuffer)
    };
    
    return NextResponse.json({ 
      success: debugInfo.match,
      debug: debugInfo 
    });
    
  } catch (error: any) {
    return NextResponse.json({ 
      error: 'Test failed', 
      message: error.message 
    }, { status: 500 });
  }
}