import { expect, test, describe } from 'vitest';
import { isIpSafe } from './security';

describe('isIpSafe IPv6 Canonicalization', () => {
  // Safe Public IPs
  test('allows valid public IPv6', () => {
    expect(isIpSafe('2001:db8::1')).toBe(true);
    expect(isIpSafe('2607:f8b0:4005:805::200e')).toBe(true); // Google
  });

  // Localhost / Loopback
  test('blocks canonical localhost ::1', () => {
    expect(isIpSafe('::1')).toBe(false);
  });

  test('blocks non-canonical localhost 0:0:0:0:0:0:0:1', () => {
    expect(isIpSafe('0:0:0:0:0:0:0:1')).toBe(false);
  });

  test('blocks long form localhost', () => {
    expect(isIpSafe('0000:0000:0000:0000:0000:0000:0000:0001')).toBe(false);
  });

  // Unspecified
  test('blocks unspecified ::', () => {
    expect(isIpSafe('::')).toBe(false);
  });

  test('blocks non-canonical unspecified 0:0:0:0:0:0:0:0', () => {
    expect(isIpSafe('0:0:0:0:0:0:0:0')).toBe(false);
  });

  // IPv4 Mapped IPv6 (Localhost)
  test('blocks IPv4 mapped localhost ::ffff:127.0.0.1', () => {
    expect(isIpSafe('::ffff:127.0.0.1')).toBe(false);
  });

  test('blocks non-canonical IPv4 mapped localhost', () => {
      // 0:0:0:0:0:ffff:127.0.0.1 -> ::ffff:7f00:1 (hex) -> blocked by hex check
      expect(isIpSafe('0:0:0:0:0:ffff:127.0.0.1')).toBe(false);
  });

  // Unique Local (fc00::/7)
  test('blocks unique local addresses', () => {
    expect(isIpSafe('fc00::1')).toBe(false);
    expect(isIpSafe('fd00::1')).toBe(false);
  });

  // Link Local (fe80::/10)
  test('blocks link local addresses', () => {
    expect(isIpSafe('fe80::1')).toBe(false);
  });
});
