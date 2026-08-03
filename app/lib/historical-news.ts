import type { AnalysisPayload, EventImpact, EventItem, PricePoint } from "../types";
import { HISTORICAL_NEWS_ARCHIVE } from "./historical-news-archive";
import { DEFAULT_NEWS_WINDOW_COUNT, type NewsWindowCount } from "./news-window-options";

type Window = { date: string; start: string; end: string; strength: number };
type Headline = { date: string; title: string; source: string; url: string; turn?: string; tickerMatched?: boolean };
type ProviderMode = "archive" | "finnhub" | "google" | "cached" | "recent";
type ProviderResult = { items: Headline[]; label: string; mode: ProviderMode };
type StoredNews = { items: Headline[]; label: string; freshUntil: number; staleUntil: number };
type FinnhubArticle = { datetime?: number; headline?: string; source?: string; url?: string };

const FRESH_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const MIN_NEWS_ITEMS = 8;
const MAX_NEWS_PER_WINDOW = 2;
const STALE_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const memoryNewsCache = new Map<string, StoredNews>();

function round(value: number, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function distance(left: string, right: string) {
  return Math.abs(new Date(`${left}T12:00:00Z`).getTime() - new Date(`${right}T12:00:00Z`).getTime()) / 86_400_000;
}

function offset(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function hasHistoricalCoverage(items: Headline[]) {
  const dates = [...new Set(items.map((item) => item.date).filter(Boolean))].sort();
  return dates.length >= 4 && distance(dates[0], dates.at(-1) || dates[0]) >= 120;
}

function hasPriceWindowCoverage(items: Headline[], targetCount: NewsWindowCount) {
  const minimumCoveredWindows = Math.max(3, Math.ceil(targetCount * 0.625));
  return new Set(items.map((item) => item.turn).filter(Boolean)).size >= minimumCoveredWindows;
}

function newsCacheKey(ticker: string, targetCount: NewsWindowCount) {
  return `${ticker}:${targetCount}`;
}

function newsCacheRequest(ticker: string, targetCount: NewsWindowCount) {
  return new Request(`https://event-lens-stocks.amoshu250.chatgpt.site/__internal/news-cache/v5/${targetCount}/${encodeURIComponent(ticker)}`);
}

function edgeNewsCache() {
  const cacheStorage = (globalThis as typeof globalThis & { caches?: CacheStorage & { default?: Cache } }).caches;
  return cacheStorage?.default;
}

function cachedResult(stored: StoredNews): ProviderResult {
  return { items: stored.items, label: stored.label, mode: "cached" };
}

async function readCachedNews(ticker: string, targetCount: NewsWindowCount, allowStale = false): Promise<ProviderResult | null> {
  const now = Date.now();
  const key = newsCacheKey(ticker, targetCount);
  const memory = memoryNewsCache.get(key);
  if (memory && memory.items.length && (memory.freshUntil > now || (allowStale && memory.staleUntil > now))) {
    return cachedResult(memory);
  }
  try {
    const response = await edgeNewsCache()?.match(newsCacheRequest(ticker, targetCount));
    if (!response) return null;
    const stored = await response.json() as StoredNews;
    if (!stored.items?.length || (!allowStale && stored.freshUntil <= now) || stored.staleUntil <= now) return null;
    memoryNewsCache.set(key, stored);
    return cachedResult(stored);
  } catch {
    return null;
  }
}

function cachedLabel(label: string) {
  if (label.startsWith("Finnhub")) return "Finnhub Company News - cached historical coverage";
  if (label.startsWith("Google")) return "Google News RSS - cached historical coverage";
  return `${label} - cached historical coverage`;
}

async function writeCachedNews(ticker: string, targetCount: NewsWindowCount, items: Headline[], label: string) {
  if (!items.length) return;
  const now = Date.now();
  const stored: StoredNews = {
    items,
    label: cachedLabel(label),
    freshUntil: now + FRESH_CACHE_TTL_MS,
    staleUntil: now + STALE_CACHE_TTL_MS,
  };
  memoryNewsCache.set(newsCacheKey(ticker, targetCount), stored);
  try {
    await edgeNewsCache()?.put(
      newsCacheRequest(ticker, targetCount),
      new Response(JSON.stringify(stored), {
        headers: {
          "Cache-Control": `public, max-age=${STALE_CACHE_TTL_MS / 1000}`,
          "Content-Type": "application/json",
        },
      }),
    );
  } catch {
    // Local previews and some runtimes do not expose the Workers Cache API.
  }
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function category(title: string) {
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

function impact(prices: PricePoint[], date: string): EventImpact {
  const index = prices.findIndex((point) => point.date >= date);
  if (index < 1 || distance(prices[index].date, date) > 4) {
    return { marketDate: null, priceOnEvent: null, stockDay1Pct: null, abnormalDay1Pct: null, abnormalDay3Pct: null, sectorAbnormalDay1Pct: null, volumeMultiple: null };
  }
  const volumes = prices.slice(Math.max(0, index - 20), index).map((point) => point.volume).filter(Boolean);
  const average = volumes.reduce((sum, value) => sum + value, 0) / Math.max(1, volumes.length);
  return {
    marketDate: prices[index].date,
    priceOnEvent: round(prices[index].close),
    stockDay1Pct: round((prices[index].close / prices[index - 1].close - 1) * 100),
    abnormalDay1Pct: null,
    abnormalDay3Pct: null,
    sectorAbnormalDay1Pct: null,
    volumeMultiple: average ? round(prices[index].volume / average) : null,
  };
}

function strength(prices: PricePoint[], index: number) {
  const day = Math.abs(prices[index].close / prices[index - 1].close - 1);
  const before = prices[index].close / prices[index - 5].close - 1;
  const after = prices[index + 5].close / prices[index].close - 1;
  const reversal = before * after < 0 ? Math.abs(before) + Math.abs(after) : 0;
  const volumes = prices.slice(Math.max(0, index - 20), index).map((point) => point.volume).filter(Boolean);
  const average = volumes.reduce((sum, value) => sum + value, 0) / Math.max(1, volumes.length);
  const volume = average ? Math.max(0, prices[index].volume / average - 1) * 0.025 : 0;
  return day * 2.5 + reversal + volume;
}

function windowsFor(prices: PricePoint[], targetCount: NewsWindowCount) {
  const windows: Window[] = [];
  for (let segment = 0; segment < targetCount; segment += 1) {
    const from = Math.max(5, Math.floor((prices.length * segment) / targetCount));
    const to = Math.min(prices.length - 6, Math.floor((prices.length * (segment + 1)) / targetCount) - 1);
    let best = from;
    for (let index = from + 1; index <= to; index += 1) {
      if (strength(prices, index) > strength(prices, best)) best = index;
    }
    const date = prices[best].date;
    windows.push({ date, start: offset(date, -4), end: offset(date, 5), strength: strength(prices, best) });
  }
  return windows;
}

function decode(value: string) {
  return value
    .replace(/^<!\[CDATA\[|\]\]>$/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(Number.parseInt(code, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">").replace(/&amp;/g, "&").trim();
}

function tag(block: string, name: string) {
  const match = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i"));
  return match ? decode(match[1]) : "";
}

function parseRss(xml: string, defaultSource: string, turn?: string): Headline[] {
  return (xml.match(/<item>[\s\S]*?<\/item>/gi) || []).flatMap((block) => {
    const rawTitle = tag(block, "title");
    const source = tag(block, "source") || defaultSource;
    const title = rawTitle.endsWith(` - ${source}`) ? rawTitle.slice(0, -(source.length + 3)) : rawTitle;
    const published = new Date(tag(block, "pubDate"));
    const date = Number.isNaN(published.getTime()) ? "" : published.toISOString().slice(0, 10);
    const url = tag(block, "link");
    return date && title && url ? [{ date, title, source, url, turn }] : [];
  });
}

async function fetchXml(url: string) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/rss+xml, application/xml, text/xml",
      "Accept-Language": "en-US,en;q=0.9",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/136.0 Safari/537.36",
    },
    redirect: "follow",
    signal: AbortSignal.timeout(8_000),
    cf: { cacheEverything: true, cacheTtl: 21_600 },
  } as RequestInit & { cf: { cacheEverything: boolean; cacheTtl: number } });
  if (!response.ok) throw new Error(`${response.status} from ${new URL(url).hostname}`);
  return response.text();
}

function companyName(value: string) {
  return value.replace(/\b(incorporated|inc|corporation|corp|company|co|plc|holdings?)\.?\b/gi, " ").replace(/[^a-z0-9 ]/gi, " ").replace(/\s+/g, " ").trim();
}

function googleSearchUrl(ticker: string, name: string, start: string, end: string) {
  const url = new URL("https://news.google.com/rss/search");
  url.search = new URLSearchParams({
    q: `(${ticker} OR "${companyName(name)}") stock after:${start} before:${end}`,
    hl: "en-US",
    gl: "US",
    ceid: "US:en",
  }).toString();
  return url.href;
}

function headlineMatchesCompany(ticker: string, name: string, headline: Headline) {
  const aliases: Record<string, string[]> = { GOOG: ["google"], GOOGL: ["google"] };
  const ignored = new Set(["inc", "incorporated", "corporation", "corp", "company", "holdings", "holding", "group", "plc", "the"]);
  const words = new Set(normalize(headline.title).split(" ").filter(Boolean));
  const identifiers = [
    normalize(ticker),
    ...companyName(name).toLowerCase().split(/\s+/),
    ...(aliases[ticker] || []),
  ].filter((token) => token.length >= 2 && !ignored.has(token));
  return identifiers.some((token) => words.has(token));
}

async function finnhubWindow(ticker: string, window: Window) {
  const token = process.env.FINNHUB_API_KEY?.trim();
  if (!token) throw new Error("FINNHUB_API_KEY is not configured");
  const url = new URL("https://finnhub.io/api/v1/company-news");
  url.search = new URLSearchParams({ symbol: ticker, from: window.start, to: window.end, token }).toString();
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(8_000),
    cf: { cacheEverything: true, cacheTtl: 21_600 },
  } as RequestInit & { cf: { cacheEverything: boolean; cacheTtl: number } });
  if (!response.ok) throw new Error(`${response.status} from finnhub.io`);
  const body = await response.json() as FinnhubArticle[] | { error?: string };
  if (!Array.isArray(body)) throw new Error(body.error || "Invalid Finnhub response");
  return body.slice(0, 60).flatMap((article): Headline[] => {
    if (!article.datetime || !article.headline || !article.url) return [];
    const date = new Date(article.datetime * 1000);
    if (Number.isNaN(date.getTime())) return [];
    return [{
      date: date.toISOString().slice(0, 10),
      title: article.headline.trim(),
      source: article.source?.trim() || "Finnhub",
      url: article.url,
      turn: window.date,
      tickerMatched: true,
    }];
  });
}

function delay(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}

async function finnhubHistory(ticker: string, windows: Window[]): Promise<ProviderResult> {
  const items: Headline[] = [];
  for (let index = 0; index < windows.length; index += 1) {
    if (index > 0) await delay(1_050);
    try {
      items.push(...await finnhubWindow(ticker, windows[index]));
    } catch (error) {
      if (!(error instanceof Error) || !error.message.startsWith("429 ")) continue;
      await delay(1_500);
      try {
        items.push(...await finnhubWindow(ticker, windows[index]));
      } catch {
        // A different provider or the stale cache will be used when coverage is too narrow.
      }
    }
  }
  if (!items.length) throw new Error("No Finnhub company news results");
  return { items, label: `Finnhub Company News - ${windows.length} price-move windows`, mode: "finnhub" };
}

async function googlePeriod(ticker: string, name: string, windows: Window[]) {
  const ordered = [...windows].sort((left, right) => left.start.localeCompare(right.start));
  const xml = await fetchXml(googleSearchUrl(ticker, name, ordered[0].start, ordered.at(-1)?.end || ordered[0].end));
  return parseRss(xml, "Google News");
}

async function googleHistory(ticker: string, name: string, windows: Window[]): Promise<ProviderResult> {
  const items = await googlePeriod(ticker, name, windows);
  if (!items.length) throw new Error("No historical Google News results");
  return { items, label: "Google News RSS - historical fallback", mode: "google" };
}

async function yahooRecent(ticker: string): Promise<ProviderResult> {
  const xml = await fetchXml(`https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(ticker)}&region=US&lang=en-US`);
  const items = parseRss(xml, "Yahoo Finance");
  if (!items.length) throw new Error("No Yahoo Finance news results");
  return { items, label: "Yahoo Finance RSS - recent fallback", mode: "recent" };
}

async function provider(ticker: string, name: string, windows: Window[], existing: Headline[], targetCount: NewsWindowCount) {
  const freshCached = await readCachedNews(ticker, targetCount);
  if (freshCached && hasHistoricalCoverage(freshCached.items)) return freshCached;

  try {
    const primary = await finnhubHistory(ticker, windows);
    const matched = primary.items.filter((headline) => headlineMatchesCompany(ticker, name, headline));
    if (!hasHistoricalCoverage(matched) || !hasPriceWindowCoverage(matched, targetCount)) throw new Error("Finnhub coverage was too narrow");
    await writeCachedNews(ticker, targetCount, matched, primary.label);
    return { ...primary, items: matched };
  } catch {
    const staleCached = await readCachedNews(ticker, targetCount, true);
    if (staleCached && hasHistoricalCoverage(staleCached.items)) return staleCached;
  }

  const archived = HISTORICAL_NEWS_ARCHIVE[ticker] || [];
  if (hasHistoricalCoverage(archived)) {
    return { items: archived, label: "Built-in historical archive - Google News sources", mode: "archive" };
  }

  if (hasHistoricalCoverage(existing)) {
    await writeCachedNews(ticker, targetCount, existing, "Available historical news");
    return { items: existing, label: "Available historical news", mode: "google" } satisfies ProviderResult;
  }

  try {
    const fallback = await googleHistory(ticker, name, windows);
    await writeCachedNews(ticker, targetCount, [...fallback.items, ...existing], fallback.label);
    return fallback;
  } catch {
    if (existing.length) return { items: existing, label: "Available historical news", mode: "google" };
    return yahooRecent(ticker);
  }
}

function relevant(payload: AnalysisPayload, headline: Headline) {
  return headlineMatchesCompany(payload.ticker, payload.companyName, headline);
}

function nearest(date: string, windows: Window[]) {
  return windows.reduce((best, window) => distance(date, window.date) < best.days ? { window, days: distance(date, window.date) } : best, { window: windows[0], days: Number.POSITIVE_INFINITY });
}

function candidates(payload: AnalysisPayload, headlines: Headline[], windows: Window[]) {
  const seen = new Set<string>();
  return headlines.flatMap((headline, index): Array<EventItem & { turn: string | null }> => {
    const key = normalize(headline.title);
    if (!key || seen.has(key) || !relevant(payload, headline) || headline.date < payload.period.from || headline.date > payload.period.to) return [];
    seen.add(key);
    const measured = impact(payload.prices, headline.date);
    if (!measured.marketDate) return [];
    const close = nearest(headline.date, windows);
    const kind = category(headline.title);
    const turn = headline.turn || (close.days <= 4 ? close.window.date : null);
    const base = kind === "Company news" ? 24 : kind === "Analyst action" ? 22 : 34;
    const score = round(base + (close.days <= 4 ? Math.max(5, 25 - close.days * 5) : 0) + Math.min(24, Math.abs(measured.stockDay1Pct || 0) * 3) + Math.min(10, Math.max(0, (measured.volumeMultiple || 1) - 1) * 6), 1);
    return [{
      id: `historical-news-${headline.date}-${index}-${key.slice(0, 16).replaceAll(" ", "-")}`,
      rank: 0,
      date: headline.date,
      title: headline.title,
      summary: turn ? `Reported by ${headline.source}; selected near the significant price move centered on ${turn}.` : `Reported by ${headline.source}; retained as a material company headline.`,
      category: kind,
      sourceKind: "NEWS",
      source: headline.source,
      url: headline.url,
      score,
      impact: measured,
      turn,
    }];
  });
}

function select(items: Array<EventItem & { turn: string | null }>, windows: Window[], targetCount: NewsWindowCount) {
  const selected: typeof items = [];
  const selectionLimit = Math.max(MIN_NEWS_ITEMS, targetCount);
  const ids = new Set<string>();
  const dates = new Set<string>();
  const perWindow = windows.map(() => 0);
  const buckets = windows.map(() => [] as typeof items);
  const windowOrder = windows
    .map((window, index) => ({ index, strength: window.strength }))
    .sort((left, right) => right.strength - left.strength)
    .map(({ index }) => index);

  for (const item of items) {
    const assigned = item.turn ? windows.findIndex((window) => window.date === item.turn) : -1;
    const windowIndex = assigned >= 0
      ? assigned
      : windows.reduce((best, window, index) => distance(item.date, window.date) < best.days ? { index, days: distance(item.date, window.date) } : best, { index: 0, days: Number.POSITIVE_INFINITY }).index;
    buckets[windowIndex].push(item);
  }
  for (const bucket of buckets) bucket.sort((left, right) => right.score - left.score || left.date.localeCompare(right.date));

  const takeFromWindow = (windowIndex: number) => {
    if (perWindow[windowIndex] >= MAX_NEWS_PER_WINDOW) return false;
    const match = buckets[windowIndex].find((item) => !ids.has(item.id) && !dates.has(item.date));
    if (!match) return false;
    selected.push(match);
    ids.add(match.id);
    dates.add(match.date);
    perWindow[windowIndex] += 1;
    return true;
  };

  // First cover as many distinct price windows as the available news permits.
  for (const windowIndex of windowOrder) {
    if (selected.length >= selectionLimit) break;
    takeFromWindow(windowIndex);
  }

  // Fill remaining slots round-robin, while keeping any one window from dominating.
  while (selected.length < selectionLimit) {
    let added = false;
    for (const windowIndex of windowOrder) {
      if (selected.length >= selectionLimit) break;
      added = takeFromWindow(windowIndex) || added;
    }
    if (!added) break;
  }
  return selected.slice(0, selectionLimit).map(({ turn: _, ...event }) => event);
}

export async function addHistoricalNews(payload: AnalysisPayload, targetCount: NewsWindowCount = DEFAULT_NEWS_WINDOW_COUNT): Promise<AnalysisPayload> {
  const windows = windowsFor(payload.prices, targetCount);
  try {
    const existing: Headline[] = payload.events.filter((event) => event.sourceKind === "NEWS").map((event) => ({ date: event.date, title: event.title, source: event.source, url: event.url }));
    const result = await provider(payload.ticker, payload.companyName, windows, existing, targetCount);
    const news = select(candidates(payload, [...result.items, ...existing], windows), windows, targetCount);
    if (!news.length) return payload;
    const events = [...payload.events.filter((event) => event.sourceKind !== "NEWS"), ...news]
      .sort((a, b) => b.score - a.score || b.date.localeCompare(a.date))
      .map((event, index) => ({ ...event, rank: index + 1 }));
    const warnings = payload.warnings.filter((warning) => !warning.includes("Google News RSS was temporarily unavailable"));
    if (result.mode === "google") warnings.push("Finnhub Company News was unavailable; a bounded Google News historical fallback is shown.");
    if (result.mode === "cached") warnings.push("Live company news was temporarily unavailable; the last successful historical coverage is shown.");
    if (result.mode === "recent") warnings.push(`${result.label} is active because both historical access paths and the cache were unavailable.`);
    return {
      ...payload,
      events,
      warnings,
      sources: { ...payload.sources, news: { status: "live", label: result.label, records: result.items.length } },
      summary: { ...payload.summary, keyEventCount: events.length },
    };
  } catch {
    return payload;
  }
}
