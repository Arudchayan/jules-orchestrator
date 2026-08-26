#!/usr/bin/env node
/**
 * Local bootstrap: create or patch `.env` with a generated
 * INTEGRATION_CONFIG_ENCRYPTION_KEY so docker compose / local dev can start.
 *
 * Usage: npm run setup
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  createEnvContent,
  generateEncryptionKey,
  mergeEnv,
} from "./setup-lib.mjs";

const envPath = resolve(process.cwd(), ".env");

if (!existsSync(envPath)) {
  writeFileSync(envPath, createEnvContent(), "utf8");
  console.log("Created .env with a generated INTEGRATION_CONFIG_ENCRYPTION_KEY.");
  console.log("Fill in DATABASE_URL (or run: docker compose up) before starting the app.");
  process.exit(0);
}

const existing = readFileSync(envPath, "utf8");
const merged = mergeEnv(existing, { encryptionKey: generateEncryptionKey() });
if (merged === null) {
  console.log(".env already has INTEGRATION_CONFIG_ENCRYPTION_KEY — left unchanged.");
  process.exit(0);
}

writeFileSync(envPath, merged, "utf8");
console.log("Updated .env with a generated INTEGRATION_CONFIG_ENCRYPTION_KEY.");
