/**
 * Jules_A2A_v1 JSON-RPC 2.0 Protocol
 */

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  method: string;
  params?: unknown;
  id: string | number;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
  id: string | number | null;
}

export interface CapabilitiesResponse {
  capabilities: string[];
}

export interface HandoffRequestParams {
  task: string;
  context?: Record<string, unknown>;
}

export interface HandoffResponseResult {
  status: "accepted" | "rejected";
  message?: string;
  sessionId?: string;
}

/**
 * Normalizes a payload into the standard Jules_A2A_v1 format or extracts
 * standard responses from framework-specific payloads.
 */
// eslint-disable-next-line complexity
export function normalizeA2APayload(payload: unknown, framework: "LangGraph" | "CrewAI" | "AutoGen" | "Custom"): unknown {
  // If the payload is already JSON-RPC 2.0, return it directly.
  if (payload && typeof payload === 'object' && 'jsonrpc' in payload && payload.jsonrpc === "2.0") {
    return payload;
  }

  // Handle framework specific transformations
  switch (framework) {
    case "LangGraph":
      // Example: LangGraph might return a state dict
      if (payload && typeof payload === 'object' && 'state' in payload) {
        return {
          result: payload.state,
        };
      }
      break;

    case "CrewAI":
      // Example: CrewAI might return a task output string
      if (typeof payload === "string" || (payload && typeof payload === 'object' && 'output' in payload)) {
        return {
          result: typeof payload === "string" ? payload : payload.output,
        };
      }
      break;

    case "AutoGen":
      // Example: AutoGen might return a message list
      if (Array.isArray(payload)) {
         return {
           result: payload,
         };
      }
      break;
      
    case "Custom":
    default:
      break;
  }

  // Fallback: just return the payload as the result
  return { result: payload };
}

/**
 * Wraps a method and params into a Jules_A2A_v1 JSON-RPC 2.0 request.
 */
export function createA2ARequest(method: string, params?: unknown): JsonRpcRequest {
  return {
    jsonrpc: "2.0",
    method,
    params,
    id: crypto.randomUUID(),
  };
}
