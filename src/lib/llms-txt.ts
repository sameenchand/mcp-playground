import type { CensusSummary } from "@/lib/census";

const num = (n: number) => n.toLocaleString("en-US");

/** The /llms.txt index (llmstxt.org) that points agents at the census, API and docs. */
export function buildLlmsTxt(base: string, summary: CensusSummary): string {
  const day = summary.generatedAt.slice(0, 10);
  const shareA = summary.graded > 0 ? Math.round((summary.grades.A / summary.graded) * 100) : 0;

  return `# MCP Playground

> Quality grades for Model Context Protocol (MCP) servers. Every week the census connects to each remote server in the official MCP registry, lints its tools, resources and prompts, and grades it A to F. Agents can look up a grade before installing a server, or grade any public endpoint live.

The latest census (${day}) contacted ${num(summary.registry.scanned)} servers and graded ${num(summary.graded)}; ${shareA}% received an A. Grades are computed from the server's own metadata only: no tools are called.

## For agents

- [MCP server](${base}/mcp): Streamable HTTP, no auth. Tools: get_server_grade, get_server_changes, search_servers, census_summary, lint_server.
- [Census API](${base}/api/v1/census): GET ?name=<registry name> for one server and its grade history; GET ?q=&grade=&sort=&limit= to search.
- [Census summary](${base}/api/v1/census/summary): grade distribution, context cost and the most common problems.
- [Change log](${base}/api/v1/census/changes): what servers changed since the last run; GET ?name=<registry name> for one server.
- [Live lint](${base}/api/v1/lint): GET ?url=<server url> grades a public MCP endpoint now.

## Docs

- [Grading](${base}/docs/grading): every rule, its severity, the scoring formula and grade thresholds.
- [API reference](${base}/docs/api): all public endpoints with examples.
- [CI and CLI](${base}/docs/ci): mcpx lint and mcpx grade in GitHub Actions, with --min-grade gates.
- [Quality report](${base}/quality): the latest census results.
- [The State of MCP Servers, December 2026](${base}/reports/state-of-mcp-december-2026): findings from the census of December 2, 2026.

## Optional

- [Server pages](${base}/server/{registry name}): one page per graded server, URL-encoded name.
- [Grade badge](${base}/api/v1/badge?server={registry name}): SVG badge for a README.
- [Playground](${base}/playground?url={server url}): call a remote server's tools in the browser.
`;
}
