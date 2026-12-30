import { ARTIFACT_RULES, applySecretRules } from "./secret-patterns";

export function redactArtifactSecrets(content: string): string {
  return applySecretRules(content, ARTIFACT_RULES);
}
