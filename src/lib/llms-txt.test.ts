import { describe, expect, it } from "vitest";
import { getCensusSummary } from "@/lib/census";
import { buildLlmsTxt } from "@/lib/llms-txt";

describe("buildLlmsTxt", () => {
  const text = buildLlmsTxt("https://example.test", getCensusSummary());

  it("follows the llms.txt layout", () => {
    expect(text.startsWith("# MCP Playground\n\n> ")).toBe(true);
    expect(text).toContain("\n## For agents\n");
    expect(text).toContain("\n## Optional\n");
  });

  it("points at the MCP server and API on the given host", () => {
    expect(text).toContain("(https://example.test/mcp)");
    expect(text).toContain("(https://example.test/api/v1/census)");
    expect(text).not.toContain("mcpplayground.tech");
  });

  it("reports the census numbers", () => {
    const summary = getCensusSummary();
    expect(text).toContain(summary.generatedAt.slice(0, 10));
    expect(text).toContain(summary.graded.toLocaleString("en-US"));
  });
});
