/**
 * What each server changed between census runs: tools added, removed or
 * rewritten, and servers that started or stopped asking for credentials.
 *
 * The file is produced by `pnpm census:changes` in the mcpx repository and
 * copied here with `pnpm sync-census`. Server-side only. A missing or broken
 * file means no change log, never an error.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

export interface ServerChange {
  name: string;
  /** Tool names, at most twelve of each. The counts are complete. */
  added?: string[];
  removed?: string[];
  /** Tools whose description changed. */
  reworded?: string[];
  /** Tools whose input schema changed. */
  reshaped?: string[];
  /** Full counts, in the order added, removed, reworded, reshaped. */
  counts: [number, number, number, number];
  /** Added tools whose name suggests they act on something: run, delete, send, pay. */
  acts?: string[];
  /** Version the server reported before and after. */
  version?: [string | null, string | null];
  /** "opened": answers without credentials now. "closed": asks for credentials now. */
  access?: "opened" | "closed";
}

export interface ChangeRun {
  date: string;
  /** Date of the run it was compared with. */
  from: string;
  /** Servers graded in both runs. */
  compared: number;
  /** Servers with at least one tool change. */
  changed: number;
  /** Of those, servers that reported the same version before and after. */
  sameVersion: number;
  opened: number;
  closed: number;
}

export interface ChangeLog {
  /** Oldest first. */
  runs: ChangeRun[];
  changes: Record<string, ServerChange[]>;
}

export interface ChangeSummary {
  run: ChangeRun;
  /** Servers that added tools whose names suggest an action, most such tools first. */
  acting: ServerChange[];
  /** Servers whose tools changed while the reported version stayed the same, biggest first. */
  sameVersion: ServerChange[];
  opened: ServerChange[];
  closed: ServerChange[];
}

export interface DatedChange {
  date: string;
  from: string;
  change: ServerChange;
}

// ── Pure helpers (exported for tests) ──────────────────────────────────────

export const totalOf = (change: ServerChange): number => change.counts.reduce((a, b) => a + b, 0);

/** True when tools changed and the server reported the same version before and after. */
export function keptVersion(change: ServerChange): boolean {
  return totalOf(change) > 0 && !!change.version && change.version[0] !== null && change.version[0] === change.version[1];
}

/** The most recent comparison, or null before there are two runs to compare. */
export function summarize(log: ChangeLog, limit = 15): ChangeSummary | null {
  const run = log.runs.at(-1);
  if (!run) return null;
  const changes = log.changes[run.date] ?? [];
  const byName = (a: ServerChange, b: ServerChange) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

  return {
    run,
    acting: changes
      .filter((c) => (c.acts?.length ?? 0) > 0)
      .sort((a, b) => b.acts!.length - a.acts!.length || byName(a, b))
      .slice(0, limit),
    sameVersion: changes
      .filter(keptVersion)
      .sort((a, b) => totalOf(b) - totalOf(a) || byName(a, b))
      .slice(0, limit),
    opened: changes.filter((c) => c.access === "opened").slice(0, limit),
    closed: changes.filter((c) => c.access === "closed").slice(0, limit),
  };
}

/** One server's changes in every kept run, newest first. */
export function changesFor(log: ChangeLog, name: string): DatedChange[] {
  const out: DatedChange[] = [];
  for (const run of [...log.runs].reverse()) {
    const change = (log.changes[run.date] ?? []).find((c) => c.name === name);
    if (change) out.push({ date: run.date, from: run.from, change });
  }
  return out;
}

/** A short sentence such as "added 2 tools, removed 1, changed 3 descriptions". */
export function describeChange(change: ServerChange): string {
  if (change.access === "opened") return "stopped asking for credentials";
  if (change.access === "closed") return "started asking for credentials";
  const [added, removed, reworded, reshaped] = change.counts;
  const parts: string[] = [];
  if (added) parts.push(`added ${added} ${added === 1 ? "tool" : "tools"}`);
  if (removed) parts.push(`removed ${removed}`);
  if (reworded) parts.push(`changed ${reworded} ${reworded === 1 ? "description" : "descriptions"}`);
  if (reshaped) parts.push(`changed ${reshaped} input ${reshaped === 1 ? "schema" : "schemas"}`);
  return parts.join(", ");
}

// ── Bundled change log ─────────────────────────────────────────────────────

const CHANGES_PATH = path.join(process.cwd(), "src", "data", "census-changes.json.gz");
const EMPTY: ChangeLog = { runs: [], changes: {} };

let loaded: ChangeLog | null = null;

function load(): ChangeLog {
  if (loaded) return loaded;
  try {
    const parsed = JSON.parse(gunzipSync(readFileSync(CHANGES_PATH)).toString("utf8")) as Partial<ChangeLog>;
    loaded = Array.isArray(parsed.runs) && parsed.changes && typeof parsed.changes === "object"
      ? { runs: parsed.runs, changes: parsed.changes }
      : EMPTY;
  } catch {
    // Not there until the census has two runs to compare
    loaded = EMPTY;
  }
  return loaded;
}

export function getChangeSummary(limit?: number): ChangeSummary | null {
  return summarize(load(), limit);
}

export function getServerChanges(name: string): DatedChange[] {
  return changesFor(load(), name);
}
