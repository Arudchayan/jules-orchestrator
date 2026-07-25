import { createHmac, timingSafeEqual } from "crypto";

export function hmacSha256Hex(rawBody: string, secret: string): string {
  return createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
}

export function timingSafeEqualHex(actualHex: string, expectedHex: string): boolean {
  if (!/^[0-9a-f]+$/i.test(actualHex) || !/^[0-9a-f]+$/i.test(expectedHex)) {
    return false;
  }

  const actual = Buffer.from(actualHex, "hex");
  const expected = Buffer.from(expectedHex, "hex");
  if (actual.length !== expected.length) return false;

  return timingSafeEqual(actual, expected);
}

export function timingSafeEqualText(actualText: string, expectedText: string): boolean {
  const actual = Buffer.from(actualText, "utf8");
  const expected = Buffer.from(expectedText, "utf8");
  if (actual.length !== expected.length) return false;

  return timingSafeEqual(actual, expected);
}
