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

const SECRET_REDACTORS: Array<{
  pattern: RegExp;
  replacement: (match: string, ...args: any[]) => string;
}> = [
  {
    pattern: /([a-z]+:\/\/[^:]+):([^@]+)@/g,
    replacement: (_m, p1) => `${p1}:••••••••@`,
  },
  {
    pattern: /(sk[_-][a-zA-Z0-9_-]{32,})/g,
    replacement: (m) => `${m.substring(0, 8)}••••••••`,
  },
  {
    pattern: /(gh[pousr]_[a-zA-Z0-9]{36,})/g,
    replacement: (m) => `${m.substring(0, 4)}••••••••`,
  },
  {
    pattern: /-----BEGIN [A-Z ]+ PRIVATE KEY-----[\s\S]*?-----END [A-Z ]+ PRIVATE KEY-----/g,
    replacement: (m) => {
      const header = m.match(/-----BEGIN [A-Z ]+ PRIVATE KEY-----/)?.[0] || "";
      const footer = m.match(/-----END [A-Z ]+ PRIVATE KEY-----/)?.[0] || "";
      return `${header}\n••••••••\n${footer}`;
    },
  },
  {
    pattern: /(AKIA[0-9A-Z]{16})/g,
    replacement: (m) => `${m.substring(0, 4)}••••••••`,
  },
  {
    pattern: /(xox[baprs]-[0-9]+-[A-Za-z0-9]+)/g,
    replacement: (m) => `${m.substring(0, 5)}••••••••`,
  },
  {
    pattern: /(npm_[A-Za-z0-9]{36})/g,
    replacement: (m) => `${m.substring(0, 4)}••••••••`,
  },
  {
    pattern: /(eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)/g,
    replacement: (m) => `${m.substring(0, 3)}••••••••`,
  },
];

export function redactSecrets(text: string): string {
  if (!text) return text;
  let redacted = text;
  for (const { pattern, replacement } of SECRET_REDACTORS) {
    redacted = redacted.replace(pattern, replacement);
  }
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
  let prompt = `Fix the following ${context.errorType}:\n\n`;

  if (context.errorMessage) {
    prompt += `Error: ${redactSecrets(context.errorMessage)}\n\n`;
  }

  if (context.stackTrace) {
    prompt += `Stack trace:\n\`\`\`\n${redactSecrets(truncate(context.stackTrace, 2000))}\n\`\`\`\n\n`;
  }

  if (context.buildOutput) {
    prompt += `Build output:\n\`\`\`\n${redactSecrets(truncate(context.buildOutput, 2000))}\n\`\`\`\n\n`;
  }

  if (context.testOutput) {
    prompt += `Test output:\n\`\`\`\n${redactSecrets(truncate(context.testOutput, 2000))}\n\`\`\`\n\n`;
  }

  if (context.file) {
    prompt += `The error appears to originate from: ${context.file}\n\n`;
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
class RateLimiter {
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
