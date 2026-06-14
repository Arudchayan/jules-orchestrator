import { describe, it, expect } from 'vitest';
import { verifyHmacSignature } from './utils';

describe('verifyHmacSignature Security', () => {
  it('should not crash when signature length is invalid (DoS protection)', () => {
    const payload = 'test payload';
    const secret = 'my-secret';
    // SHA256 is 32 bytes (64 hex chars). Using a short string should cause length mismatch.
    const invalidLengthSignature = '1234';

    // This should return false, NOT throw an error
    let result;
    try {
      result = verifyHmacSignature(payload, invalidLengthSignature, secret);
    } catch (error) {
      // If it throws, we failed
      throw error;
    }

    expect(result).toBe(false);
  });

  it('should return false for incorrect signature of correct length', () => {
    const payload = 'test payload';
    const secret = 'my-secret';
    // 64 chars of wrong signature
    const wrongSignature = 'a'.repeat(64);

    const result = verifyHmacSignature(payload, wrongSignature, secret);
    expect(result).toBe(false);
  });
});
