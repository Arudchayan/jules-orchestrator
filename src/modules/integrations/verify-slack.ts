import { hmacSha256Hex, timingSafeEqualHex } from "./signature";

const SLACK_SIGNATURE_VERSION = "v0";
const DEFAULT_TOLERANCE_SECONDS = 60 * 5;

export interface VerifySlackSignatureInput {
  rawBody: string;
  signingSecret: string | undefined;
  signature: string | null | undefined;
  timestamp: string | null | undefined;
  nowSeconds?: number;
  toleranceSeconds?: number;
}

export function verifySlackSignature({
  rawBody,
  signingSecret,
  signature,
  timestamp,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = DEFAULT_TOLERANCE_SECONDS,
}: VerifySlackSignatureInput): boolean {
  if (!signingSecret || !signature || !timestamp) return false;
  if (!signature.startsWith(`${SLACK_SIGNATURE_VERSION}=`)) return false;

  const timestampSeconds = Number(timestamp);
  if (!Number.isFinite(timestampSeconds)) return false;
  if (Math.abs(nowSeconds - timestampSeconds) > toleranceSeconds) return false;

  const signatureBody = `${SLACK_SIGNATURE_VERSION}:${timestamp}:${rawBody}`;
  const expected = hmacSha256Hex(signatureBody, signingSecret);
  const actual = signature.slice(`${SLACK_SIGNATURE_VERSION}=`.length);

  return timingSafeEqualHex(actual, expected);
}
