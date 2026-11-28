import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/meta";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "",
    "/chat",
    "/exit",
    "/calendar",
    "/seats",
    "/lost",
    "/local",
    "/more",
    "/developers",
  ].map((p) => ({
    url: `${SITE_URL}${p}`,
    changeFrequency: p === "" ? "hourly" : "daily",
    priority: p === "" ? 1 : 0.7,
  }));
}
