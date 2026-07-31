import type { AnalysisPayload, EventImpact, EventItem, PricePoint } from "../types";

function round(value: number, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function decodeXml(value: string) {
  return value
    .replace(/^<!\[CDATA\[|\]\]>$/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
}

function xmlTag(block: string, tag: string) {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeXml(match[1]) : "";
}

function normalizeTitle(title: string) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function categoryFor(title: string) {
  const text = title.toLowerCase();
  if (/earnings|revenue|profit|quarter|results|eps|forecast|guidance/.test(text)) return "Financial results";
  if (/acqui|merger|takeover|buyout/.test(text)) return "M&A";
  if (/launch|unveil|product|chip|model|platform|service/.test(text)) return "Product";
  if (/partner|alliance|agreement|contract/.test(text)) return "Partnership";
  if (/ceo|cfo|executive|appoint|resign|leadership/.test(text)) return "Leadership change";
  if (/lawsuit|court|probe|investigat|regulat|antitrust|fine|ban/.test(text)) return "Legal & regulatory";
  if (/dividend|buyback|repurchase|offering|debt|capital/.test(text)) return "Capital allocation";
  return "Company news";
}

function priceImpact(prices: PricePoint[], date: string): EventImpact {
  const index = prices.findIndex((point) => point.date >= date);
  if (index < 1) return { marketDate: null, priceOnEvent: null, stockDay1Pct: null, abnormalDay1Pct: null, abnormalDay3Pct: null, sectorAbnormalDay1Pct: null, volumeMultiple: null };
  const gap = Math.abs(new Date(prices[index].date).getTime() - new Date(date).getTime()) / 86_400_000;
  if (gap > 4) return { marketDate: null, priceOnEvent: null, stockDay1Pct: null, abnormalDay1Pct: null, abnormalDay3Pct: null, sectorAbnormalDay1Pct: null, volumeMultiple: null };
  const priorVolumes = prices.slice(Math.max(0, index - 20), index).map((point) => point.volume).filter(Boolean);
  const averageVolume = priorVolumes.reduce((sum, value) => sum + value, 0) / Math.max(1, priorVolumes.length);
  return {
    marketDate: prices[index].date,
    priceOnEvent: round(prices[index].close),
    stockDay1Pct: round((prices[index].close / prices[index - 1].close - 1) * 100),
    abnormalDay1Pct: null,
    abnormalDay3Pct: null,
    sectorAbnormalDay1Pct: null,
    volumeMultiple: averageVolume ? round(prices[index].volume / averageVolume) : null,
  };
}

export async function addSupplementalNews(payload: AnalysisPayload) {
  const currentNews = payload.events.filter((event) => event.sourceKind === "NEWS");
  const needed = Math.max(0, 8 - currentNews.length);
  if (!needed) return payload;
  try {
    const query = encodeURIComponent(`${payload.ticker} ${payload.companyName} stock when:1y`);
    const response = await fetch(`https://news.google.com/rss/search?q=${query}&hl=en-US&gl=US&ceid=US%3Aen`, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return payload;
    const xml = await response.text();
    const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
    const existing = new Set(payload.events.map((event) => normalizeTitle(event.title)));
    const candidates: EventItem[] = [];
    for (const block of blocks) {
      const source = xmlTag(block, "source") || "Google News";
      const rawTitle = xmlTag(block, "title");
      const title = rawTitle.endsWith(` - ${source}`) ? rawTitle.slice(0, -(source.length + 3)) : rawTitle;
      const published = new Date(xmlTag(block, "pubDate"));
      const date = Number.isNaN(published.getTime()) ? "" : published.toISOString().slice(0, 10);
      const url = xmlTag(block, "link");
      const normalized = normalizeTitle(title);
      if (!date || !url || !title || existing.has(normalized)) continue;
      existing.add(normalized);
      const impact = priceImpact(payload.prices, date);
      if (!impact.marketDate) continue;
      const category = categoryFor(title);
      const relevance = category === "Company news" ? 24 : 33;
      const score = round(relevance + Math.min(25, Math.abs(impact.stockDay1Pct || 0) * 3) + Math.min(10, Math.max(0, (impact.volumeMultiple || 1) - 1) * 6), 1);
      candidates.push({
        id: `supplemental-news-${published.getTime()}-${candidates.length}`,
        rank: 0,
        date,
        title,
        summary: `Reported by ${source}; discovered through Google News RSS. Market-relative metrics are unavailable for this supplemental headline.`,
        category,
        sourceKind: "NEWS",
        source,
        url,
        score,
        impact,
      });
    }
    const additions = candidates.sort((left, right) => right.score - left.score).slice(0, needed);
    const events = [...payload.events, ...additions]
      .sort((left, right) => right.score - left.score || right.date.localeCompare(left.date))
      .map((event, index) => ({ ...event, rank: index + 1 }));
    return { ...payload, events, summary: { ...payload.summary, keyEventCount: events.length } };
  } catch {
    return payload;
  }
}
