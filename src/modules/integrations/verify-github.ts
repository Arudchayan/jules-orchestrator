import { hmacSha256Hex, timingSafeEqualHex } from "./signature";

const GITHUB_SIGNATURE_PREFIX = "sha256=";

export interface VerifyGithubSignatureInput {
  rawBody: string;
  secret: string | undefined;
  signature: string | null | undefined;
}

export function verifyGithubSignature({
  rawBody,
  secret,
  signature,
}: VerifyGithubSignatureInput): boolean {
  if (!secret || !signature) return false;
  if (!signature.startsWith(GITHUB_SIGNATURE_PREFIX)) return false;

  const actual = signature.slice(GITHUB_SIGNATURE_PREFIX.length);
  const expected = hmacSha256Hex(rawBody, secret);

  return timingSafeEqualHex(actual, expected);
}
