// Integration registry and exports
export * from "./types";
export * from "./registry";
export * from "./utils";
export * from "./notifications";

// Import all handlers
import { vercelHandler } from "./vercel/handler";
import { githubActionsHandler } from "./github/handler";
import { slackHandler } from "./slack/handler";
import { discordHandler } from "./discord/handler";
import { sentryHandler } from "./sentry/handler";
import { linearHandler } from "./linear/handler";
import { jiraHandler } from "./jira/handler";

// Import registry
import { integrationRegistry } from "./registry";

// Register all handlers
integrationRegistry.register(vercelHandler);
integrationRegistry.register(githubActionsHandler);
integrationRegistry.register(slackHandler);
integrationRegistry.register(discordHandler);
integrationRegistry.register(sentryHandler);
integrationRegistry.register(linearHandler);
integrationRegistry.register(jiraHandler);

// Export handlers
export {
  vercelHandler,
  githubActionsHandler,
  slackHandler,
  discordHandler,
  sentryHandler,
  linearHandler,
  jiraHandler,
};

// Export clients
export { createVercelClient } from "./vercel/handler";
export { createGitHubClient } from "./github/handler";
export { createSlackClient, buildSlackMessage, slackTemplates } from "./slack/handler";
export { createDiscordClient, buildDiscordMessage, discordTemplates } from "./discord/handler";
export { createSentryClient } from "./sentry/handler";
export { createLinearClient } from "./linear/handler";
export { createJiraClient } from "./jira/handler";

// Export email service
export {
  buildDailyDigestEmail,
  buildAlertEmail,
  collectDailyDigestData,
  sendEmail,
  sendDailyDigests,
  sendAlert,
} from "./email/service";
