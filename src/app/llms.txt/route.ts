import { getCensusSummary } from "@/lib/census";
import { buildLlmsTxt } from "@/lib/llms-txt";
import { SITE_URL } from "@/lib/site";

// Rebuilt with each deploy, which is when the bundled census changes.
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(buildLlmsTxt(SITE_URL, getCensusSummary()), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
