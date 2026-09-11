import { env } from "@/env";
import { JulesClient } from "@/lib/jules-api";
import { decryptConfig, encryptConfig } from "@/lib/security";

export type ServerJulesClient = Pick<JulesClient, "createSession">;

type JulesKeyPayload = {
  apiKey: string;
}

export type JulesKeyVaultPrisma = {
  userJulesKey: {
    findUnique(args: {
      where: { userId: string };
      select: { encryptedKey: true };
    }): Promise<{ encryptedKey: string } | null>;
    upsert(args: {
      where: { userId: string };
      create: { userId: string; encryptedKey: string };
      update: { encryptedKey: string };
    }): Promise<unknown>;
  };
}

export function getServerJulesApiKey(): string | null {
  return env.JULES_API_KEY?.trim() || null;
}

export function getServerJulesClient(): ServerJulesClient | null {
  const apiKey = getServerJulesApiKey();
  return apiKey ? new JulesClient(apiKey) : null;
}

export async function setServerJulesApiKeyForUser(
  vaultPrisma: JulesKeyVaultPrisma,
  input: { userId: string; apiKey: string },
): Promise<void> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) {
    throw new Error("Jules API key is required");
  }

  const encryptedKey = encryptConfig({ apiKey } satisfies JulesKeyPayload);
  await vaultPrisma.userJulesKey.upsert({
    where: { userId: input.userId },
    create: { userId: input.userId, encryptedKey },
    update: { encryptedKey },
  });
}

export async function getServerJulesApiKeyForUser(
  vaultPrisma: JulesKeyVaultPrisma,
  userId: string | null | undefined,
): Promise<string | null> {
  if (userId) {
    const stored = await vaultPrisma.userJulesKey.findUnique({
      where: { userId },
      select: { encryptedKey: true },
    });
    if (stored?.encryptedKey) {
      const decrypted = decryptConfig<JulesKeyPayload>(stored.encryptedKey);
      if (decrypted.apiKey.trim()) return decrypted.apiKey.trim();
    }
  }

  return getServerJulesApiKey();
}

export async function getServerJulesClientForUser(
  vaultPrisma: JulesKeyVaultPrisma,
  userId: string | null | undefined,
): Promise<ServerJulesClient | null> {
  const apiKey = await getServerJulesApiKeyForUser(vaultPrisma, userId);
  return apiKey ? new JulesClient(apiKey) : null;
}
