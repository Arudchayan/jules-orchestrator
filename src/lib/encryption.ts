import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

const ALGORITHM = "aes-256-gcm";

export interface EncryptedPayload {
  __encrypted: true;
  cipherText: string;
  iv: string;
  tag: string;
}

function getKey(): Buffer {
  const rawKey =
    process.env.INTEGRATION_CONFIG_KEY ||
    process.env.NEXTAUTH_SECRET ||
    (process.env.NODE_ENV === "test" ? "test-key-32-bytes-length!!!!" : "");

  if (!rawKey) {
    throw new Error("Missing INTEGRATION_CONFIG_KEY for encryption");
  }

  return Buffer.from(rawKey.padEnd(32, "0").slice(0, 32));
}

export function encryptConfig(config: Record<string, unknown>): EncryptedPayload {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, getKey(), iv);
  const serialized = JSON.stringify(config);
  const cipherText = Buffer.concat([cipher.update(serialized, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return {
    __encrypted: true,
    cipherText: cipherText.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
  };
}

export function isEncryptedPayload(value: unknown): value is EncryptedPayload {
  return Boolean(
    value &&
      typeof value === "object" &&
      "__encrypted" in value &&
      (value as EncryptedPayload).__encrypted === true
  );
}

export function decryptConfig(payload: unknown): Record<string, unknown> {
  if (!payload) return {};
  const parsedPayload =
    typeof payload === "string" ? (JSON.parse(payload) as unknown) : payload;
  if (!isEncryptedPayload(parsedPayload)) {
    return parsedPayload as Record<string, unknown>;
  }

  const iv = Buffer.from(parsedPayload.iv, "base64");
  const tag = Buffer.from(parsedPayload.tag, "base64");
  const cipherText = Buffer.from(parsedPayload.cipherText, "base64");

  const decipher = createDecipheriv(ALGORITHM, getKey(), iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([decipher.update(cipherText), decipher.final()]);
  return JSON.parse(decrypted.toString("utf8")) as Record<string, unknown>;
}
