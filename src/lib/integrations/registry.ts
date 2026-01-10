// Integration registry - central place to register and access integration handlers
import type { IntegrationHandler, IntegrationType } from "./types";

class IntegrationRegistry {
  private handlers: Map<IntegrationType, IntegrationHandler> = new Map();

  register(handler: IntegrationHandler): void {
    this.handlers.set(handler.type, handler);
  }

  get(type: IntegrationType): IntegrationHandler | undefined {
    return this.handlers.get(type);
  }

  getAll(): IntegrationHandler[] {
    return Array.from(this.handlers.values());
  }

  has(type: IntegrationType): boolean {
    return this.handlers.has(type);
  }

  getSupportedTypes(): IntegrationType[] {
    return Array.from(this.handlers.keys());
  }
}

// Singleton instance
export const integrationRegistry = new IntegrationRegistry();

// Helper to get handler or throw
export function getIntegrationHandler(type: IntegrationType): IntegrationHandler {
  const handler = integrationRegistry.get(type);
  if (!handler) {
    throw new Error(`No handler registered for integration type: ${type}`);
  }
  return handler;
}
