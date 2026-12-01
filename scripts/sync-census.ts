/**
 * Refreshes src/data/census.json.gz from the mcpx repository.
 *
 * Run: pnpm sync-census
 *
 * By default the latest published snapshot is downloaded. Pass a path to
 * copy a local file instead:
 *   pnpm sync-census ../mcpx/census/data/latest.json.gz
 */

import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";

const SOURCE_URL =
  "https://raw.githubusercontent.com/sameenchand/mcpx/main/census/data/latest.json.gz";
const TARGET = path.join(process.cwd(), "src", "data", "census.json.gz");

interface Snapshot {
  generatedAt?: unknown;
  registry?: { scanned?: unknown };
  rows?: unknown;
}

async function readSource(localPath: string | undefined): Promise<Buffer> {
  if (localPath) return readFileSync(path.resolve(localPath));

  const res = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`Download failed with status ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

async function main(): Promise<void> {
  const raw = await readSource(process.argv[2]);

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

  writeFileSync(TARGET, raw);
  console.log(
    `Census from ${snapshot.generatedAt.slice(0, 10)} with ${snapshot.rows.length.toLocaleString("en-US")} servers written to src/data/census.json.gz`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
