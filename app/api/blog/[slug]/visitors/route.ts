import { getPost } from "@/content/blog";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const post = getPost((await params).slug);
  if (!post?.published) return new Response(null, { status: 404 });

  const token = process.env.VERCEL_ANALYTICS_TOKEN;
  const projectId = process.env.VERCEL_ANALYTICS_PROJECT_ID;
  const teamId = process.env.VERCEL_ANALYTICS_TEAM_ID;
  if (!token || !projectId) return new Response(null, { status: 204 });

  const url = new URL("https://api.vercel.com/v1/query/web-analytics/visits/count");
  url.searchParams.set("projectId", projectId);
  url.searchParams.set("filter", `requestPath eq '/blog/${post.slug}'`);
  if (teamId) url.searchParams.set("teamId", teamId);

  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      next: { revalidate: 900 },
      redirect: "error",
      signal: AbortSignal.timeout(3500),
    });
    if (response.ok) {
      const report: { data?: { visitors?: unknown } } = await response.json();
      const count = report.data?.visitors;
      if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0) {
        return Response.json({ count }, {
          headers: { "Cache-Control": "public, max-age=60, s-maxage=900" },
        });
      }
    }
  } catch {
    // The article is still available when analytics is offline.
  }

  return new Response(null, { status: 503 });
}
