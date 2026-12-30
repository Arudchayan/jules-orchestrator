// Utility functions for integrations
import { applySecretRules, LOGGER_RULES } from "@/lib/integrations/security/secret-patterns";

/**
 * Calculate exponential backoff delay
 */
export function calculateBackoff(
  attemptNumber: number,
  baseDelay: number = 1000,
  maxDelay: number = 300000,
  jitter: boolean = true
): number {
  const exponentialDelay = Math.min(maxDelay, baseDelay * Math.pow(2, attemptNumber - 1));
  if (!jitter) return exponentialDelay;
  // Add random jitter up to 25% of the delay
  const jitterAmount = exponentialDelay * 0.25 * Math.random();
  return Math.floor(exponentialDelay + jitterAmount);
}

/**
 * Redact common sensitive credentials (API keys, tokens, passwords) from text
 */
export function redactSecrets(text: string | undefined): string {
  if (!text) return "";
  return applySecretRules(text, LOGGER_RULES);
}
