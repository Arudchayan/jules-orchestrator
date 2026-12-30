export type SecretRule = {
  pattern: RegExp;
  replacement: string | ((match: string, secret: string) => string);
};

const ARTIFACT_REPLACEMENT = "[REDACTED_SECRET]";

export const LOGGER_RULES: readonly SecretRule[] = [
  {
    pattern: /\b(AKIA[0-9A-Z]{16})\b/g,
    replacement: "[REDACTED_AWS_KEY_ID]",
  },
  {
    pattern: /\b(gh[pousr]_[A-Za-z0-9_]{36})\b/g,
    replacement: "[REDACTED_GITHUB_TOKEN]",
  },
  {
    pattern: /\b(xox[baprs]-[A-Za-z0-9\-]+)\b/g,
    replacement: "[REDACTED_SLACK_TOKEN]",
  },
  {
    pattern: /\b((?:sk|pk)_(?:test|live)_[0-9a-zA-Z]{24,})\b/g,
    replacement: "[REDACTED_STRIPE_KEY]",
  },
  {
    pattern: /\b(eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+)\b/g,
    replacement: "[REDACTED_JWT]",
  },
  {
    pattern: /(?:api_?key|token|secret|password|auth|access_?token)[\s=:"']+([a-zA-Z0-9_\-\.]{16,})/gi,
    replacement: (match, secret) => match.replace(secret, "[REDACTED]"),
  },
];

export const ARTIFACT_RULES: readonly SecretRule[] = [
  { pattern: /AKIA[0-9A-Z]{16}/, replacement: ARTIFACT_REPLACEMENT },
  {
    pattern: /ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9]{22}_[A-Za-z0-9]{59}/,
    replacement: ARTIFACT_REPLACEMENT,
  },
  { pattern: /glpat-[A-Za-z0-9\-]{20}/, replacement: ARTIFACT_REPLACEMENT },
  { pattern: /npm_[A-Za-z0-9]{36}/, replacement: ARTIFACT_REPLACEMENT },
  { pattern: /xox[baprs]-[0-9]+-[A-Za-z0-9]+/, replacement: ARTIFACT_REPLACEMENT },
  { pattern: /sk_live_[A-Za-z0-9]{24,}/, replacement: ARTIFACT_REPLACEMENT },
  { pattern: /SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/, replacement: ARTIFACT_REPLACEMENT },
  { pattern: /SK[0-9a-fA-F]{32}/, replacement: ARTIFACT_REPLACEMENT },
  {
    pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    replacement: ARTIFACT_REPLACEMENT,
  },
  {
    pattern: /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/,
    replacement: ARTIFACT_REPLACEMENT,
  },
  {
    pattern: /(?:postgres|mysql|mongodb):\/\/[^:]+:[^@]+@[^/]+/,
    replacement: ARTIFACT_REPLACEMENT,
  },
  {
    pattern: /api[_-]?key['":\s]*[=:]\s*['"]?[A-Za-z0-9_-]{20,}['"]?/i,
    replacement: ARTIFACT_REPLACEMENT,
  },
];

export function applySecretRules(
  content: string,
  rules: readonly SecretRule[],
): string {
  let redacted = content;

  for (const rule of rules) {
    const flags = rule.pattern.flags.includes("g")
      ? rule.pattern.flags
      : `${rule.pattern.flags}g`;
    const pattern = new RegExp(rule.pattern.source, flags);
    if (typeof rule.replacement === "string") {
      redacted = redacted.replace(pattern, rule.replacement);
    } else {
      const replace = rule.replacement;
      redacted = redacted.replace(pattern, (match: string, secret: string) =>
        replace(match, secret),
      );
    }
  }

  return redacted;
}
