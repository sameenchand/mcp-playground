import { z } from "zod";
import { apiResponse, apiError, corsOptions, CACHE_UNTIL_DEPLOY } from "@/lib/api-helpers";
import { checkRateLimit, getClientIp } from "@/lib/api-security";
import { CENSUS_STATUSES, GRADES, getCensusEntry, getCensusSummary, queryCensus } from "@/lib/census";
import { getServerHistory } from "@/lib/census-history";

const rateLimitMap = new Map<string, number[]>();

const querySchema = z.object({
  name: z.string().min(1).max(300).optional(),
  q: z.string().max(200).optional(),
  grade: z.enum(GRADES).optional(),
  status: z.enum([...CENSUS_STATUSES, "all"]).optional(),
  sort: z.enum(["score", "tokens", "tools", "name", "connectMs"]).optional(),
  dir: z.enum(["asc", "desc"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
  distinct: z.enum(["site"]).optional(),
});

/**
 * GET /api/v1/census
 * GET /api/v1/census?name=<REGISTRY_NAME>
 * GET /api/v1/census?q=<SEARCH>&grade=<A-F>&sort=<KEY>&limit=<N>&offset=<N>&distinct=site
 *
 * Quality grades from the registry census: every remote server in the
 * official MCP registry, contacted once and graded with the schema linter.
 */
export function GET(req: Request) {
  const ip = getClientIp(req);
  if (checkRateLimit(rateLimitMap, ip, 60, 60_000)) {
    return apiError("Rate limit exceeded. Max 60 requests per minute.", "RATE_LIMITED", 429);
  }

  const { searchParams } = new URL(req.url);
  const parsed = querySchema.safeParse(Object.fromEntries(searchParams));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return apiError(
      `Invalid "${String(issue?.path[0] ?? "query")}" parameter.`,
      "INVALID_PARAMS",
      400,
    );
  }

  try {
    const { name, distinct, ...query } = parsed.data;
    const { generatedAt } = getCensusSummary();

    if (name) {
      const server = getCensusEntry(name);
      if (!server) {
        return apiError(`Server "${name}" is not in the census.`, "NOT_FOUND", 404);
      }
      return apiResponse({ server, history: getServerHistory(name), generatedAt }, 200, CACHE_UNTIL_DEPLOY);
    }

    const page = queryCensus({ ...query, distinct: distinct === "site" });
    return apiResponse({
      servers: page.servers,
      pagination: {
        total: page.total,
        limit: page.limit,
        offset: page.offset,
        hasMore: page.hasMore,
      },
      generatedAt,
    }, 200, CACHE_UNTIL_DEPLOY);
  } catch (err) {
    console.error("[api/v1/census]", err);
    return apiError("Census data is unavailable.", "CENSUS_ERROR", 500);
  }
}

export function OPTIONS() {
  return corsOptions();
}
