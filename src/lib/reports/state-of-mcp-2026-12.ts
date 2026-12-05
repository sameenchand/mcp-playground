import type { CensusStatus, Grade } from "@/lib/census";

/**
 * Figures from the registry census of December 2, 2026, frozen so the report
 * keeps matching its text after later census runs replace the live data.
 */
export const REPORT = {
  slug: "state-of-mcp-december-2026",
  title: "The State of MCP Servers, December 2026",
  censusDate: "2026-12-02",
  registry: { active: 78_670, withRemote: 54_139 },
  graded: 27_435,
  outcomes: [
    { status: "ok", servers: 27_435 },
    { status: "auth-required", servers: 14_277 },
    { status: "needs-config", servers: 5_085 },
    { status: "unreachable", servers: 3_934 },
    { status: "rate-limited", servers: 2_496 },
    { status: "protocol-error", servers: 741 },
    { status: "timeout", servers: 171 },
  ] satisfies Array<{ status: CensusStatus; servers: number }>,
  grades: { A: 19_326, B: 5_377, C: 2_019, D: 544, F: 169 } satisfies Record<Grade, number>,
  /** Servers with no lint findings at all. */
  clean: 2_510,
  /** Grade distribution by number of tools, in percent of the bucket. */
  bySize: [
    { tools: "1–5", servers: 10_002, A: 78.0, B: 14.8, C: 4.9, D: 1.8, F: 0.5 },
    { tools: "6–15", servers: 10_878, A: 69.4, B: 21.6, C: 7.5, D: 1.3, F: 0.2 },
    { tools: "16–40", servers: 5_322, A: 72.2, B: 19.4, C: 6.5, D: 1.6, F: 0.2 },
    { tools: "41+", servers: 1_195, A: 10.0, B: 43.6, C: 31.1, D: 11.1, F: 4.2 },
  ],
  toolsMedian: 7,
  toolsMax: 2_031,
  /** Servers with more than 40 tools; atCap scored exactly at a context-cost cap; underCapA is the A share of those at or under 10,000 tokens. */
  big: { servers: 1_195, medianTokens: 19_908, over10k: 973, atCap: 781, underCapA: 54 },
  tokens: { p50: 1_679, p90: 9_441, p99: 34_763, max: 1_234_750, over10k: 1_854 },
  connectMs: { p50: 790, p90: 2_334 },
  transport: { streamableHttp: 27_388, sse: 47 },
  withResources: 5_393,
  withPrompts: 4_191,
  hosts: 19_888,
  largestHostServers: 2_362,
  /** Share of contacted servers whose current version was published in October or November 2026. */
  publishedOctNov: 35_643,
  problems: [
    { rule: "tool-no-required", servers: 19_491 },
    { rule: "tool-long-description", servers: 13_037 },
    { rule: "prop-no-description", servers: 11_070 },
    { rule: "server-high-context-cost", servers: 1_854 },
    { rule: "resource-no-description", servers: 806 },
    { rule: "prop-no-type", servers: 434 },
  ],
  security: {
    servers: 157,
    rules: [
      { rule: "sec-sensitive-path", servers: 102 },
      { rule: "sec-prompt-injection", servers: 44 },
      { rule: "sec-hidden-characters", servers: 10 },
      { rule: "sec-tool-shadowing", servers: 10 },
      { rule: "sec-hidden-padding", servers: 6 },
    ],
  },
} as const;
