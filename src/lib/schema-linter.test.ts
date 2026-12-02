import { describe, expect, it } from "vitest";
import { CONTEXT_COST_RULE, contextCostTier, lintMcpServer } from "@/lib/schema-linter";
import type { InspectResult } from "@/lib/mcp-client";

function server(overrides: Partial<InspectResult>): InspectResult {
  return {
    serverInfo: { name: "fixture", version: "1.0.0" },
    capabilities: { tools: true, resources: false, prompts: false },
    tools: [],
    resources: [],
    prompts: [],
    transport: "streamable-http",
    connectionTimeMs: 1,
    ...overrides,
  };
}

const goodTool = {
  name: "get_weather",
  description: "Look up the current weather conditions for a named city.",
  inputSchema: {
    type: "object",
    properties: { city: { type: "string", description: "City name" } },
    required: ["city"],
  },
};

// Each copy is a clean tool, so only its size can affect the grade
const bulkTools = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    ...goodTool,
    name: `get_weather_${i}`,
    description: `Look up the current weather conditions for a named city. ${"Region notes. ".repeat(18)}`,
  }));

describe("lintMcpServer", () => {
  it("gives a clean, well-described server an A with no issues", () => {
    const report = lintMcpServer(server({ tools: [goodTool] }));
    expect(report).toMatchObject({ grade: "A", score: 100, issues: [] });
  });

  it("scores an empty server 0", () => {
    const report = lintMcpServer(server({}));
    expect(report).toMatchObject({ grade: "F", score: 0 });
    expect(report.issues.map((i) => i.rule)).toContain("server-empty");
  });

  it("deducts for a tool without a description", () => {
    const report = lintMcpServer(server({ tools: [{ ...goodTool, description: undefined }] }));
    expect(report.issues.map((i) => i.rule)).toContain("tool-no-description");
    expect(report.score).toBe(85);
  });
});

describe("context cost", () => {
  it("picks the tier by size", () => {
    expect(contextCostTier(10_000)).toBeNull();
    expect(contextCostTier(10_001)?.maxScore).toBe(89);
    expect(contextCostTier(25_001)?.maxScore).toBe(74);
    expect(contextCostTier(50_001)?.maxScore).toBe(59);
    expect(contextCostTier(100_001)?.maxScore).toBe(39);
  });

  it("caps an otherwise clean server at B above 10,000 tokens", () => {
    const report = lintMcpServer(server({ tools: bulkTools(120) }));
    expect(report.tokenEstimate.total).toBeGreaterThan(10_000);
    expect(report.tokenEstimate.total).toBeLessThan(25_000);
    expect(report.issues.map((i) => [i.rule, i.severity])).toEqual([[CONTEXT_COST_RULE, "warning"]]);
    expect(report).toMatchObject({ grade: "B", score: 89 });
  });

  it("fails a server above 100,000 tokens and explains why", () => {
    const report = lintMcpServer(server({ tools: bulkTools(900) }));
    expect(report).toMatchObject({ grade: "F", score: 39 });
    const issue = report.issues.find((i) => i.rule === CONTEXT_COST_RULE);
    expect(issue?.severity).toBe("error");
    expect(issue?.message).toContain("capped at F");
    expect(report.issues.some((i) => i.rule === "server-grade-f")).toBe(false);
  });
});
