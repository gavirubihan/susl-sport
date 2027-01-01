import type { MetadataRoute } from "next";
import { listPublicSports } from "@/lib/server/sports";

const baseUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://susl-sports.vercel.app");

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${baseUrl}/sports`,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  try {
    const sports = await listPublicSports({ sort: "name" });
    const sportRoutes: MetadataRoute.Sitemap = sports.map((sport) => ({
      url: `${baseUrl}/sports/${sport.slug}`,
      changeFrequency: "weekly",
      priority: 0.8,
    }));
    return [...staticRoutes, ...sportRoutes];
  } catch {
    return staticRoutes;
  }
}
