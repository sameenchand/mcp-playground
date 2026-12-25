import { SITE_URL } from "@/lib/site";

/**
 * Shared helpers for Public API v1 routes.
 * Handles CORS, consistent response format, and versioning metadata.
 */

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400",
};

/** Standard JSON response with CORS headers and API version metadata. */
export function apiResponse<T>(
  data: T,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return Response.json(
    {
      ok: status >= 200 && status < 300,
      ...data,
      _meta: {
        api: "v1",
        docs: `${SITE_URL}/docs/api`,
      },
    },
    { status, headers: { ...CORS_HEADERS, ...extraHeaders } },
  );
}

/**
 * For answers that only change when the site is redeployed, such as census
 * data. The CDN keeps them for an hour, so repeat requests run no function.
 */
export const CACHE_UNTIL_DEPLOY = {
  "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
};

/** Error response with consistent shape. */
export function apiError(
  error: string,
  code: string,
  status: number,
): Response {
  return apiResponse({ error, code }, status);
}

/** Handle CORS preflight OPTIONS requests. */
export function corsOptions(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}
