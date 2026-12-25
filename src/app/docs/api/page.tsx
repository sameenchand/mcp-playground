import { CopyButton } from "@/components/ui/copy-button";
import { SITE_URL } from "@/lib/site";

export const metadata = {
  title: "Public API — MCP Playground Docs",
  description:
    "API reference for MCP Playground's public REST API. Check server health, inspect capabilities, browse the registry, and read census quality grades programmatically.",
};

const BASE = SITE_URL;

function Endpoint({
  method,
  path,
  description,
  children,
}: {
  method: string;
  path: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-12" id={path.replace(/[/?=&]/g, "-")}>
      <div className="flex items-center gap-3 mb-2">
        <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-green-500/10 text-green-500 border border-green-500/20">
          {method}
        </span>
        <code className="text-sm font-mono text-foreground">{path}</code>
      </div>
      <p className="text-sm text-muted-foreground mb-4">{description}</p>
      {children}
    </section>
  );
}

function Param({
  name,
  type,
  required,
  children,
}: {
  name: string;
  type: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3 py-2">
      <code className="text-xs font-mono text-primary shrink-0 min-w-[80px]">
        {name}
      </code>
      <div className="flex items-start gap-2 flex-1">
        <span className="text-[10px] font-mono text-muted-foreground/60 shrink-0 mt-0.5">
          {type}
        </span>
        {required && (
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 shrink-0 mt-0.5">
            required
          </span>
        )}
        <p className="text-xs text-muted-foreground">{children}</p>
      </div>
    </div>
  );
}

function CodeBlock({ code, language = "json" }: { code: string; language?: string }) {
  return (
    <div className="relative group rounded-lg bg-muted/20 border border-border/50 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 border-b border-border/40 bg-muted/20">
        <span className="text-[11px] font-mono text-muted-foreground/60">
          {language}
        </span>
        <CopyButton value={code} />
      </div>
      <pre className="px-4 py-3.5 text-xs font-mono text-foreground overflow-x-auto whitespace-pre leading-relaxed">
        {code}
      </pre>
    </div>
  );
}

export default function ApiDocsPage() {
  return (
    <article className="max-w-none">
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-2">
          Reference
        </p>
        <h1 className="text-3xl font-bold text-foreground mb-3">
          Public API
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          MCP Playground exposes a free, CORS-enabled REST API. Use it to
          check server health in CI, list available tools programmatically,
          or build your own integrations on top of the MCP registry.
        </p>
      </div>

      {/* Base URL */}
      <div className="mb-8 rounded-lg border border-border/40 p-4">
        <p className="text-xs font-medium text-foreground mb-1">Base URL</p>
        <code className="text-sm font-mono text-muted-foreground">
          {BASE}/api/v1
        </code>
      </div>

      {/* MCP server */}
      <div className="mb-8 rounded-lg border border-primary/30 bg-primary/5 p-4">
        <p className="text-xs font-semibold text-foreground mb-1">Use it from an agent</p>
        <p className="text-xs text-muted-foreground mb-3">
          The census is also an MCP server at <code className="text-xs bg-muted/50 px-1.5 py-0.5 rounded">{SITE_URL}/mcp</code>{" "}
          (Streamable HTTP, no key). Its tools are <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">get_server_grade</code>,{" "}
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">search_servers</code>,{" "}
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">census_summary</code>,{" "}
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">get_server_changes</code> and{" "}
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">lint_server</code>, so an agent can check a server
          before it installs one. Live lints are limited to 10 per minute per IP.
        </p>
        <CodeBlock
          code={JSON.stringify({ mcpServers: { "mcp-census": { url: `${SITE_URL}/mcp` } } }, null, 2)}
        />
      </div>

      {/* Rate limits */}
      <div className="mb-10 rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-4">
        <p className="text-xs font-semibold text-foreground mb-2">
          Rate limits
        </p>
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>
            <code className="text-xs bg-muted/50 px-1.5 py-0.5 rounded">/health</code>{" "}
            — 30 requests per minute per IP
          </p>
          <p>
            <code className="text-xs bg-muted/50 px-1.5 py-0.5 rounded">/inspect</code>{" "}
            — 10 requests per minute per IP
          </p>
          <p>
            <code className="text-xs bg-muted/50 px-1.5 py-0.5 rounded">/registry/servers</code>{" "}
            — 20 requests per minute per IP
          </p>
          <p>
            <code className="text-xs bg-muted/50 px-1.5 py-0.5 rounded">/lint</code>{" "}
            — 10 requests per minute per IP
          </p>
          <p>
            <code className="text-xs bg-muted/50 px-1.5 py-0.5 rounded">/scan-batch</code>{" "}
            — 20 requests per minute per IP
          </p>
          <p>
            <code className="text-xs bg-muted/50 px-1.5 py-0.5 rounded">/census</code>{" "}
            — 60 requests per minute per IP
          </p>
        </div>
        <p className="text-xs text-muted-foreground/60 mt-2">
          Exceeding limits returns <code className="text-xs bg-muted/50 px-1 rounded">429</code> with a{" "}
          <code className="text-xs bg-muted/50 px-1 rounded">RATE_LIMITED</code> error code.
        </p>
      </div>

      {/* Health endpoint */}
      <Endpoint
        method="GET"
        path="/api/v1/health"
        description="Lightweight health check. Pings an MCP server with a minimal initialize request and returns status and latency."
      >
        <h4 className="text-xs font-semibold text-foreground mb-2">
          Query parameters
        </h4>
        <div className="divide-y divide-border/30 mb-4">
          <Param name="url" type="string" required>
            The MCP server URL to check. Supports <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">http(s)://</code> and <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">ws(s)://</code> schemes.
          </Param>
        </div>

        <h4 className="text-xs font-semibold text-foreground mb-2">
          Example request
        </h4>
        <CodeBlock
          language="bash"
          code={`curl "${BASE}/api/v1/health?url=https://mcp.deepwiki.com/mcp"`}
        />

        <h4 className="text-xs font-semibold text-foreground mt-4 mb-2">
          Example response
        </h4>
        <CodeBlock
          code={JSON.stringify(
            {
              ok: true,
              status: "up",
              latencyMs: 342,
              statusCode: 200,
              url: "https://mcp.deepwiki.com/mcp",
              _meta: { api: "v1", docs: `${BASE}/docs/api` },
            },
            null,
            2,
          )}
        />

        <h4 className="text-xs font-semibold text-foreground mt-4 mb-2">
          Status values
        </h4>
        <div className="space-y-1 text-xs text-muted-foreground">
          <p>
            <code className="bg-muted/50 px-1.5 py-0.5 rounded text-green-500">&quot;up&quot;</code>{" "}
            — Server responded successfully
          </p>
          <p>
            <code className="bg-muted/50 px-1.5 py-0.5 rounded text-yellow-500">&quot;auth_required&quot;</code>{" "}
            — Server returned 401 or 403
          </p>
          <p>
            <code className="bg-muted/50 px-1.5 py-0.5 rounded text-red-500">&quot;down&quot;</code>{" "}
            — Server unreachable or returned 5xx
          </p>
        </div>
      </Endpoint>

      {/* Inspect endpoint */}
      <Endpoint
        method="GET"
        path="/api/v1/inspect"
        description="Connect to an MCP server and return all tools, resources, and prompts with their full JSON Schemas."
      >
        <h4 className="text-xs font-semibold text-foreground mb-2">
          Query parameters
        </h4>
        <div className="divide-y divide-border/30 mb-4">
          <Param name="url" type="string" required>
            The MCP server URL to inspect. Supports <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">http(s)://</code> and <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">ws(s)://</code> schemes.
          </Param>
        </div>

        <h4 className="text-xs font-semibold text-foreground mb-2">
          Example request
        </h4>
        <CodeBlock
          language="bash"
          code={`curl "${BASE}/api/v1/inspect?url=https://mcp.deepwiki.com/mcp"`}
        />

        <h4 className="text-xs font-semibold text-foreground mt-4 mb-2">
          Example response (truncated)
        </h4>
        <CodeBlock
          code={JSON.stringify(
            {
              ok: true,
              url: "https://mcp.deepwiki.com/mcp",
              serverInfo: { name: "deepwiki", version: "1.0.0" },
              capabilities: { tools: true, resources: false, prompts: false },
              transport: "streamable-http",
              connectionTimeMs: 523,
              tools: [
                {
                  name: "ask_question",
                  description: "Ask a question about a GitHub repository",
                  inputSchema: { type: "object", properties: { "...": "..." } },
                },
              ],
              resources: [],
              prompts: [],
              _meta: { api: "v1", docs: `${BASE}/docs/api` },
            },
            null,
            2,
          )}
        />

        <div className="mt-4 rounded-lg bg-muted/10 border border-border/40 px-4 py-3 text-xs text-muted-foreground">
          <strong className="text-foreground font-medium">Note:</strong> This
          endpoint does not support auth headers. For servers that require
          authentication, use the Playground UI or{" "}
          <code className="bg-muted/50 px-1 rounded">POST /api/mcp/inspect</code>{" "}
          with headers in the request body.
        </div>
      </Endpoint>

      {/* Lint endpoint */}
      <Endpoint
        method="GET"
        path="/api/v1/lint"
        description="Connect to an MCP server, run all 15+ quality lint rules, and return a letter grade (A–F), score, per-issue breakdown, and token cost estimate."
      >
        <h4 className="text-xs font-semibold text-foreground mb-2">
          Query parameters
        </h4>
        <div className="divide-y divide-border/30 mb-4">
          <Param name="url" type="string" required>
            The MCP server URL to lint. Supports{" "}
            <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">http(s)://</code> and{" "}
            <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">ws(s)://</code> schemes.
          </Param>
        </div>

        <h4 className="text-xs font-semibold text-foreground mb-2">
          Example request
        </h4>
        <CodeBlock
          language="bash"
          code={`curl "${BASE}/api/v1/lint?url=https://mcp.deepwiki.com/mcp"`}
        />

        <h4 className="text-xs font-semibold text-foreground mt-4 mb-2">
          Example response
        </h4>
        <CodeBlock
          code={JSON.stringify(
            {
              ok: true,
              url: "https://mcp.deepwiki.com/mcp",
              server: { name: "deepwiki", version: "1.0.0" },
              transport: "streamable-http",
              grade: "A",
              score: 96,
              summary: {
                errors: 0,
                warnings: 1,
                infos: 2,
                toolsChecked: 4,
                resourcesChecked: 0,
                promptsChecked: 0,
              },
              issues: [
                {
                  target: "ask_question",
                  category: "tool",
                  severity: "warning",
                  rule: "tool-long-description",
                  message: "Description is very long (>300 chars) — consider trimming",
                },
              ],
              tokenEstimate: {
                total: 820,
                perTool: [{ name: "ask_question", tokens: 820 }],
              },
              _meta: { api: "v1", docs: `${BASE}/docs/api` },
            },
            null,
            2,
          )}
        />

        <div className="mt-4 rounded-lg bg-muted/10 border border-border/40 px-4 py-3 text-xs text-muted-foreground">
          <strong className="text-foreground font-medium">Grades:</strong>{" "}
          A (90–100) · B (75–89) · C (60–74) · D (40–59) · F (0–39).
          Each item is scored out of 100 (error −30, warning −10, info −2) and the server gets the average.
          Servers with no tools automatically receive F.
        </div>
      </Endpoint>

      {/* Registry endpoint */}
      <Endpoint
        method="GET"
        path="/api/v1/registry/servers"
        description="Browse and search the official MCP server registry. Returns server metadata, package info, and remote endpoint URLs."
      >
        <h4 className="text-xs font-semibold text-foreground mb-2">
          Query parameters
        </h4>
        <div className="divide-y divide-border/30 mb-4">
          <Param name="id" type="string">
            Fetch a single server by registry name (e.g.{" "}
            <code className="bg-muted/50 px-1 rounded">deepwiki/deepwiki</code>
            ). Returns a single server object instead of a list.
          </Param>
          <Param name="q" type="string">
            Search by name, description, or ID. Case-insensitive substring match.
          </Param>
          <Param name="remote" type="boolean">
            Set to <code className="bg-muted/50 px-1 rounded">true</code> to
            only return servers that have a remote HTTP endpoint URL.
          </Param>
          <Param name="limit" type="number">
            Results per page. Default: 50, max: 200.
          </Param>
          <Param name="offset" type="number">
            Skip N results for pagination. Default: 0.
          </Param>
        </div>

        <h4 className="text-xs font-semibold text-foreground mb-2">
          Example — list all servers with a remote endpoint
        </h4>
        <CodeBlock
          language="bash"
          code={`curl "${BASE}/api/v1/registry/servers?remote=true&limit=10"`}
        />

        <h4 className="text-xs font-semibold text-foreground mt-4 mb-2">
          Example — search for a server
        </h4>
        <CodeBlock
          language="bash"
          code={`curl "${BASE}/api/v1/registry/servers?q=filesystem&limit=5"`}
        />

        <h4 className="text-xs font-semibold text-foreground mt-4 mb-2">
          Example — fetch a single server by ID
        </h4>
        <CodeBlock
          language="bash"
          code={`curl "${BASE}/api/v1/registry/servers?id=deepwiki/deepwiki"`}
        />

        <h4 className="text-xs font-semibold text-foreground mt-4 mb-2">
          Example response (list)
        </h4>
        <CodeBlock
          code={JSON.stringify(
            {
              ok: true,
              servers: [
                {
                  id: "deepwiki/deepwiki",
                  name: "DeepWiki",
                  description: "Query any GitHub repository docs",
                  remoteUrl: "https://mcp.deepwiki.com/mcp",
                  packages: [{ registry_name: "npm", name: "deepwiki" }],
                },
              ],
              pagination: {
                total: 156,
                limit: 10,
                offset: 0,
                hasMore: true,
              },
              _meta: { api: "v1", docs: `${BASE}/docs/api` },
            },
            null,
            2,
          )}
        />
      </Endpoint>


      {/* Census endpoint */}
      <Endpoint
        method="GET"
        path="/api/v1/census"
        description="Quality grades from the registry census. Every remote server in the official MCP registry is contacted once and graded with the schema linter. Look up one server, or search and page through all of them."
      >
        <h4 className="text-xs font-semibold text-foreground mb-2">
          Query parameters
        </h4>
        <div className="divide-y divide-border/30 mb-4">
          <Param name="name" type="string">
            Return a single server by its registry name (e.g. <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">com.example/server</code>), with a <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">history</code> array of its score and grade in each census run, oldest first. Other parameters are ignored.
          </Param>
          <Param name="q" type="string">
            Search by registry name or host (case-insensitive substring).
          </Param>
          <Param name="grade" type="string">
            Only servers with this grade: <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">A</code>, <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">B</code>, <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">C</code>, <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">D</code> or <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">F</code>.
          </Param>
          <Param name="status" type="string">
            Connection outcome. Default <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">ok</code> (graded servers). Also <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">auth-required</code>, <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">needs-config</code>, <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">unreachable</code>, <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">rate-limited</code>, <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">protocol-error</code>, <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">timeout</code>, or <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">all</code>.
          </Param>
          <Param name="sort" type="string">
            <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">score</code> (default), <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">tokens</code>, <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">tools</code>, <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">name</code> or <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">connectMs</code>.
          </Param>
          <Param name="dir" type="string">
            <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">asc</code> or <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">desc</code>.
          </Param>
          <Param name="limit" type="number">
            Results per page. Default 25, max 100.
          </Param>
          <Param name="offset" type="number">
            Number of results to skip. Default 0.
          </Param>
          <Param name="distinct" type="string">
            Set to <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">site</code> to keep only the best-ranked server from each site. Some sites publish thousands of near-identical servers.
          </Param>
        </div>

        <h4 className="text-xs font-semibold text-foreground mb-2">
          Example request
        </h4>
        <CodeBlock
          language="bash"
          code={`# The ten servers with the largest context cost
curl "${BASE}/api/v1/census?sort=tokens&limit=10"

# One server
curl "${BASE}/api/v1/census?name=com.example/server"`}
        />

        <h4 className="text-xs font-semibold text-foreground mt-4 mb-2">
          Example response
        </h4>
        <CodeBlock
          code={JSON.stringify(
            {
              ok: true,
              servers: [
                {
                  name: "com.example/server",
                  host: "mcp.example.com",
                  status: "ok",
                  transport: "streamable-http",
                  connectMs: 412,
                  tools: 7,
                  resources: 0,
                  prompts: 0,
                  grade: "B",
                  score: 83,
                  tokens: 1777,
                  errors: 0,
                  warnings: 4,
                  rules: { "tool-long-description": 4, "tool-no-required": 2 },
                },
              ],
              pagination: { total: 27435, limit: 1, offset: 0, hasMore: true },
              generatedAt: "2026-12-02T04:40:26.086Z",
              _meta: { api: "v1", docs: `${BASE}/docs/api` },
            },
            null,
            2,
          )}
        />
        <p className="text-xs text-muted-foreground mt-3">
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">tokens</code> is the estimated cost of loading the server&apos;s tool definitions.{" "}
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">rules</code> maps each lint rule to the number of times it fired. Registry-wide totals are at{" "}
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">/api/v1/census/summary</code>.
        </p>
      </Endpoint>

      {/* Census changes endpoint */}
      <Endpoint
        method="GET"
        path="/api/v1/census/changes"
        description="What servers changed between census runs. Each run fingerprints every tool's description and input schema, and the next run reports the tools each server added, removed, reworded or reshaped. Without a name it returns the latest comparison; with a name, that server's changes in every kept run."
      >
        <h4 className="text-xs font-semibold text-foreground mb-2">
          Query parameters
        </h4>
        <div className="divide-y divide-border/30 mb-4">
          <Param name="name" type="string">
            Return one server&apos;s changes by its registry name, newest first.
          </Param>
          <Param name="limit" type="number">
            Servers per list in the latest comparison. Default 25, max 100.
          </Param>
        </div>

        <h4 className="text-xs font-semibold text-foreground mb-2">
          Example request
        </h4>
        <CodeBlock
          language="bash"
          code={`# The latest comparison
curl "${BASE}/api/v1/census/changes"

# One server
curl "${BASE}/api/v1/census/changes?name=com.example/server"`}
        />

        <h4 className="text-xs font-semibold text-foreground mt-4 mb-2">
          Example response for one server
        </h4>
        <CodeBlock
          code={JSON.stringify(
            {
              ok: true,
              name: "com.example/server",
              changes: [
                {
                  date: "2026-12-28",
                  from: "2026-12-25",
                  change: {
                    name: "com.example/server",
                    added: ["delete_record"],
                    reworded: ["search"],
                    counts: [1, 0, 1, 0],
                    acts: ["delete_record"],
                    version: ["1.4.0", "1.4.0"],
                  },
                },
              ],
              _meta: { api: "v1", docs: `${BASE}/docs/api` },
            },
            null,
            2,
          )}
        />
        <p className="text-xs text-muted-foreground mt-3">
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">counts</code> holds the number of tools added, removed, reworded and reshaped, in that order; the name lists are cut off at 12.{" "}
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">acts</code> lists added tools whose names suggest an action such as delete, send or run.{" "}
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">version</code> is the version the server reported before and after, and{" "}
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">access</code> appears when a server started or stopped asking for credentials. Before two runs exist to compare, the latest comparison is{" "}
          <code className="text-xs bg-muted/50 px-1 py-0.5 rounded">{"{ run: null }"}</code>.
        </p>
      </Endpoint>

      {/* Badge endpoint */}
      <Endpoint
        method="GET"
        path="/api/v1/badge"
        description="SVG badge showing a server's census grade and score. Always returns an image: servers that are not graded get a neutral badge."
      >
        <h4 className="text-xs font-semibold text-foreground mb-2">
          Query parameters
        </h4>
        <div className="divide-y divide-border/30 mb-4">
          <Param name="server" type="string" required>
            The server&apos;s registry name.
          </Param>
        </div>

        <h4 className="text-xs font-semibold text-foreground mb-2">
          Add it to a README
        </h4>
        <CodeBlock
          language="markdown"
          code={`[![MCP quality](${BASE}/api/v1/badge?server=com.example/server)](${BASE}/server/com.example%2Fserver)`}
        />
      </Endpoint>

      {/* Error format */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-foreground mb-3">
          Error format
        </h2>
        <p className="text-sm text-muted-foreground leading-relaxed mb-4">
          All error responses follow the same shape:
        </p>
        <CodeBlock
          code={JSON.stringify(
            {
              ok: false,
              error: "Human-readable error message.",
              code: "ERROR_CODE",
              _meta: { api: "v1", docs: `${BASE}/docs/api` },
            },
            null,
            2,
          )}
        />
        <h4 className="text-xs font-semibold text-foreground mt-4 mb-2">
          Error codes
        </h4>
        <div className="space-y-2 text-xs text-muted-foreground">
          {[
            { code: "MISSING_PARAM", status: 400, desc: "A required query parameter is missing." },
            { code: "INVALID_PARAMS", status: 400, desc: "A query parameter has an invalid value." },
            { code: "INVALID_URL", status: 400, desc: "The URL is malformed or points to a private/local address." },
            { code: "UNAUTHORIZED", status: 401, desc: "The server requires authentication." },
            { code: "NOT_FOUND", status: 404, desc: "The requested server was not found in the registry." },
            { code: "TIMEOUT", status: 408, desc: "The server did not respond within the timeout period." },
            { code: "RATE_LIMITED", status: 429, desc: "Too many requests from your IP." },
            { code: "CONNECTION_FAILED", status: 502, desc: "Could not establish a connection to the server." },
            { code: "REGISTRY_ERROR", status: 502, desc: "Failed to fetch data from the upstream MCP registry." },
            { code: "INTERNAL_ERROR", status: 500, desc: "An unexpected server-side error." },
          ].map((item) => (
            <div key={item.code} className="flex gap-3">
              <code className="text-xs font-mono text-primary shrink-0 min-w-[140px]">
                {item.code}
              </code>
              <span className="text-muted-foreground/50 shrink-0 w-8">
                {item.status}
              </span>
              <span>{item.desc}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Usage examples */}
      <section className="mb-10">
        <h2 className="text-xl font-semibold text-foreground mb-3">
          Usage examples
        </h2>

        <h4 className="text-xs font-semibold text-foreground mb-2">
          CI health check (GitHub Actions)
        </h4>
        <CodeBlock
          language="yaml"
          code={`- name: Check MCP server health
  run: |
    STATUS=$(curl -s "${BASE}/api/v1/health?url=\${{ env.MCP_SERVER_URL }}" | jq -r '.status')
    if [ "$STATUS" != "up" ]; then
      echo "MCP server is $STATUS"
      exit 1
    fi`}
        />

        <h4 className="text-xs font-semibold text-foreground mt-6 mb-2">
          List all tools for a server (JavaScript)
        </h4>
        <CodeBlock
          language="javascript"
          code={`const res = await fetch(
  "${BASE}/api/v1/inspect?url=https://mcp.deepwiki.com/mcp"
);
const { tools } = await res.json();
console.log(tools.map(t => t.name));`}
        />

        <h4 className="text-xs font-semibold text-foreground mt-6 mb-2">
          Find servers with remote endpoints (Python)
        </h4>
        <CodeBlock
          language="python"
          code={`import requests

res = requests.get("${BASE}/api/v1/registry/servers", params={
    "remote": "true",
    "limit": 20,
})
for server in res.json()["servers"]:
    print(f"{server['name']}: {server['remoteUrl']}")`}
        />
      </section>
    </article>
  );
}
