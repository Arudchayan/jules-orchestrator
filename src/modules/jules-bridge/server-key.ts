import { env } from "@/env";
import { JulesClient } from "@/lib/jules-api";

export type ServerJulesClient = Pick<JulesClient, "createSession">;

export function getServerJulesApiKey(): string | null {
  return env.JULES_API_KEY?.trim() || null;
}

export function getServerJulesClient(): ServerJulesClient | null {
  const apiKey = getServerJulesApiKey();
  return apiKey ? new JulesClient(apiKey) : null;
}
