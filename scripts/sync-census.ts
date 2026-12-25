/**
 * Refreshes src/data/census.json.gz, src/data/census-history.json.gz and,
 * when one has been published, src/data/census-changes.json.gz from the
 * mcpx repository.
 *
 * Run: pnpm sync-census
 *
 * By default the latest published snapshot is downloaded. Pass a path to
 * copy a local file instead. The history is read from history.json.gz in
 * the same folder:
 *   pnpm sync-census ../mcpx/census/data/latest.json.gz
 */

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

const SOURCE_BASE = "https://raw.githubusercontent.com/sameenchand/mcpx/main/census/data";
const TARGET = path.join(process.cwd(), "src", "data", "census.json.gz");
const HISTORY_TARGET = path.join(process.cwd(), "src", "data", "census-history.json.gz");
const CHANGES_TARGET = path.join(process.cwd(), "src", "data", "census-changes.json.gz");

interface History {
  runs?: unknown;
  scores?: unknown;
}

interface Snapshot {
  generatedAt?: unknown;
  registry?: { scanned?: unknown };
  rows?: unknown;
}

async function readSource(localPath: string | undefined, file: string): Promise<Buffer> {
  if (localPath) return readFileSync(path.join(path.dirname(path.resolve(localPath)), file));

  const res = await fetch(`${SOURCE_BASE}/${file}`, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`Download failed with status ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main(): Promise<void> {
  const raw = await readSource(process.argv[2], path.basename(process.argv[2] ?? "latest.json.gz"));

  // Refuse to overwrite the bundled snapshot with something that is not one
  const snapshot = JSON.parse(gunzipSync(raw).toString("utf8")) as Snapshot;
  if (
    typeof snapshot.generatedAt !== "string" ||
    !Array.isArray(snapshot.rows) ||
    snapshot.rows.length === 0 ||
    typeof snapshot.registry?.scanned !== "number"
  ) {
    throw new Error("The file is not a census snapshot");
  }

  const rawHistory = await readSource(process.argv[2], "history.json.gz");
  const history = JSON.parse(gunzipSync(rawHistory).toString("utf8")) as History;
  if (!Array.isArray(history.runs) || typeof history.scores !== "object" || history.scores === null) {
    throw new Error("The history file is not a census history");
  }
  // The history must already include this snapshot, or pages would disagree
  if (history.runs.at(-1) !== snapshot.generatedAt.slice(0, 10)) {
    throw new Error(`The history ends on ${String(history.runs.at(-1))}, not on the snapshot's date`);
  }

  writeFileSync(TARGET, raw);
  writeFileSync(HISTORY_TARGET, rawHistory);
  console.log(
    `Census from ${snapshot.generatedAt.slice(0, 10)} with ${snapshot.rows.length.toLocaleString("en-US")} servers written to src/data/census.json.gz`,
  );
  console.log(`History with ${history.runs.length} runs written to src/data/census-history.json.gz`);

  // The change log only exists once the census has compared two runs
  let rawChanges: Buffer | null = null;
  try {
    rawChanges = await readSource(process.argv[2], "changes.json.gz");
  } catch {
    console.log("No change log published yet. Skipped.");
  }
  if (rawChanges) {
    const changes = JSON.parse(gunzipSync(rawChanges).toString("utf8")) as { runs?: unknown; changes?: unknown };
    if (!Array.isArray(changes.runs) || typeof changes.changes !== "object" || changes.changes === null) {
      throw new Error("The change log file is not a census change log");
    }
    writeFileSync(CHANGES_TARGET, rawChanges);
    console.log(`Change log with ${changes.runs.length} runs written to src/data/census-changes.json.gz`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
