import { createHash } from "crypto"

export type TeamEncryptionKeyDescriptor = {
  teamId: string
  keyId: string
}

export function deriveTeamEncryptionKeyDescriptor(
  teamId: string,
  rootSecret: string,
): TeamEncryptionKeyDescriptor {
  if (!teamId.trim()) throw new Error("teamId is required")
  if (!rootSecret.trim()) throw new Error("rootSecret is required")

  const keyId = createHash("sha256").update(`${rootSecret}:${teamId}`).digest("hex").slice(0, 16)
  return { teamId, keyId: `team_${keyId}` }
}
