import { z } from "zod";
import { apiResponse, apiError, corsOptions, CACHE_UNTIL_DEPLOY } from "@/lib/api-helpers";
import { checkRateLimit, getClientIp } from "@/lib/api-security";
import { getChangeSummary, getServerChanges } from "@/lib/census-changes";

const rateLimitMap = new Map<string, number[]>();

const querySchema = z.object({
  name: z.string().min(1).max(300).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

/**
 * GET /api/v1/census/changes
 * GET /api/v1/census/changes?name=<REGISTRY_NAME>
 *
 * What changed between census runs. Without a name: the latest comparison,
 * grouped by kind of change. With a name: that server's changes in every
 * kept run, newest first.
 */
export function GET(req: Request) {
  const ip = getClientIp(req);
  if (checkRateLimit(rateLimitMap, ip, 60, 60_000)) {
    return apiError("Rate limit exceeded. Max 60 requests per minute.", "RATE_LIMITED", 429);
  }

  const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) {
    return apiError(`Invalid "${String(parsed.error.issues[0]?.path[0] ?? "query")}" parameter.`, "INVALID_PARAMS", 400);
  }

  try {
    const { name, limit } = parsed.data;
    if (name) return apiResponse({ name, changes: getServerChanges(name) }, 200, CACHE_UNTIL_DEPLOY);

    const summary = getChangeSummary(limit ?? 25);
    // Before there are two runs to compare, the answer is an empty comparison, not an error
    return apiResponse(summary ? { ...summary } : { run: null }, 200, CACHE_UNTIL_DEPLOY);
  } catch (err) {
    console.error("[api/v1/census/changes]", err);
    return apiError("Change log is unavailable.", "CENSUS_ERROR", 500);
  }
}

export function OPTIONS() {
  return corsOptions();
}
