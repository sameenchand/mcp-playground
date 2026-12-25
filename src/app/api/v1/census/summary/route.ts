import { apiResponse, apiError, corsOptions, CACHE_UNTIL_DEPLOY } from "@/lib/api-helpers";
import { checkRateLimit, getClientIp } from "@/lib/api-security";
import { getCensusSummary } from "@/lib/census";

const rateLimitMap = new Map<string, number[]>();

/**
 * GET /api/v1/census/summary
 *
 * Registry-wide totals from the latest census: coverage, connection
 * outcomes, grade distribution, context cost and the most common problems.
 */
export function GET(req: Request) {
  const ip = getClientIp(req);
  if (checkRateLimit(rateLimitMap, ip, 60, 60_000)) {
    return apiError("Rate limit exceeded. Max 60 requests per minute.", "RATE_LIMITED", 429);
  }

  try {
    return apiResponse({ summary: getCensusSummary() }, 200, CACHE_UNTIL_DEPLOY);
  } catch (err) {
    console.error("[api/v1/census/summary]", err);
    return apiError("Census data is unavailable.", "CENSUS_ERROR", 500);
  }
}

export function OPTIONS() {
  return corsOptions();
}
