// Utility functions for integrations
import crypto from "crypto";

/**
 * Verify HMAC signature for webhooks
 */
export function verifyHmacSignature(
  payload: string,
  signature: string,
  secret: string,
  algorithm: "sha256" | "sha1" = "sha256"
): boolean {
  const expectedSignature = crypto
    .createHmac(algorithm, secret)
    .update(payload, "utf8")
    .digest("hex");

  // Handle different signature formats
  const normalizedSignature = signature.replace(/^sha256=|^sha1=/, "");

  const signatureBuffer = Buffer.from(normalizedSignature, "hex");
  const expectedBuffer = Buffer.from(expectedSignature, "hex");

  if (signatureBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(signatureBuffer, expectedBuffer);
}

/**
 * Generate a secure webhook secret
 */
export function generateWebhookSecret(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Parse error logs to extract key information
 */
export function parseErrorLogs(logs: string): {
  errorType?: string;
  errorMessage?: string;
  stackTrace?: string;
  file?: string;
  line?: number;
} {
  const result: {
    errorType?: string;
    errorMessage?: string;
    stackTrace?: string;
    file?: string;
    line?: number;
  } = {};

  // Try to extract error type and message
  const errorMatch = logs.match(/(Error|TypeError|ReferenceError|SyntaxError):\s*(.+?)(?:\n|$)/);
  if (errorMatch) {
    result.errorType = errorMatch[1];
    result.errorMessage = errorMatch[2];
  }

  // Try to extract file and line number
  const fileMatch = logs.match(/at\s+(?:.+?\s+\()?(.+?):(\d+)(?::\d+)?\)?/);
  if (fileMatch) {
    result.file = fileMatch[1];
    result.line = parseInt(fileMatch[2], 10);
  }

  // Extract stack trace
  const stackMatch = logs.match(/((?:^\s+at .+$\n?)+)/m);
  if (stackMatch) {
    result.stackTrace = stackMatch[1].trim();
  }

  return result;
}

/**
 * Truncate text to a maximum length with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + "...";
}

/**
 * Format duration in seconds to human readable string
 */
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${hours}h ${minutes}m`;
}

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

  let redacted = text;

  // Cloud provider patterns FIRST to avoid being caught by the generic pattern
  // AWS Access Key ID (e.g. AKIAIOSFODNN7EXAMPLE)
  redacted = redacted.replace(/\b(AKIA[0-9A-Z]{16})\b/g, "[REDACTED_AWS_KEY_ID]");

  // GitHub Tokens (ghp_, gho_, ghu_, ghs_, ghr_)
  redacted = redacted.replace(/\b(gh[pousr]_[A-Za-z0-9_]{36})\b/g, "[REDACTED_GITHUB_TOKEN]");

  // Slack Tokens (xox[baprs]-)
  redacted = redacted.replace(/\b(xox[baprs]-[A-Za-z0-9\-]+)\b/g, "[REDACTED_SLACK_TOKEN]");

  // Stripe Keys (sk_live_, pk_live_, sk_test_, pk_test_)
  redacted = redacted.replace(/\b((?:sk|pk)_(?:test|live)_[0-9a-zA-Z]{24,})\b/g, "[REDACTED_STRIPE_KEY]");

  // JWT Tokens (heuristic: eyJ... . eyJ... . ...)
  redacted = redacted.replace(/\b(eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+)\b/g, "[REDACTED_JWT]");

  // Generic secret patterns LAST (e.g., API_KEY=..., token: ...)
  redacted = redacted.replace(
    /(?:api_?key|token|secret|password|auth|access_?token)[\s=:"']+([a-zA-Z0-9_\-\.]{16,})/gi,
    (match, secret) => match.replace(secret, "[REDACTED]")
  );

  return redacted;
}

/**
 * Build a prompt for Jules based on error context
 */
export function buildAutoFixPrompt(context: {
  errorType: string;
  errorMessage?: string;
  stackTrace?: string;
  buildOutput?: string;
  file?: string;
  testOutput?: string;
}): string {
  let prompt = `Fix the following ${redactSecrets(context.errorType)}:\n\n`;

  if (context.errorMessage) {
    prompt += `Error: ${redactSecrets(context.errorMessage)}\n\n`;
  }

  if (context.stackTrace) {
    prompt += `Stack trace:\n\`\`\`\n${truncate(redactSecrets(context.stackTrace), 2000)}\n\`\`\`\n\n`;
  }

  if (context.buildOutput) {
    prompt += `Build output:\n\`\`\`\n${truncate(redactSecrets(context.buildOutput), 2000)}\n\`\`\`\n\n`;
  }

  if (context.testOutput) {
    prompt += `Test output:\n\`\`\`\n${truncate(redactSecrets(context.testOutput), 2000)}\n\`\`\`\n\n`;
  }

  if (context.file) {
    prompt += `The error appears to originate from: ${redactSecrets(context.file)}\n\n`;
  }

  prompt += `Please analyze the error, identify the root cause, and implement a fix. Make sure to:\n`;
  prompt += `1. Understand the full context of the error\n`;
  prompt += `2. Fix the underlying issue, not just the symptom\n`;
  prompt += `3. Add or update tests if appropriate\n`;
  prompt += `4. Ensure the fix doesn't introduce new issues`;

  return prompt;
}

/**
 * Extract repository info from various URL formats
 */
function _parseRepoUrl(url: string): { owner: string; repo: string } | null {
  // GitHub: https://github.com/owner/repo or git@github.com:owner/repo.git
  const githubMatch = url.match(/github\.com[/:]([^/]+)\/([^/.]+)/);
  if (githubMatch) {
    return { owner: githubMatch[1], repo: githubMatch[2] };
  }

  // GitLab: https://gitlab.com/owner/repo
  const gitlabMatch = url.match(/gitlab\.com[/:]([^/]+)\/([^/.]+)/);
  if (gitlabMatch) {
    return { owner: gitlabMatch[1], repo: gitlabMatch[2] };
  }

  return null;
}

/**
 * Rate limiter for API calls
 */
export class RateLimiter {
  private tokens: number;
  private lastRefill: number;
  private readonly maxTokens: number;
  private readonly refillRate: number; // tokens per second

  constructor(maxTokens: number = 10, refillRate: number = 1) {
    this.maxTokens = maxTokens;
    this.tokens = maxTokens;
    this.refillRate = refillRate;
    this.lastRefill = Date.now();
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = (now - this.lastRefill) / 1000;
    this.tokens = Math.min(this.maxTokens, this.tokens + elapsed * this.refillRate);
    this.lastRefill = now;
  }

  async acquire(): Promise<void> {
    this.refill();
    if (this.tokens < 1) {
      const waitTime = (1 - this.tokens) / this.refillRate * 1000;
      await new Promise(resolve => setTimeout(resolve, waitTime));
      this.refill();
    }
    this.tokens -= 1;
  }

  canAcquire(): boolean {
    this.refill();
    return this.tokens >= 1;
  }
}
