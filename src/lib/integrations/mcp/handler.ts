import { IntegrationHandler, IntegrationEvent, NotificationPayload } from "../types";
import { logger } from "../../logger";

export const mcpHandler: IntegrationHandler = {
  type: "mcp",

  validateConfig: async (config: Record<string, unknown>): Promise<boolean> => {
    // Basic validation: Check if URL is present.
    // In a real scenario, you might also ping the MCP server to verify connectivity.
    if (!config || typeof config.url !== "string") {
      logger.error("MCP integration validation failed: Missing or invalid 'url' in config.");
      return false;
    }
    try {
      new URL(config.url);
    } catch (e) {
      logger.error({ err: e }, "MCP integration validation failed: Invalid 'url' format.");
      return false;
    }
    return true;
  },

  parseWebhook: async (_payload: unknown, _headers: Record<string, string>): Promise<IntegrationEvent | null> => {
     // MCP doesn't strictly use webhooks for incoming events in the same way Github/Vercel do,
     // it typically uses SSE for server-to-client events. 
     // However, for conformity with the interface:
     logger.warn("MCP parseWebhook called, but MCP is primarily client-driven via SSE/JSON-RPC.");
     return null;
  },

  verifySignature: (_payload: string, _signature: string, _secret: string): boolean => {
    // If we were to implement webhook signatures for MCP events
    return true;
  },
  
  sendNotification: async (notification: NotificationPayload): Promise<void> => {
     // Example implementation: Could use an MCP tool to send a notification if the connected server supports it
     logger.info(`MCP integration received notification: ${notification.title}`);
  }
};
