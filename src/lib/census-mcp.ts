/**
 * An MCP server that answers questions about other MCP servers: their
 * census grade, how much context they cost, and a live lint of any public
 * endpoint. Served at /mcp, so an agent can check a server before it
 * installs it.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { GRADES, getCensusEntry, getCensusSummary, queryCensus, ruleLabel, type CensusEntry } from "@/lib/census";
import { getServerHistory } from "@/lib/census-history";
import { describeChange, getServerChanges } from "@/lib/census-changes";
import { inspectMcpServer } from "@/lib/mcp-client";
import { lintMcpServer } from "@/lib/schema-linter";
import { validateMcpUrl } from "@/lib/api-security";
import { SITE_URL } from "@/lib/site";

const VERSION = "1.0.0";

type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
};

function result(data: Record<string, unknown>): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }], structuredContent: data };
}

function failure(message: string): ToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

function pageUrl(name: string): string {
  return `${SITE_URL}/server/${encodeURIComponent(name)}`;
}

/** A census entry with readable problem labels and a link to its page. */
function describe(entry: CensusEntry) {
  return {
    ...entry,
    problems: Object.entries(entry.rules ?? {}).map(([rule, count]) => ({ rule, label: ruleLabel(rule), count })),
    page: pageUrl(entry.name),
  };
}

export interface CensusMcpOptions {
  /** Returns true when the caller has made too many live lint requests. */
  lintLimited: () => boolean;
}

export function createCensusMcpServer({ lintLimited }: CensusMcpOptions): McpServer {
  const server = new McpServer(
    { name: "mcp-playground-census", title: "MCP Playground Census", version: VERSION },
    {
      instructions:
        "Quality grades for every remote server in the official MCP registry, refreshed weekly. " +
        "Use get_server_grade before recommending or installing a server, search_servers to compare " +
        "servers for a task, and lint_server for an endpoint that is not in the registry.",
    },
  );

  server.registerTool(
    "get_server_grade",
    {
      title: "Get a server's quality grade",
      description:
        "Look up one MCP server from the official registry by its registry name and return its census result: " +
        "grade (A to F), score out of 100, tool count, context cost in tokens, the problems found, and its grade in each past census run.",
      inputSchema: {
        name: z
          .string()
          .min(1)
          .max(300)
          .describe('Registry name of the server, for example "io.github.owner/server". Use search_servers to find it.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ name }) => {
      const entry = getCensusEntry(name);
      if (!entry) {
        return failure(`"${name}" is not in the census. Use search_servers to find the registry name.`);
      }
      const { generatedAt } = getCensusSummary();
      return result({ server: describe(entry), history: getServerHistory(name), censusDate: generatedAt });
    },
  );

  server.registerTool(
    "get_server_changes",
    {
      title: "Get what a server changed",
      description:
        "List what one MCP server changed between weekly census runs: tools added, removed or rewritten, whether its " +
        "version changed, and whether it started or stopped asking for credentials. " +
        "Use it to re-check a server you approved earlier. An empty list means no change was seen.",
      inputSchema: {
        name: z
          .string()
          .min(1)
          .max(300)
          .describe('Registry name of the server, for example "io.github.owner/server". Use search_servers to find it.'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ name }) => {
      if (!getCensusEntry(name)) {
        return failure(`"${name}" is not in the census. Use search_servers to find the registry name.`);
      }
      const changes = getServerChanges(name).map(({ date, from, change }) => ({
        date,
        comparedWith: from,
        summary: describeChange(change),
        ...change,
      }));
      return result({ name, changes, page: pageUrl(name) });
    },
  );

  server.registerTool(
    "search_servers",
    {
      title: "Search graded servers",
      description:
        "Search the census for graded MCP servers by name or host, optionally filtered by grade. " +
        "Returns up to 25 servers with grade, score, tool count and context cost, best first unless sorted otherwise.",
      inputSchema: {
        query: z.string().max(200).optional().describe('Text to match in the registry name or host, for example "github" or "weather".'),
        grade: z.enum(GRADES).optional().describe("Only return servers with this grade."),
        sort: z
          .enum(["score", "tokens", "tools", "name"])
          .optional()
          .describe('Order of results: "score" (default, best first), "tokens" (cheapest context first), "tools" or "name".'),
        limit: z.number().int().min(1).max(25).optional().describe("Number of servers to return, 1 to 25. Defaults to 10."),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query, grade, sort, limit }) => {
      const dir = sort === "tokens" || sort === "name" ? "asc" : "desc";
      const page = queryCensus({ q: query, grade, sort, dir, limit: limit ?? 10 });
      return result({
        total: page.total,
        servers: page.servers.map((s) => ({
          name: s.name,
          grade: s.grade,
          score: s.score,
          tools: s.tools,
          tokens: s.tokens,
          page: pageUrl(s.name),
        })),
      });
    },
  );

  server.registerTool(
    "census_summary",
    {
      title: "Summarise the registry census",
      description:
        "Return headline numbers from the latest census of the official MCP registry: servers contacted and graded, " +
        "the grade distribution, typical context cost, and the most common problems.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const s = getCensusSummary();
      return result({
        censusDate: s.generatedAt,
        registry: s.registry,
        graded: s.graded,
        grades: s.grades,
        tokens: s.tokens,
        over10kTokens: s.over10kTokens,
        commonProblems: s.rules.slice(0, 8).map((r) => ({ rule: r.rule, label: ruleLabel(r.rule), servers: r.servers })),
        report: `${SITE_URL}/quality`,
      });
    },
  );

  server.registerTool(
    "lint_server",
    {
      title: "Lint a live MCP endpoint",
      description:
        "Connect to a public MCP server over HTTP right now, list its tools, resources and prompts, and grade them. " +
        "Use this for servers that are not in the registry or to check a fix. Only reads metadata; no tools are called.",
      inputSchema: {
        url: z.string().url().max(2048).describe("Public HTTPS address of the MCP endpoint, for example https://mcp.example.com/mcp."),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ url }) => {
      if (lintLimited()) return failure("Too many live lint requests. Try again in a minute.");

      const check = await validateMcpUrl(url, process.env.NODE_ENV === "production");
      if ("error" in check) return failure(check.error);

      try {
        const inspected = await inspectMcpServer(url);
        const report = lintMcpServer(inspected);
        return result({
          url,
          server: inspected.serverInfo,
          grade: report.grade,
          score: report.score,
          tokens: report.tokenEstimate.total,
          summary: report.summary,
          issues: report.issues.slice(0, 50).map(({ target, severity, rule, message }) => ({ target, severity, rule, message })),
        });
      } catch (error) {
        const code = error instanceof Error ? error.message : "";
        if (code === "UNAUTHORIZED") return failure("The server requires authentication, so it cannot be graded.");
        if (code === "TIMEOUT") return failure("The server did not respond in time.");
        return failure("Could not connect to the server.");
      }
    },
  );

  return server;
}
