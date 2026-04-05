import { NextRequest, NextResponse } from "next/server";
import { MCPClient } from "@/lib/mcp-client";
import { auth } from "@/auth";
import { withErrorHandler } from "@/lib/api-error-handler";

// The optimize skill allows listing and executing MCP tools
const POST_HANDLER = async (request: NextRequest) => {
  try {
    const session = await auth();
    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    
    if (!body.action) {
      return NextResponse.json({ error: "Missing action parameter" }, { status: 400 });
    }
    
    // In a real scenario, this config would come from the database / integration setup
    const client = new MCPClient({
      url: process.env.MCP_SERVER_URL || "http://localhost:4000/mcp",
      authToken: process.env.MCP_AUTH_TOKEN,
    });
    
    try {
      if (body.action === "list_tools") {
        const tools = await client.listTools();
        return NextResponse.json({ tools });
      }
      
      if (body.action === "call_tool") {
        if (!body.tool) {
          return NextResponse.json({ error: "Missing tool name" }, { status: 400 });
        }
        const args = body.arguments || {};
        const result = await client.callTool(body.tool, args);
        return NextResponse.json({ result });
      }
      
      return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    } finally {
      await client.disconnect();
    }
  } catch (error: any) {
    throw new Error("MCP skill execution failed: " + (error?.message || String(error)));
  }
};

export const POST = withErrorHandler(POST_HANDLER);
