import { searchTickers } from "../../lib/ticker-search";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q") || "";
  if (!query.trim()) return Response.json({ suggestions: [] });
  if (query.length > 40 || !/^[a-zA-Z0-9 .&-]+$/.test(query)) {
    return Response.json({ error: "Enter a company name or US ticker." }, { status: 400 });
  }
  const suggestions = await searchTickers(query);
  return Response.json(
    { suggestions },
    { headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } },
  );
}
