import { describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createCensusMcpServer } from "@/lib/census-mcp";
import { queryCensus } from "@/lib/census";
import { lintMcpServer } from "@/lib/schema-linter";

async function connect(lintLimited = () => false) {
  const server = createCensusMcpServer({ lintLimited });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "1.0.0" });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  return client;
}

const text = (r: unknown) => (r as { content: Array<{ text: string }> }).content[0]!.text;

describe("census MCP server", () => {
  it("earns an A from its own linter", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["census_summary", "get_server_changes", "get_server_grade", "lint_server", "search_servers"]);
    const report = lintMcpServer({
      url: "test",
      serverInfo: { name: "mcp-playground-census", version: "1.0.0" },
      capabilities: { tools: true, resources: false, prompts: false },
      tools: tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
      resources: [],
      prompts: [],
    } as never);
    expect(report.grade).toBe("A");
  });

  it("answers get_server_changes for a known server and refuses an unknown one", async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    expect(tools.find((t) => t.name === "get_server_changes")!.description!.length).toBeLessThanOrEqual(300);

    const known = queryCensus({ limit: 1 }).servers[0]!.name;
    const ok = await client.callTool({ name: "get_server_changes", arguments: { name: known } });
    expect(ok.isError).toBeFalsy();
    const body = JSON.parse((ok.content as Array<{ text: string }>)[0]!.text) as { name: string; changes: unknown[] };
    expect(body.name).toBe(known);
    expect(Array.isArray(body.changes)).toBe(true);

    const missing = await client.callTool({ name: "get_server_changes", arguments: { name: "does/not-exist" } });
    expect(missing.isError).toBe(true);
  });

  it("returns a server's grade and explains a miss", async () => {
    const client = await connect();
    const name = queryCensus({ limit: 1 }).servers[0]!.name;
    const hit = await client.callTool({ name: "get_server_grade", arguments: { name } });
    expect(JSON.parse(text(hit)).server.name).toBe(name);

    const miss = await client.callTool({ name: "get_server_grade", arguments: { name: "does/not-exist" } });
    expect(miss.isError).toBe(true);
  });

  it("searches with a limit", async () => {
    const client = await connect();
    const res = await client.callTool({ name: "search_servers", arguments: { grade: "F", limit: 2 } });
    const body = JSON.parse(text(res));
    expect(body.servers).toHaveLength(2);
    expect(body.servers.every((s: { grade: string }) => s.grade === "F")).toBe(true);
  });

  it("refuses live lints over the limit before connecting", async () => {
    const client = await connect(() => true);
    const res = await client.callTool({ name: "lint_server", arguments: { url: "https://mcp.example.com/mcp" } });
    expect(res.isError).toBe(true);
    expect(text(res)).toContain("Too many");
  });
});
