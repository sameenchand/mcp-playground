import { getCensusEntry } from "@/lib/census";
import { buildGradeBadge } from "@/lib/grade-badge";

/**
 * GET /api/v1/badge?server=<REGISTRY_NAME>
 *
 * SVG badge with a server's census grade, for READMEs and docs sites.
 * Always answers with an image so an embedded badge never renders broken.
 */
export function GET(req: Request) {
  const name = new URL(req.url).searchParams.get("server")?.slice(0, 300) ?? "";

  let svg = buildGradeBadge(null);
  try {
    const entry = name ? getCensusEntry(name) : null;
    if (entry?.status === "ok" && entry.grade) {
      svg = buildGradeBadge({ grade: entry.grade, score: entry.score ?? 0 });
    }
  } catch (err) {
    console.error("[api/v1/badge]", err);
  }

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
      "Access-Control-Allow-Origin": "*",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
