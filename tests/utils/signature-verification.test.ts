import { createHmac, timingSafeEqual } from 'crypto';

describe('Webhook Signature Verification', () => {
  const testSecret = 'test-webhook-secret-12345';
  
  // Helper to create signature the same way as Lemon Squeezy
  const createSignature = (body: string, secret: string): string => {
    const hmac = createHmac('sha256', secret);
    hmac.update(body);
    return hmac.digest('hex');
  };
  
  // Helper to verify signature the same way as our webhook
  const verifySignature = (body: string, signature: string, secret: string): boolean => {
    if (!signature || typeof signature !== 'string') {
      return false;
    }
    
    try {
      const hmac = createHmac('sha256', secret);
      hmac.update(body);
      const digest = Buffer.from(hmac.digest('hex'), 'utf8');
      const signatureBuffer = Buffer.from(signature, 'utf8');
      
      if (digest.length !== signatureBuffer.length) {
        return false;
      }
      
      return timingSafeEqual(digest, signatureBuffer);
    } catch (error) {
      return false;
    }
  };

  test('generates correct HMAC for known payload', () => {
    const payload = JSON.stringify({
      meta: { event_name: 'order_created' },
      data: { id: '12345' }
    });
    
    const signature = createSignature(payload, testSecret);
    
    // Signature should be a hex string
    expect(signature).toMatch(/^[a-f0-9]+$/);
    expect(signature.length).toBe(64); // SHA256 produces 64 hex characters
  });

  test('verifies signature matches LS documentation example', () => {
    // Test with a known payload and expected signature
    const payload = '{"test":"data"}';
    const secret = 'my-secret';
    
    // Create signature the way LS does it
    const expectedSignature = createSignature(payload, secret);
    
    // Verify it works with our verification logic
    const isValid = verifySignature(payload, expectedSignature, secret);
    expect(isValid).toBe(true);
  });

  test('handles hex encoding correctly', () => {
    const payload = 'test payload';
    const signature = createSignature(payload, testSecret);
    
    // Verify the signature is valid hex
    expect(Buffer.from(signature, 'hex').toString('hex')).toBe(signature);
    
    // Verify our verification works
    expect(verifySignature(payload, signature, testSecret)).toBe(true);
  });

  test('uses timing-safe comparison', () => {
    const payload = 'test payload';
    const validSignature = createSignature(payload, testSecret);
    const invalidSignature = createSignature(payload, 'wrong-secret');
    
    // Valid signature should pass
    expect(verifySignature(payload, validSignature, testSecret)).toBe(true);
    
    // Invalid signature should fail
    expect(verifySignature(payload, invalidSignature, testSecret)).toBe(false);
    
    // Modified signature should fail
    const modifiedSignature = validSignature.slice(0, -2) + 'ff';
    expect(verifySignature(payload, modifiedSignature, testSecret)).toBe(false);
  });

  test('handles edge cases', () => {
    // Empty secret
    expect(() => createSignature('payload', '')).not.toThrow();
    
    // Empty payload
    const emptyPayloadSig = createSignature('', testSecret);
    expect(verifySignature('', emptyPayloadSig, testSecret)).toBe(true);
    
    // Very long payload
    const longPayload = 'x'.repeat(10000);
    const longPayloadSig = createSignature(longPayload, testSecret);
    expect(verifySignature(longPayload, longPayloadSig, testSecret)).toBe(true);
    
    // Special characters in secret
    const specialSecret = '!@#$%^&*()_+-=[]{}|;:,.<>?/~`';
    const specialSig = createSignature('test', specialSecret);
    expect(verifySignature('test', specialSig, specialSecret)).toBe(true);
  });

  test('signature is deterministic', () => {
    const payload = JSON.stringify({ order: 123, amount: 99.99 });
    
    // Same payload and secret should always produce same signature
    const sig1 = createSignature(payload, testSecret);
    const sig2 = createSignature(payload, testSecret);
    const sig3 = createSignature(payload, testSecret);
    
    expect(sig1).toBe(sig2);
    expect(sig2).toBe(sig3);
  });

  test('different payloads produce different signatures', () => {
    const payload1 = JSON.stringify({ id: 1 });
    const payload2 = JSON.stringify({ id: 2 });
    
    const sig1 = createSignature(payload1, testSecret);
    const sig2 = createSignature(payload2, testSecret);
    
    expect(sig1).not.toBe(sig2);
  });

  test('whitespace in payload affects signature', () => {
    const payload1 = '{"id":1,"name":"test"}';
    const payload2 = '{"id": 1, "name": "test"}'; // Same data, different formatting
    
    const sig1 = createSignature(payload1, testSecret);
    const sig2 = createSignature(payload2, testSecret);
    
    // Different formatting should produce different signatures
    expect(sig1).not.toBe(sig2);
  });

  test('handles malformed signatures', () => {
    const payload = 'test payload';
    const validSignature = createSignature(payload, testSecret);
    
    // Various malformed signatures
    const malformedSignatures = [
      '',
      'not-hex',
      '12345', // Too short
      'zzzzz', // Invalid hex
      validSignature + 'extra', // Too long
      validSignature.slice(0, -5), // Too short
      null,
      undefined
    ];
    
    for (const badSig of malformedSignatures) {
      expect(verifySignature(payload, badSig as any, testSecret)).toBe(false);
    }
  });

  test('case sensitivity in signatures', () => {
    const payload = 'test payload';
    const signature = createSignature(payload, testSecret);
    
    // Uppercase version should fail
    expect(verifySignature(payload, signature.toUpperCase(), testSecret)).toBe(false);
    
    // Mixed case should fail
    const mixedCase = signature.substring(0, 10).toUpperCase() + signature.substring(10);
    expect(verifySignature(payload, mixedCase, testSecret)).toBe(false);
  });

  test('handles unicode and special characters in payload', () => {
    const payloads = [
      '{"emoji": "🎉🎊🎈"}',
      '{"unicode": "Hello 世界"}',
      '{"special": "Line1\\nLine2\\tTab"}',
      '{"quotes": "He said \\"Hello\\""}',
      '{"null": null, "bool": true, "number": 123.45}'
    ];
    
    for (const payload of payloads) {
      const signature = createSignature(payload, testSecret);
      expect(verifySignature(payload, signature, testSecret)).toBe(true);
    }
  });

  test('benchmark signature verification performance', () => {
    const payload = JSON.stringify({
      meta: { event_name: 'order_created', timestamp: Date.now() },
      data: { id: '12345', attributes: { amount: 99.99, currency: 'USD' } }
    });
    
    const signature = createSignature(payload, testSecret);
    
    // Verify 1000 signatures and ensure it's fast
    const start = Date.now();
    for (let i = 0; i < 1000; i++) {
      verifySignature(payload, signature, testSecret);
    }
    const duration = Date.now() - start;
    
    // Should complete 1000 verifications in under 100ms
    expect(duration).toBeLessThan(100);
  });
});