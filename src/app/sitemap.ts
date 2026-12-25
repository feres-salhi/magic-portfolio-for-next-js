import type { MetadataRoute } from "next";
import { SITE } from "@/content/profile";
import { projects, workHref } from "@/content/projects";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/` },
    { url: `${SITE}/about` },
    { url: `${SITE}/work` },
    ...projects.map((p) => ({ url: `${SITE}${workHref(p.slug)}`, lastModified: p.published })),
  ];
}
