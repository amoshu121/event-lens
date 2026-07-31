import { analyzeTicker } from "../../lib/analysis";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const ticker = url.searchParams.get("ticker") || "AAPL";
  try {
    const payload = await analyzeTicker(ticker);
    return Response.json(payload, {
      headers: {
        "Cache-Control": "public, max-age=900, stale-while-revalidate=21600",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to analyze this ticker.";
    const status = /valid US ticker/i.test(message) ? 400 : /No daily price|Insufficient/i.test(message) ? 404 : 502;
    return Response.json({ error: message }, { status });
  }
}
