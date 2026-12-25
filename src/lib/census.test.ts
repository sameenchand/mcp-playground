import { describe, expect, it } from "vitest";
import {
  buildSummary,
  getCensusEntry,
  getCensusSummary,
  queryCensus,
  queryRows,
  ruleDocsHref,
  siteOf,
  toEntry,
  type CensusData,
  type CensusRow,
} from "@/lib/census";

const rows: CensusRow[] = [
  { name: "a/alpha", host: "alpha.dev", status: "ok", grade: "A", score: 100, tokens: 500, tools: 3, rules: {} },
  {
    name: "b/beta",
    host: "beta.dev",
    status: "ok",
    grade: "F",
    score: 20,
    tokens: 25_000,
    tools: 40,
    rules: { "tool-no-description": 12, "server-grade-f": 1, "sec-prompt-injection": 1 },
  },
  { name: "c/gamma", host: "gamma.dev", status: "ok", grade: "A", score: 100, tokens: 900, tools: 9, rules: { "tool-no-required": 2 } },
  { name: "d/delta", host: "delta.dev", status: "auth-required" },
  { name: "e/epsilon", host: "alpha.dev", status: "unreachable", detail: "internal detail" },
];

const data: CensusData = {
  generatedAt: "2026-11-29T00:00:00.000Z",
  registry: { activeServers: 10, withRemote: 5, scanned: 5 },
  rows,
};

describe("buildSummary", () => {
  const summary = buildSummary(data);

  it("counts graded servers and grades", () => {
    expect(summary.graded).toBe(3);
    expect(summary.grades).toEqual({ A: 2, B: 0, C: 0, D: 0, F: 1 });
  });

  it("orders outcomes by size and drops empty ones", () => {
    expect(summary.outcomes[0]).toEqual({ status: "ok", servers: 3 });
    expect(summary.outcomes.map((o) => o.status).sort()).toEqual(["auth-required", "ok", "unreachable"]);
  });

  it("reports token cost", () => {
    expect(summary.tokens.max).toBe(25_000);
    expect(summary.tokens.median).toBe(900);
    expect(summary.over10kTokens).toBe(1);
  });

  it("separates security rules and hides the derived grade marker", () => {
    expect(summary.rules.map((r) => r.rule)).toEqual(["tool-no-description", "tool-no-required"]);
    expect(summary.security).toEqual({
      servers: 1,
      rules: [{ rule: "sec-prompt-injection", servers: 1 }],
    });
  });
});

describe("siteOf", () => {
  it("groups a provider's subdomains but keeps shared hosting apart", () => {
    expect(siteOf("api.example.io")).toBe("example.io");
    expect(siteOf("a.b.example.co.uk")).toBe("example.co.uk");
    expect(siteOf("one.workers.dev")).toBe("one.workers.dev");
    expect(siteOf("example.com:8443")).toBe("example.com");
  });

  it("is counted in the summary", () => {
    const summary = buildSummary(data);
    expect(summary.sites).toBe(3);
    expect(summary.onLargeSites).toBe(0);
  });
});

describe("toEntry", () => {
  it("never exposes per-server security matches or internal detail", () => {
    const beta = toEntry(rows[1]!);
    expect(beta.rules).toEqual({ "tool-no-description": 12 });

    const epsilon = toEntry(rows[4]!);
    expect(epsilon).toEqual({ name: "e/epsilon", host: "alpha.dev", status: "unreachable" });
  });
});

describe("toEntry sign-in status", () => {
  it("keeps the sign-in result for servers that ask for credentials", () => {
    const row: CensusRow = { name: "x/y", host: "y.dev", status: "auth-required", auth: "partial", authGaps: ["no-pkce"] };
    expect(toEntry(row)).toEqual({ name: "x/y", host: "y.dev", status: "auth-required", auth: "partial", authGaps: ["no-pkce"] });
    expect(toEntry({ name: "x/z", host: "z.dev", status: "auth-required" })).toEqual({ name: "x/z", host: "z.dev", status: "auth-required" });
  });
});

describe("queryRows", () => {
  it("returns graded servers by score, the one with more tools first on ties", () => {
    const page = queryRows(rows);
    expect(page.servers.map((s) => s.name)).toEqual(["c/gamma", "a/alpha", "b/beta"]);
    expect(page.total).toBe(3);
    expect(page.hasMore).toBe(false);
  });

  it("ranks servers without tools after equally scored servers that have some", () => {
    const empty: CensusRow = { name: "0/empty", host: "empty.dev", status: "ok", grade: "A", score: 100, tokens: 0, tools: 0 };
    expect(queryRows([empty, ...rows]).servers.map((s) => s.name)).toEqual(["c/gamma", "a/alpha", "0/empty", "b/beta"]);
  });

  it("filters by grade, status and search text", () => {
    expect(queryRows(rows, { grade: "F" }).servers.map((s) => s.name)).toEqual(["b/beta"]);
    expect(queryRows(rows, { status: "auth-required" }).servers.map((s) => s.name)).toEqual(["d/delta"]);
    expect(queryRows(rows, { status: "all", q: "ALPHA" }).total).toBe(2);
  });

  it("sorts by token cost and paginates", () => {
    const page = queryRows(rows, { sort: "tokens", limit: 1, offset: 0 });
    expect(page.servers[0]?.name).toBe("b/beta");
    expect(page.hasMore).toBe(true);
    expect(queryRows(rows, { sort: "tokens", dir: "asc", limit: 1 }).servers[0]?.name).toBe("a/alpha");
  });

  it("keeps the best server from each site when asked", () => {
    const more: CensusRow[] = [
      ...rows,
      { name: "f/alpha-two", host: "api.alpha.dev", status: "ok", grade: "B", score: 80, tokens: 100, tools: 2 },
      { name: "g/shared-a", host: "a.workers.dev", status: "ok", grade: "C", score: 60, tokens: 100, tools: 1 },
      { name: "h/shared-b", host: "b.workers.dev", status: "ok", grade: "C", score: 61, tokens: 100, tools: 1 },
    ];
    const page = queryRows(more, { distinct: true });
    expect(page.servers.map((s) => s.name)).toEqual(["c/gamma", "a/alpha", "h/shared-b", "g/shared-a", "b/beta"]);
    expect(page.total).toBe(5);
    expect(queryRows(more).total).toBe(6);
  });

  it("clamps limit and offset", () => {
    expect(queryRows(rows, { limit: 10_000 }).limit).toBe(100);
    expect(queryRows(rows, { limit: -5, offset: -3 })).toMatchObject({ limit: 1, offset: 0 });
  });
});

describe("bundled snapshot", () => {
  it("loads and is internally consistent", () => {
    const summary = getCensusSummary();
    expect(summary.registry.scanned).toBeGreaterThan(1000);
    expect(Object.values(summary.grades).reduce((a, b) => a + b, 0)).toBe(summary.graded);
    expect(summary.outcomes.reduce((a, o) => a + o.servers, 0)).toBe(summary.registry.scanned);

    const first = queryCensus({ limit: 1 }).servers[0];
    expect(first).toBeDefined();
    expect(getCensusEntry(first!.name)).toEqual(first);
    expect(getCensusEntry("does/not-exist")).toBeNull();
  });
});

describe("ruleDocsHref", () => {
  it("links known rules to their row in the grading docs", () => {
    expect(ruleDocsHref("prop-no-description")).toBe("/docs/grading#prop-no-description");
    expect(ruleDocsHref("sec-hidden-characters")).toBe("/docs/grading#sec-hidden-characters");
  });

  it("returns null for rules the docs don't cover", () => {
    expect(ruleDocsHref("server-grade-f")).toBeNull();
    expect(ruleDocsHref("made-up")).toBeNull();
  });
});
