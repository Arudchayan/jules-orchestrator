import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
  isServer: typeof window === "undefined",
  shared: {
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  },
  server: {
    E2E_BYPASS_AUTH: z.string().optional(),
    AUTH_TRUST_HOST: z.string().optional(),
    INTEGRATION_CONFIG_ENCRYPTION_KEY: z.string().optional(),
    SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
    DATABASE_URL:
      process.env.NODE_ENV === "production"
        ? z.string().url()
        : z.string().url().optional(),
    DIRECT_URL: z.string().url().optional(),
    GITHUB_TOKEN: z.string().optional(),
    GITHUB_WEBHOOK_SECRET: z.string().optional(),
    SLACK_BOT_TOKEN: z.string().optional(),
    SLACK_SIGNING_SECRET: z.string().optional(),
    SLACK_DEFAULT_CHANNEL: z.string().optional(),
    DISCORD_WEBHOOK_URL: z.string().url().optional(),
    TEAMS_WEBHOOK_URL: z.string().url().optional(),
    LINEAR_API_KEY: z.string().optional(),
    LINEAR_WEBHOOK_SECRET: z.string().optional(),
    JULES_API_KEY: z.string().optional(),
  },
  client: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NODE_ENV === "production"
      ? z.string().url()
      : z.string().url().optional(),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NODE_ENV === "production"
      ? z.string().min(1)
      : z.string().optional(),
    NEXT_PUBLIC_APP_URL: z.string().url().optional(),
  },
  runtimeEnv: {
    NODE_ENV: process.env.NODE_ENV,
    E2E_BYPASS_AUTH: process.env.E2E_BYPASS_AUTH,
    AUTH_TRUST_HOST: process.env.AUTH_TRUST_HOST,
    INTEGRATION_CONFIG_ENCRYPTION_KEY: process.env.INTEGRATION_CONFIG_ENCRYPTION_KEY,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_URL: process.env.DIRECT_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_FEATURES_DISABLED: process.env.NEXT_PUBLIC_FEATURES_DISABLED,
    NEXT_PUBLIC_FEATURES_ENABLED: process.env.NEXT_PUBLIC_FEATURES_ENABLED,
    VERCEL_TOKEN: process.env.VERCEL_TOKEN,
    VERCEL_WEBHOOK_SECRET: process.env.VERCEL_WEBHOOK_SECRET,
    GITHUB_TOKEN: process.env.GITHUB_TOKEN,
    GITHUB_WEBHOOK_SECRET: process.env.GITHUB_WEBHOOK_SECRET,
    SLACK_BOT_TOKEN: process.env.SLACK_BOT_TOKEN,
    SLACK_SIGNING_SECRET: process.env.SLACK_SIGNING_SECRET,
    SLACK_DEFAULT_CHANNEL: process.env.SLACK_DEFAULT_CHANNEL,
    DISCORD_WEBHOOK_URL: process.env.DISCORD_WEBHOOK_URL,
    TEAMS_WEBHOOK_URL: process.env.TEAMS_WEBHOOK_URL,
    SENTRY_AUTH_TOKEN: process.env.SENTRY_AUTH_TOKEN,
    SENTRY_ORG: process.env.SENTRY_ORG,
    SENTRY_WEBHOOK_SECRET: process.env.SENTRY_WEBHOOK_SECRET,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASSWORD: process.env.SMTP_PASSWORD,
    EMAIL_FROM: process.env.EMAIL_FROM,
    LINEAR_API_KEY: process.env.LINEAR_API_KEY,
    LINEAR_WEBHOOK_SECRET: process.env.LINEAR_WEBHOOK_SECRET,
    JIRA_EMAIL: process.env.JIRA_EMAIL,
    JIRA_API_TOKEN: process.env.JIRA_API_TOKEN,
    JIRA_DOMAIN: process.env.JIRA_DOMAIN,
    RAILWAY_TOKEN: process.env.RAILWAY_TOKEN,
    RENDER_API_KEY: process.env.RENDER_API_KEY,
    DATADOG_API_KEY: process.env.DATADOG_API_KEY,
    DATADOG_APP_KEY: process.env.DATADOG_APP_KEY,
    SNYK_TOKEN: process.env.SNYK_TOKEN,
    SNYK_ORG_ID: process.env.SNYK_ORG_ID,
    JULES_API_KEY: process.env.JULES_API_KEY,
  },
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
});
