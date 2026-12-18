import type { MetadataRoute } from "next";
import { profile } from "@/content/profile";
import { projectGroups } from "@/content/project-groups";
import { projects } from "@/content/projects";
import { posts } from "@/content/blog";
import { demoSlugs } from "@/lib/demos";

export default function sitemap(): MetadataRoute.Sitemap {
  // Draft blog articles are intentionally omitted until reviewed and published.
  return [
    "/",
    "/work-with-me",
    "/blog",
    "/projects",
    ...projectGroups.map(({ href }) => href),
    "/projects/bond-to-bondi",
    "/resume",
    "/privacy",
    ...projects.map(({ slug }) => `/projects/${slug}`),
    ...demoSlugs.map((slug) => `/projects/${slug}/demo`),
    ...posts
      .filter(({ published }) => published)
      .map(({ slug }) => `/blog/${slug}`),
  ].map((path) => ({
    url: `${profile.url}${path === "/" ? "" : path}`,
    changeFrequency: path === "/blog" ? "daily" : path === "/" ? "monthly" : "yearly",
    lastModified: posts.find((post) => path === `/blog/${post.slug}`)?.publishedAt || undefined,
    priority: path === "/" ? 1 : path === "/work-with-me" ? 0.9 : 0.7,
  }));
}
