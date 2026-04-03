import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
import { CallToolResultSchema, ListToolsResultSchema } from "@modelcontextprotocol/sdk/types.js";
import { logger } from "./logger";

export interface MCPClientConfig {
  url: string;
  authToken?: string;
}

export class MCPClient {
  private client: Client;
  private transport: SSEClientTransport;
  private isConnected = false;

  constructor(private config: MCPClientConfig) {
    this.client = new Client(
      {
        name: "jules-orchestrator",
        version: "0.1.0",
      },
      {
        capabilities: {},
      }
    );

    const headers: Record<string, string> = {};
    if (config.authToken) {
      headers["Authorization"] = `Bearer ${config.authToken}`;
    }
    
    this.transport = new SSEClientTransport(new URL(config.url), {
      eventSourceInit: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) => {
          return fetch(input, {
            ...init,
            headers: {
              ...init?.headers,
              ...headers,
            },
          });
        },
      },
      requestInit: {
        headers,
      }
    });
  }

  async connect(): Promise<void> {
    if (this.isConnected) return;
    try {
      await this.client.connect(this.transport);
      this.isConnected = true;
      logger.info(`Connected to MCP server at ${this.config.url}`);
    } catch (error) {
      logger.error({ err: error }, `Failed to connect to MCP server at ${this.config.url}`);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (!this.isConnected) return;
    try {
      await this.client.close();
      this.isConnected = false;
      logger.info(`Disconnected from MCP server at ${this.config.url}`);
    } catch (error) {
      logger.error({ err: error }, `Failed to disconnect from MCP server at ${this.config.url}`);
    }
  }

  async listTools() {
    if (!this.isConnected) {
      await this.connect();
    }
    try {
      const response = await this.client.request({ method: "tools/list" }, ListToolsResultSchema);
      return response.tools;
    } catch (error) {
      logger.error({ err: error }, "Failed to list MCP tools");
      throw error;
    }
  }

  async callTool(name: string, args: Record<string, unknown>) {
    if (!this.isConnected) {
      await this.connect();
    }
    try {
      const response = await this.client.request(
        {
          method: "tools/call",
          params: {
            name,
            arguments: args,
          },
        },
        CallToolResultSchema
      );
      return response;
    } catch (error) {
      logger.error({ err: error, tool: name }, "Failed to call MCP tool");
      throw error;
    }
  }
}
