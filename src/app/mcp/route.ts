/**
 * MCP endpoint — POST /mcp
 *
 * A stateless Streamable HTTP MCP server for the registry census. Each
 * request gets a fresh server, so no session state is kept between calls.
 */

import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createCensusMcpServer } from "@/lib/census-mcp";
import { checkRateLimit, getClientIp } from "@/lib/api-security";

export const maxDuration = 30;

const requestLimits = new Map<string, number[]>();
const lintLimits = new Map<string, number[]>();

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, Mcp-Protocol-Version",
};

function withCors(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) headers.set(key, value);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

function jsonRpcError(status: number, message: string): Response {
  return withCors(
    Response.json({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }, { status }),
  );
}

export async function POST(req: Request): Promise<Response> {
  const ip = getClientIp(req);
  if (checkRateLimit(requestLimits, ip, 120, 60_000)) {
    return jsonRpcError(429, "Rate limit exceeded. Max 120 requests per minute.");
  }

  const server = createCensusMcpServer({
    lintLimited: () => checkRateLimit(lintLimits, ip, 10, 60_000),
  });
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    return withCors(await transport.handleRequest(req));
  } catch (error) {
    console.error("[mcp]", error);
    return jsonRpcError(500, "Internal server error");
  } finally {
    // The response is complete when JSON responses are enabled
    void server.close();
  }
}

/** Stateless: there is no stream to resume and no session to end. */
export function GET(): Response {
  return jsonRpcError(405, "Method not allowed. Send JSON-RPC requests with POST.");
}

export function DELETE(): Response {
  return jsonRpcError(405, "Method not allowed. This server keeps no sessions.");
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
