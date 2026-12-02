/**
 * The address the site is served from. The bare domain redirects here, so
 * canonical links, the sitemap and API examples must use this host: a
 * request to the bare domain gets a redirect with an empty body.
 */
export const SITE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "https://www.mcpplayground.tech";
