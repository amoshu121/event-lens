import type { AnalysisPayload, EventImpact, EventItem, PricePoint } from "../types";

type FeedItem = {
  date: string;
  title: string;
  source: string;
  url: string;
};

type FeedResult = {
  items: FeedItem[];
  label: string;
  isFallback: boolean;
};

function round(value: number, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function decodeXml(value: string) {
  return value
    .replace(/^<!\[CDATA\[|\]\]>$/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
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
  if (/analyst|rating|upgrade|downgrade|price target/.test(text)) return "Analyst action";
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

async function fetchXml(url: string) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/rss+xml, application/xml, text/xml",
      "User-Agent": "Mozilla/5.0 (compatible; EventLens/1.0; research prototype)",
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`${response.status} from ${new URL(url).hostname}`);
  return response.text();
}

function parseRss(xml: string, defaultSource: string): FeedItem[] {
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  return blocks.flatMap((block) => {
    const rawTitle = xmlTag(block, "title");
    const source = xmlTag(block, "source") || xmlTag(block, "News:Source") || defaultSource;
    const title = rawTitle.endsWith(` - ${source}`) ? rawTitle.slice(0, -(source.length + 3)) : rawTitle;
    const published = new Date(xmlTag(block, "pubDate"));
    const date = Number.isNaN(published.getTime()) ? "" : published.toISOString().slice(0, 10);
    const url = xmlTag(block, "link");
    return date && title && url ? [{ date, title, source, url }] : [];
  });
}

async function googleNews(ticker: string, companyName: string): Promise<FeedResult> {
  const query = encodeURIComponent(`${ticker} ${companyName} stock when:1y`);
  const xml = await fetchXml(`https://news.google.com/rss/search?q=${query}&hl=en-US&gl=US&ceid=US%3Aen`);
  const items = parseRss(xml, "Google News");
  if (!items.length) throw new Error("Google News returned no usable items");
  return { items, label: "Google News RSS", isFallback: false };
}

async function yahooFinanceRss(ticker: string): Promise<FeedResult> {
  const symbol = encodeURIComponent(ticker);
  const xml = await fetchXml(`https://feeds.finance.yahoo.com/rss/2.0/headline?s=${symbol}&region=US&lang=en-US`);
  const items = parseRss(xml, "Yahoo Finance");
  if (!items.length) throw new Error("Yahoo Finance RSS returned no usable items");
  return { items, label: "Yahoo Finance RSS (Google fallback)", isFallback: true };
}

async function yahooFinanceSearch(ticker: string): Promise<FeedResult> {
  const response = await fetch(`https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(ticker)}&quotesCount=0&newsCount=40`, {
    headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; EventLens/1.0; research prototype)" },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`${response.status} from Yahoo Finance search`);
  const body = await response.json() as { news?: Array<{ title?: string; publisher?: string; link?: string; providerPublishTime?: number }> };
  const items = (body.news || []).flatMap((item): FeedItem[] => {
    const date = item.providerPublishTime ? new Date(item.providerPublishTime * 1000).toISOString().slice(0, 10) : "";
    return date && item.title && item.link ? [{ date, title: item.title, source: item.publisher || "Yahoo Finance", url: item.link }] : [];
  });
  if (!items.length) throw new Error("Yahoo Finance search returned no usable items");
  return { items, label: "Yahoo Finance News API (RSS fallback)", isFallback: true };
}

async function fetchWithFallback(ticker: string, companyName: string): Promise<FeedResult> {
  const providers = [
    () => googleNews(ticker, companyName),
    () => yahooFinanceRss(ticker),
    () => yahooFinanceSearch(ticker),
  ];
  let lastError: unknown = new Error("No news provider configured");
  for (const provider of providers) {
    try {
      return await provider();
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function newsWarning(warnings: string[], result: FeedResult) {
  const withoutGoogleFailure = warnings.filter((warning) => !warning.includes("Google News RSS was temporarily unavailable"));
  if (!result.isFallback) return withoutGoogleFailure;
  return [...withoutGoogleFailure, `${result.label} is active because Google News RSS was unavailable.`];
}

export async function addSupplementalNews(payload: AnalysisPayload) {
  const currentNews = payload.events.filter((event) => event.sourceKind === "NEWS");
  const needed = Math.max(0, 8 - currentNews.length);
  if (!needed && payload.sources.news.status === "live") return payload;

  try {
    const feed = await fetchWithFallback(payload.ticker, payload.companyName);
    const existing = new Set(payload.events.map((event) => normalizeTitle(event.title)));
    const candidates: EventItem[] = [];
    for (const item of feed.items) {
      const normalized = normalizeTitle(item.title);
      if (existing.has(normalized)) continue;
      existing.add(normalized);
      const impact = priceImpact(payload.prices, item.date);
      if (!impact.marketDate) continue;
      const category = categoryFor(item.title);
      const relevance = category === "Company news" ? 24 : 33;
      const score = round(relevance + Math.min(25, Math.abs(impact.stockDay1Pct || 0) * 3) + Math.min(10, Math.max(0, (impact.volumeMultiple || 1) - 1) * 6), 1);
      candidates.push({
        id: `supplemental-news-${item.date}-${candidates.length}-${normalized.slice(0, 18).replaceAll(" ", "-")}`,
        rank: 0,
        date: item.date,
        title: item.title,
        summary: `Reported by ${item.source}; discovered through ${feed.label}.`,
        category,
        sourceKind: "NEWS",
        source: item.source,
        url: item.url,
        score,
        impact,
      });
    }

    const additions = candidates.sort((left, right) => right.score - left.score).slice(0, needed || 8);
    const events = [...payload.events, ...additions]
      .sort((left, right) => right.score - left.score || right.date.localeCompare(left.date))
      .map((event, index) => ({ ...event, rank: index + 1 }));
    const newsCount = events.filter((event) => event.sourceKind === "NEWS").length;
    if (!newsCount) return payload;

    return {
      ...payload,
      events,
      warnings: newsWarning(payload.warnings, feed),
      sources: {
        ...payload.sources,
        news: { status: "live", label: feed.label, records: Math.max(feed.items.length, newsCount) },
      },
      summary: { ...payload.summary, keyEventCount: events.length },
    };
  } catch {
    return payload;
  }
}
