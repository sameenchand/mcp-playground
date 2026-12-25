import type { MetadataRoute } from "next";
import { fetchServers } from "@/lib/registry-api";
import { gradedServerNames } from "@/lib/census";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600; // regenerate every hour

const BASE = SITE_URL;

const STATIC_ROUTES: MetadataRoute.Sitemap = [
  { url: BASE,                               priority: 1.0, changeFrequency: "daily"   },
  { url: `${BASE}/explore`,                  priority: 0.9, changeFrequency: "hourly"  },
  { url: `${BASE}/connect`,                  priority: 0.8, changeFrequency: "monthly" },
  { url: `${BASE}/playground`,               priority: 0.8, changeFrequency: "monthly" },
  { url: `${BASE}/lint`,                     priority: 0.7, changeFrequency: "monthly" },
  { url: `${BASE}/quality`,                  priority: 0.7, changeFrequency: "daily"   },
  { url: `${BASE}/changes`,                  priority: 0.7, changeFrequency: "weekly"  },
  { url: `${BASE}/reports/state-of-mcp-december-2026`, priority: 0.7, changeFrequency: "monthly" },
  { url: `${BASE}/about`,                    priority: 0.5, changeFrequency: "monthly" },
  { url: `${BASE}/docs`,                     priority: 0.6, changeFrequency: "weekly"  },
  { url: `${BASE}/docs/getting-started`,     priority: 0.6, changeFrequency: "weekly"  },
  { url: `${BASE}/docs/grading`,             priority: 0.6, changeFrequency: "weekly"  },
  { url: `${BASE}/docs/api`,                 priority: 0.6, changeFrequency: "weekly"  },
  { url: `${BASE}/docs/ci`,                  priority: 0.7, changeFrequency: "weekly"  },
  { url: `${BASE}/docs/connecting-servers`,  priority: 0.5, changeFrequency: "monthly" },
  { url: `${BASE}/docs/local-servers`,       priority: 0.5, changeFrequency: "monthly" },
  { url: `${BASE}/docs/faq`,                 priority: 0.5, changeFrequency: "monthly" },
  { url: `${BASE}/docs/sandbox`,             priority: 0.5, changeFrequency: "monthly" },
  { url: `${BASE}/docs/embedding`,           priority: 0.4, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const servers = await fetchServers();

  const serverRoutes: MetadataRoute.Sitemap = servers.map((server) => ({
    url: `${BASE}/server/${encodeURIComponent(server.id)}`,
    priority: 0.6,
    changeFrequency: "weekly" as const,
    lastModified: server.updated_at ? new Date(server.updated_at) : undefined,
  }));

  // Servers graded in the census reach far beyond the pages fetched above
  const listed = new Set(servers.map((server) => server.id));
  let censusRoutes: MetadataRoute.Sitemap = [];
  try {
    censusRoutes = gradedServerNames()
      .filter((name) => !listed.has(name))
      .map((name) => ({
        url: `${BASE}/server/${encodeURIComponent(name)}`,
        priority: 0.5,
        changeFrequency: "weekly" as const,
      }));
  } catch (error) {
    console.error("Failed to add census servers to the sitemap:", error);
  }

  return [...STATIC_ROUTES, ...serverRoutes, ...censusRoutes];
}
