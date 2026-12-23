import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/studio"].map((path) => ({
    url: `https://afterframe.live${path}`,
  }));
}
