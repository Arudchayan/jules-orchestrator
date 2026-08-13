// Redacts accidentally committed secrets from exported artifacts.

const SECRET_PATTERNS: Array<{ pattern: RegExp }> = [
  { pattern: /AKIA[0-9A-Z]{16}/ },
  { pattern: /[A-Za-z0-9/+=]{40}/ },
  { pattern: /ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9]{22}_[A-Za-z0-9]{59}/ },
  { pattern: /glpat-[A-Za-z0-9\-]{20}/ },
  { pattern: /npm_[A-Za-z0-9]{36}/ },
  { pattern: /xox[baprs]-[0-9]+-[A-Za-z0-9]+/ },
  { pattern: /sk_live_[A-Za-z0-9]{24,}/ },
  { pattern: /SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/ },
  { pattern: /SK[0-9a-fA-F]{32}/ },
  { pattern: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
  { pattern: /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/ },
  { pattern: /(?:postgres|mysql|mongodb):\/\/[^:]+:[^@]+@[^/]+/ },
  { pattern: /api[_-]?key['":\s]*[=:]\s*['"]?[A-Za-z0-9_-]{20,}['"]?/i },
];

const ARTIFACT_SECRET_REPLACEMENT = "[REDACTED_SECRET]";

export function redactArtifactSecrets(content: string): string {
  let redacted = content;

  for (const { pattern } of SECRET_PATTERNS) {
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    redacted = redacted.replace(new RegExp(pattern.source, flags), ARTIFACT_SECRET_REPLACEMENT);
  }

  return redacted;
}
