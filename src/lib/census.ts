/**
 * Registry census — a full pass over every remote server in the official MCP
 * registry, graded with the same rules as the schema linter.
 *
 * The snapshot is produced by `pnpm census` in the mcpx repository and copied
 * here with `pnpm sync-census`. Server-side only: the file is read from disk
 * once per process and kept in memory.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

// ── Types ──────────────────────────────────────────────────────────────────

export type CensusStatus =
  | "ok"
  | "auth-required"
  | "needs-config"
  | "protocol-error"
  | "rate-limited"
  | "timeout"
  | "unreachable"
  | "error";

export type Grade = "A" | "B" | "C" | "D" | "F";

/** A row as stored in the snapshot file. */
export interface CensusRow {
  name: string;
  host: string;
  publishedAt?: string;
  status: CensusStatus;
  transport?: string;
  connectMs?: number;
  tools?: number;
  resources?: number;
  prompts?: number;
  grade?: string;
  score?: number;
  tokens?: number;
  errors?: number;
  warnings?: number;
  /** rule id -> number of times it fired */
  rules?: Record<string, number>;
  detail?: string;
  auth?: AuthKind;
  authGaps?: string[];
  hints?: ToolHints;
}

export interface CensusData {
  generatedAt: string;
  registry: { activeServers: number; withRemote: number; scanned: number };
  rows: CensusRow[];
}

/** A row as exposed to pages and the public API. */
export interface CensusEntry {
  name: string;
  host: string;
  status: CensusStatus;
  transport?: string;
  connectMs?: number;
  tools?: number;
  resources?: number;
  prompts?: number;
  grade?: Grade;
  score?: number;
  tokens?: number;
  errors?: number;
  warnings?: number;
  rules?: Record<string, number>;
  /** For a server that asks for credentials: whether a standard client could sign in by itself. */
  auth?: AuthKind;
  /** What such a client would be missing. */
  authGaps?: string[];
  /** How many of the server's tools carry what client directory reviews ask for. */
  hints?: ToolHints;
}

/** Tools that have a display title, a read-only or destructive hint, and an output schema. */
export interface ToolHints {
  titled: number;
  behaviour: number;
  output: number;
}

export type AuthKind = "oauth" | "partial" | "manual";

export const AUTH_LABELS: Record<AuthKind, string> = {
  oauth: "An MCP client can sign in by itself",
  partial: "OAuth is advertised, but something a client needs is missing",
  manual: "No OAuth discovery: you have to obtain a credential and paste it in",
};

export const AUTH_GAP_LABELS: Record<string, string> = {
  "no-challenge": "The 401 response does not point to its resource metadata",
  "no-resource-metadata": "No protected resource metadata (RFC 9728)",
  "no-issuer-metadata": "The authorization server does not describe itself",
  "no-pkce": "PKCE with S256 is not advertised",
  "no-registration": "No client ID metadata documents and no dynamic registration",
};

export interface Quantiles {
  median: number;
  p90: number;
  p99: number;
  max: number;
}

export interface CensusSummary {
  generatedAt: string;
  registry: { activeServers: number; withRemote: number; scanned: number };
  graded: number;
  /** Distinct sites the graded servers are hosted on. One site can publish thousands of servers. */
  sites: number;
  /** Graded servers that sit on a site publishing more than 100 of them. */
  onLargeSites: number;
  outcomes: Array<{ status: CensusStatus; servers: number }>;
  grades: Record<Grade, number>;
  tokens: Quantiles;
  tools: Quantiles;
  /** Servers whose tool definitions cost more than 10,000 tokens. */
  over10kTokens: number;
  /**
   * Of the graded servers with tools that were checked for it, how many have a
   * title, a behaviour hint or an output schema on every tool. Absent until a
   * census run records it.
   */
  directory?: { servers: number; titled: number; behaviour: number; output: number };
  /** Quality rules, most common first. Security rules are reported separately. */
  rules: Array<{ rule: string; servers: number }>;
  security: {
    servers: number;
    rules: Array<{ rule: string; servers: number }>;
  };
}

export type CensusSortKey = "score" | "tokens" | "tools" | "name" | "connectMs";

export interface CensusQuery {
  q?: string;
  grade?: Grade;
  /** Defaults to "ok" (graded servers). Use "all" for every outcome. */
  status?: CensusStatus | "all";
  sort?: CensusSortKey;
  dir?: "asc" | "desc";
  limit?: number;
  offset?: number;
  /** Keep only the best-ranked server from each site. */
  distinct?: boolean;
}

export interface CensusPage {
  servers: CensusEntry[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

// ── Constants ──────────────────────────────────────────────────────────────

export const GRADES: Grade[] = ["A", "B", "C", "D", "F"];

export const CENSUS_STATUSES: CensusStatus[] = [
  "ok",
  "auth-required",
  "needs-config",
  "unreachable",
  "rate-limited",
  "protocol-error",
  "timeout",
  "error",
];

export const STATUS_LABELS: Record<CensusStatus, string> = {
  ok: "Answered and graded",
  "auth-required": "Requires sign-in or an API key",
  "needs-config": "Needs configuration before connecting",
  unreachable: "Could not be reached",
  "rate-limited": "Refused with a rate limit",
  "protocol-error": "Reachable, but the MCP handshake failed",
  timeout: "No answer within the time limit",
  error: "Other error",
};

/** Plain-language names for lint rules, used wherever a rule ID is shown. */
export const RULE_LABELS: Record<string, string> = {
  "tool-no-description": "Tool has no description",
  "tool-short-description": "Tool description is too short",
  "tool-long-description": "Tool description is longer than 300 characters",
  "tool-description-is-name": "Tool description just repeats the name",
  "tool-no-schema": "Tool has no input schema",
  "tool-schema-not-object": "Input schema is not an object",
  "tool-no-required": "Tool marks no parameters as required",
  "tool-empty-schema": "Tool accepts no arguments",
  "tool-name-convention": "Tool name uses unusual characters",
  "prop-no-description": "Parameter has no description",
  "prop-no-type": "Parameter has no type",
  "required-not-in-properties": "Required parameter is not defined",
  "resource-no-name": "Resource has no name",
  "resource-no-description": "Resource has no description",
  "resource-no-mimetype": "Resource has no MIME type",
  "prompt-no-description": "Prompt has no description",
  "prompt-arg-no-description": "Prompt argument has no description",
  "server-empty": "Server exposes nothing",
  "server-no-name": "Server reports no name",
  "server-no-version": "Server reports no version",
  "server-duplicate-tools": "Duplicate tool names",
  "server-high-context-cost": "Tool definitions cost more than 10,000 tokens",
  "sec-sensitive-path": "Metadata mentions credential files or paths",
  "sec-prompt-injection": "Metadata carries instructions for the model",
  "sec-hidden-characters": "Metadata contains hidden characters",
  "sec-tool-shadowing": "Metadata refers to other servers' tools",
  "sec-hidden-padding": "Metadata hides text behind padding",
};

export function ruleLabel(rule: string): string {
  return RULE_LABELS[rule] ?? rule;
}

/** Where a rule is explained, or null for a rule the docs don't cover. */
export function ruleDocsHref(rule: string): string | null {
  return rule in RULE_LABELS ? `/docs/grading#${rule}` : null;
}

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 25;

// The grade-F marker is a consequence of the score, not a finding of its own.
const DERIVED_RULES = new Set(["server-grade-f"]);

const isSecurityRule = (rule: string) => rule.startsWith("sec-");

// ── Pure helpers (exported for tests) ──────────────────────────────────────

function isGrade(value: string | undefined): value is Grade {
  return value !== undefined && (GRADES as string[]).includes(value);
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
}

function quantiles(values: number[]): Quantiles {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    median: quantile(sorted, 0.5),
    p90: quantile(sorted, 0.9),
    p99: quantile(sorted, 0.99),
    max: sorted[sorted.length - 1] ?? 0,
  };
}

/**
 * Shape a stored row for public display. Per-server security matches are left
 * out: they are pattern matches that need a human look, so only the totals
 * are published.
 */
/** Hosting platforms where each subdomain belongs to a different customer. */
const SHARED_HOSTING = new Set([
  "workers.dev", "pages.dev", "vercel.app", "netlify.app", "onrender.com", "railway.app",
  "fly.dev", "run.app", "herokuapp.com", "supabase.co", "deno.dev", "hf.space", "modal.run",
  "replit.app", "github.io", "ngrok-free.app", "ngrok.app", "trycloudflare.com", "apify.actor",
  "azurewebsites.net", "azurecontainerapps.io", "amazonaws.com", "glitch.me", "koyeb.app",
]);

/**
 * The site a server belongs to, so that many servers on one provider's
 * subdomains count as one site. On shared hosting each subdomain is its own site.
 */
export function siteOf(host: string): string {
  const labels = host.replace(/:\d+$/, "").toLowerCase().split(".");
  if (labels.length <= 2) return labels.join(".");
  const tail = labels.slice(-2);
  // Two-level public suffixes such as co.uk and com.au
  const twoLevel = tail[1]!.length === 2 && tail[0]!.length <= 3;
  const keep = twoLevel || SHARED_HOSTING.has(tail.join(".")) ? 3 : 2;
  return labels.slice(-keep).join(".");
}

export function toEntry(row: CensusRow): CensusEntry {
  const entry: CensusEntry = { name: row.name, host: row.host, status: row.status };
  if (row.status === "auth-required" && row.auth) {
    entry.auth = row.auth;
    if (row.authGaps?.length) entry.authGaps = row.authGaps;
  }
  if (row.status !== "ok") return entry;

  const rules: Record<string, number> = {};
  for (const [rule, count] of Object.entries(row.rules ?? {})) {
    if (!isSecurityRule(rule) && !DERIVED_RULES.has(rule)) rules[rule] = count;
  }

  return {
    ...entry,
    transport: row.transport,
    connectMs: row.connectMs,
    tools: row.tools ?? 0,
    resources: row.resources ?? 0,
    prompts: row.prompts ?? 0,
    grade: isGrade(row.grade) ? row.grade : "F",
    score: row.score ?? 0,
    tokens: row.tokens ?? 0,
    errors: row.errors ?? 0,
    warnings: row.warnings ?? 0,
    rules,
    ...(row.hints ? { hints: row.hints } : {}),
  };
}

export function buildSummary(data: CensusData): CensusSummary {
  const ok = data.rows.filter((r) => r.status === "ok");

  const siteSizes = new Map<string, number>();
  for (const r of ok) {
    const site = siteOf(r.host);
    siteSizes.set(site, (siteSizes.get(site) ?? 0) + 1);
  }

  const statusCount = new Map<CensusStatus, number>();
  for (const r of data.rows) statusCount.set(r.status, (statusCount.get(r.status) ?? 0) + 1);

  const grades: Record<Grade, number> = { A: 0, B: 0, C: 0, D: 0, F: 0 };
  const ruleServers = new Map<string, number>();
  let withSecurity = 0;
  let over10kTokens = 0;

  const directory = { servers: 0, titled: 0, behaviour: 0, output: 0 };

  for (const r of ok) {
    const tools = r.tools ?? 0;
    if (r.hints && tools > 0) {
      directory.servers += 1;
      if (r.hints.titled >= tools) directory.titled += 1;
      if (r.hints.behaviour >= tools) directory.behaviour += 1;
      if (r.hints.output >= tools) directory.output += 1;
    }
    grades[isGrade(r.grade) ? r.grade : "F"] += 1;
    if ((r.tokens ?? 0) > 10_000) over10kTokens += 1;

    const rules = Object.keys(r.rules ?? {});
    if (rules.some(isSecurityRule)) withSecurity += 1;
    for (const rule of rules) {
      if (DERIVED_RULES.has(rule)) continue;
      ruleServers.set(rule, (ruleServers.get(rule) ?? 0) + 1);
    }
  }

  const ranked = [...ruleServers.entries()]
    .map(([rule, servers]) => ({ rule, servers }))
    .sort((a, b) => b.servers - a.servers || a.rule.localeCompare(b.rule));

  return {
    generatedAt: data.generatedAt,
    registry: data.registry,
    graded: ok.length,
    sites: siteSizes.size,
    onLargeSites: [...siteSizes.values()].filter((n) => n > 100).reduce((a, b) => a + b, 0),
    outcomes: CENSUS_STATUSES.map((status) => ({
      status,
      servers: statusCount.get(status) ?? 0,
    }))
      .filter((o) => o.servers > 0)
      .sort((a, b) => b.servers - a.servers),
    grades,
    tokens: quantiles(ok.map((r) => r.tokens ?? 0)),
    tools: quantiles(ok.map((r) => r.tools ?? 0)),
    over10kTokens,
    ...(directory.servers > 0 ? { directory } : {}),
    rules: ranked.filter((r) => !isSecurityRule(r.rule)),
    security: {
      servers: withSecurity,
      rules: ranked.filter((r) => isSecurityRule(r.rule)),
    },
  };
}

function sortValue(row: CensusRow, key: Exclude<CensusSortKey, "name">): number {
  switch (key) {
    case "score":
      return row.score ?? -1;
    case "tokens":
      return row.tokens ?? -1;
    case "tools":
      return row.tools ?? -1;
    case "connectMs":
      return row.connectMs ?? Number.MAX_SAFE_INTEGER;
  }
}

export function queryRows(rows: CensusRow[], query: CensusQuery = {}): CensusPage {
  const q = query.q?.trim().toLowerCase() ?? "";
  const status = query.status ?? "ok";
  const sort = query.sort ?? "score";
  const dir = query.dir ?? (sort === "name" || sort === "connectMs" ? "asc" : "desc");
  const limit = Math.min(Math.max(Math.trunc(query.limit ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const offset = Math.max(Math.trunc(query.offset ?? 0) || 0, 0);
  const sign = dir === "asc" ? 1 : -1;

  let matched = rows.filter((r) => {
    if (status !== "all" && r.status !== status) return false;
    if (query.grade && r.grade !== query.grade) return false;
    if (q && !r.name.toLowerCase().includes(q) && !r.host.toLowerCase().includes(q)) return false;
    return true;
  });

  matched.sort((a, b) => {
    if (sort === "name") return sign * a.name.localeCompare(b.name);
    const diff = sortValue(a, sort) - sortValue(b, sort);
    if (diff !== 0) return sign * diff;
    // Tie-break. By score, the server that holds it across more tools comes
    // first: a perfect score on thirty tools says more than one on a single
    // tool. Other orders fall back to the cheaper server to load.
    if (sort === "score") {
      const tools = (b.tools ?? 0) - (a.tools ?? 0);
      if (tools !== 0) return tools;
    }
    const empty = Number((a.tools ?? 0) === 0) - Number((b.tools ?? 0) === 0);
    return empty || (a.tokens ?? 0) - (b.tokens ?? 0) || a.name.localeCompare(b.name);
  });

  if (query.distinct) {
    // Already in rank order, so the first server seen from a site is its best
    const seen = new Set<string>();
    matched = matched.filter((r) => {
      const site = siteOf(r.host);
      if (seen.has(site)) return false;
      seen.add(site);
      return true;
    });
  }

  return {
    servers: matched.slice(offset, offset + limit).map(toEntry),
    total: matched.length,
    limit,
    offset,
    hasMore: offset + limit < matched.length,
  };
}

// ── Snapshot loading ───────────────────────────────────────────────────────

interface Loaded {
  data: CensusData;
  byName: Map<string, CensusRow>;
  summary: CensusSummary;
}

const SNAPSHOT_PATH = path.join(process.cwd(), "src", "data", "census.json.gz");

let loaded: Loaded | null = null;

function load(): Loaded {
  if (loaded) return loaded;
  const data = JSON.parse(gunzipSync(readFileSync(SNAPSHOT_PATH)).toString("utf8")) as CensusData;
  loaded = {
    data,
    byName: new Map(data.rows.map((r) => [r.name, r])),
    summary: buildSummary(data),
  };
  return loaded;
}

// ── Public API ─────────────────────────────────────────────────────────────

export function getCensusSummary(): CensusSummary {
  return load().summary;
}

/** Look up one server by its registry name, e.g. "io.github.user/repo". */
export function getCensusEntry(name: string): CensusEntry | null {
  const row = load().byName.get(name);
  return row ? toEntry(row) : null;
}

export function queryCensus(query: CensusQuery = {}): CensusPage {
  return queryRows(load().data.rows, query);
}

/** Registry names of every server that answered and was graded. */
export function gradedServerNames(): string[] {
  return load()
    .data.rows.filter((r) => r.status === "ok")
    .map((r) => r.name);
}
