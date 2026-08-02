import { analyzeTicker } from "../../lib/analysis";
import { normalizeNewsWindowCount } from "../../lib/news-window-options";

const FRESH_RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, max-age=0, must-revalidate",
  "CDN-Cache-Control": "no-store",
  "Cloudflare-CDN-Cache-Control": "no-store",
  Expires: "0",
  Pragma: "no-cache",
};

export async function GET(request: Request) {
  const url = new URL(request.url);
  const ticker = url.searchParams.get("ticker") || "AAPL";
  const newsWindowCount = normalizeNewsWindowCount(url.searchParams.get("newsWindows"));
  try {
    const payload = await analyzeTicker(ticker, newsWindowCount);
    return Response.json(payload, { headers: FRESH_RESPONSE_HEADERS });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to analyze this ticker.";
    const status = /valid US ticker/i.test(message) ? 400 : /No daily price|Insufficient/i.test(message) ? 404 : 502;
    return Response.json({ error: message }, { status, headers: FRESH_RESPONSE_HEADERS });
  }
}
