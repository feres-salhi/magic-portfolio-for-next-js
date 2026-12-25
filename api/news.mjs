import { FEEDS, readNews } from "../lib/feeds.mjs";

/** GET /api/news. Takes no input at all: the query string is ignored. */
export async function GET() {
  const news = await readNews();
  const down = news.failed.length === FEEDS.length;
  const cdn = down ? "max-age=60" : "max-age=600, stale-while-revalidate=86400, stale-if-error=86400";
  return Response.json(news, {
    status: news.items.length ? 200 : 503,
    headers: {
      "cache-control": "public, max-age=0, must-revalidate",
      // an empty answer is never stored, so it cannot replace a good one
      "vercel-cdn-cache-control": news.items.length ? cdn : "no-store",
    },
  });
}
