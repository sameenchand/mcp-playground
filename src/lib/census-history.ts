/**
 * Each server's score from every census run, so pages can show a trend and
 * the biggest changes since the previous run.
 *
 * The file is produced by `pnpm census:history` in the mcpx repository and
 * copied here with `pnpm sync-census`. Server-side only. A missing or broken
 * file means no history, never an error.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import type { Grade } from "@/lib/census";
import { scoreToGrade } from "@/lib/schema-linter";

export interface CensusHistory {
  /** Date of each run, oldest first (YYYY-MM-DD). */
  runs: string[];
  /** Each server's score in each run, aligned with `runs`. Null when it was not graded. */
  scores: Record<string, Array<number | null>>;
}

export interface HistoryPoint {
  date: string;
  score: number | null;
  grade: Grade | null;
}

export interface Mover {
  name: string;
  from: number;
  to: number;
  fromGrade: Grade;
  toGrade: Grade;
}

export interface Movers {
  /** Dates of the two runs compared. */
  from: string;
  to: string;
  improved: Mover[];
  declined: Mover[];
  /** Servers whose grade letter went up or down. */
  gradeUp: number;
  gradeDown: number;
}

/** A server's score in every run, oldest first. */
export function seriesFor(history: CensusHistory, name: string): HistoryPoint[] {
  const scores = history.scores[name];
  if (!scores) return [];
  return history.runs.map((date, i) => {
    const score = scores[i] ?? null;
    return { date, score, grade: score === null ? null : scoreToGrade(score) };
  });
}

/**
 * Compares the last two runs. Only servers graded in both count, and only a
 * change of at least `minChange` points is listed.
 */
export function buildMovers(history: CensusHistory, limit = 10, minChange = 5): Movers | null {
  const n = history.runs.length;
  if (n < 2) return null;

  const changed: Mover[] = [];
  for (const [name, scores] of Object.entries(history.scores)) {
    const from = scores[n - 2];
    const to = scores[n - 1];
    if (typeof from !== "number" || typeof to !== "number" || from === to) continue;
    changed.push({ name, from, to, fromGrade: scoreToGrade(from), toGrade: scoreToGrade(to) });
  }

  const byGain = (a: Mover, b: Mover) => b.to - b.from - (a.to - a.from) || a.name.localeCompare(b.name);
  const notable = changed.filter((m) => Math.abs(m.to - m.from) >= minChange);
  return {
    from: history.runs[n - 2]!,
    to: history.runs[n - 1]!,
    improved: notable.filter((m) => m.to > m.from).sort(byGain).slice(0, limit),
    declined: notable.filter((m) => m.to < m.from).sort((a, b) => byGain(b, a)).slice(0, limit),
    gradeUp: changed.filter((m) => m.toGrade < m.fromGrade).length,
    gradeDown: changed.filter((m) => m.toGrade > m.fromGrade).length,
  };
}

// ── Loading ────────────────────────────────────────────────────────────────

const HISTORY_PATH = path.join(process.cwd(), "src", "data", "census-history.json.gz");
const EMPTY: CensusHistory = { runs: [], scores: {} };

let loaded: { history: CensusHistory; movers: Movers | null } | null = null;

function load() {
  if (loaded) return loaded;
  let history = EMPTY;
  try {
    history = JSON.parse(gunzipSync(readFileSync(HISTORY_PATH)).toString("utf8")) as CensusHistory;
    if (!Array.isArray(history.runs) || typeof history.scores !== "object") history = EMPTY;
  } catch (error) {
    console.error("Census history unavailable:", error);
  }
  loaded = { history, movers: buildMovers(history) };
  return loaded;
}

export function getServerHistory(name: string): HistoryPoint[] {
  return seriesFor(load().history, name);
}

/** The biggest changes since the previous run, or null before there are two runs. */
export function getCensusMovers(): Movers | null {
  return load().movers;
}
