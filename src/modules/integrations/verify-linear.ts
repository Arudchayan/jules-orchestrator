import { hmacSha256Hex, timingSafeEqualHex, timingSafeEqualText } from "./signature";

const SIGNATURE_PREFIX = "sha256=";

export interface VerifyLinearSignatureInput {
  rawBody: string;
  secret: string | undefined;
  signature?: string | null;
  sharedSecretHeader?: string | null;
}

export function verifyLinearSignature({
  rawBody,
  secret,
  signature,
  sharedSecretHeader,
}: VerifyLinearSignatureInput): boolean {
  if (!secret) return false;

  if (signature) {
    const actual = signature.startsWith(SIGNATURE_PREFIX)
      ? signature.slice(SIGNATURE_PREFIX.length)
      : signature;
    const expected = hmacSha256Hex(rawBody, secret);
    return timingSafeEqualHex(actual, expected);
  }

  if (sharedSecretHeader) {
    return timingSafeEqualText(sharedSecretHeader, secret);
  }

  return false;
}
