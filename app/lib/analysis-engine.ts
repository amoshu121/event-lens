import { getConfiguredStock } from "./config";
import { HISTORICAL_NEWS_ARCHIVE } from "./historical-news-archive";
import type {
  AnalysisPayload,
  EventImpact,
  EventItem,
  PricePoint,
  SourceKind,
} from "../types";

type YahooResult = {
  meta?: {
    currency?: string;
    symbol?: string;
    exchangeName?: string;
    longName?: string;
    shortName?: string;
  };
  timestamp?: number[];
  indicators?: {
    quote?: Array<{ close?: Array<number | null>; volume?: Array<number | null> }>;
  };
};

type SecCompany = { cik: number; ticker: string; title: string };

type RawEvent = {
  id: string;
  date: string;
  title: string;
  summary: string;
  category: string;
  sourceKind: SourceKind;
  source: string;
  url: string;
  form?: string;
  baseScore: number;
};

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const cache = new Map<string, { expiresAt: number; payload: AnalysisPayload }>();
let secTickerCache: { expiresAt: number; companies: SecCompany[] } | null = null;

const SEC_FORMS = new Set(["8-K", "8-K/A", "10-Q", "10-Q/A", "10-K", "10-K/A", "6-K", "20-F", "SC 13D", "SC 13G"]);

const SEC_ITEM_LABELS: Record<string, string> = {
  "1.01": "Material agreement",
  "1.05": "Cybersecurity incident",
  "2.01": "Acquisition or disposal",
  "2.02": "Financial results",
  "2.05": "Restructuring costs",
  "2.06": "Material impairment",
  "3.02": "Unregistered securities",
  "5.02": "Leadership change",
  "5.07": "Shareholder vote",
  "7.01": "Regulation FD disclosure",
  "8.01": "Other material event",
  "9.01": "Financial statements or exhibits",
};

function round(value: number, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function isoDay(timestamp: number) {
  return new Date(timestamp * 1000).toISOString().slice(0, 10);
}

function yearAgoIso() {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - 1);
  return date.toISOString().slice(0, 10);
}

async function fetchJson<T>(url: string, headers: HeadersInit = {}) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", ...headers },
    signal: AbortSignal.timeout(18_000),
  });
  if (!response.ok) throw new Error(`${response.status} from ${new URL(url).hostname}`);
  return (await response.json()) as T;
}

async function fetchPrices(ticker: string): Promise<{
  prices: PricePoint[];
  meta: NonNullable<YahooResult["meta"]>;
}> {
  const endpoint = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=2y&interval=1d&events=div%2Csplits`;
  const data = await fetchJson<{ chart?: { result?: YahooResult[]; error?: { description?: string } } }>(endpoint);
  const result = data.chart?.result?.[0];
  if (!result?.timestamp?.length || !result.indicators?.quote?.[0]) {
    throw new Error(data.chart?.error?.description || `No daily price history found for ${ticker}`);
  }

  const quote = result.indicators.quote[0];
  const prices = result.timestamp
    .map((stamp, index) => ({
      date: isoDay(stamp),
      close: quote.close?.[index] ?? null,
      volume: quote.volume?.[index] ?? null,
    }))
    .filter((point): point is PricePoint => point.close !== null && point.volume !== null)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (prices.length < 30) throw new Error(`Insufficient daily price history for ${ticker}`);
  return { prices, meta: result.meta || {} };
}

async function getSecCompanies() {
  if (secTickerCache && secTickerCache.expiresAt > Date.now()) return secTickerCache.companies;
  const userAgent = process.env.SEC_USER_AGENT || "StockEventLens/1.0 public-interview-demo";
  const raw = await fetchJson<Record<string, { cik_str: number; ticker: string; title: string }>>(
    "https://www.sec.gov/files/company_tickers.json",
    { "User-Agent": userAgent },
  );
  const companies = Object.values(raw).map((company) => ({
    cik: company.cik_str,
    ticker: company.ticker.toUpperCase(),
    title: company.title,
  }));
  secTickerCache = { expiresAt: Date.now() + 24 * 60 * 60 * 1000, companies };
  return companies;
}

async function findSecCompany(ticker: string) {
  const companies = await getSecCompanies();
  return companies.find((company) => company.ticker === ticker) || null;
}

function secCategory(form: string, items: string) {
  if (form.startsWith("10-Q") || form.startsWith("10-K") || form === "20-F") return "Financial results";
  if (form.startsWith("SC 13")) return "Ownership";
  const codes = items.split(",").map((item) => item.trim());
  for (const code of ["1.05", "2.02", "2.01", "5.02", "1.01", "3.02", "5.07", "8.01", "7.01"]) {
    if (codes.includes(code)) return SEC_ITEM_LABELS[code];
  }
  return form === "6-K" ? "Company update" : "Regulatory filing";
}

function secBaseScore(form: string, items: string) {
  if (form.startsWith("10-K")) return 60;
  if (form.startsWith("10-Q")) return 58;
  if (form === "20-F") return 60;
  if (form.startsWith("SC 13")) return 47;
  if (items.includes("1.05")) return 68;
  if (items.includes("2.02")) return 64;
  if (items.includes("2.01")) return 61;
  if (items.includes("5.02")) return 55;
  return form.startsWith("8-K") ? 48 : 42;
}

async function fetchSecEvents(company: SecCompany): Promise<RawEvent[]> {
  const cikPadded = company.cik.toString().padStart(10, "0");
  const userAgent = process.env.SEC_USER_AGENT || "StockEventLens/1.0 public-interview-demo";
  const submission = await fetchJson<{
    filings?: {
      recent?: Record<string, string[]>;
    };
  }>(`https://data.sec.gov/submissions/CIK${cikPadded}.json`, { "User-Agent": userAgent });

  const recent = submission.filings?.recent;
  if (!recent?.form) return [];
  const cutoff = yearAgoIso();
  const events: RawEvent[] = [];

  for (let index = 0; index < recent.form.length; index += 1) {
    const form = recent.form[index];
    const date = recent.filingDate?.[index];
    if (!date || date < cutoff || !SEC_FORMS.has(form)) continue;
    const items = recent.items?.[index] || "";
    const accession = recent.accessionNumber?.[index] || "";
    const primaryDocument = recent.primaryDocument?.[index] || "";
    const accessionPath = accession.replaceAll("-", "");
    const itemLabels = items
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => SEC_ITEM_LABELS[item] || `Item ${item}`)
      .slice(0, 3);
    const category = secCategory(form, items);
    const title = form.startsWith("8-K") && category !== "Regulatory filing"
      ? `${company.title}: ${category}`
      : `${company.title} filed ${form.replace("/A", " amendment")}`;
    const url = accessionPath && primaryDocument
      ? `https://www.sec.gov/Archives/edgar/data/${company.cik}/${accessionPath}/${primaryDocument}`
      : `https://www.sec.gov/edgar/browse/?CIK=${company.cik}`;

    events.push({
      id: `sec-${accession || `${date}-${index}`}`,
      date,
      title,
      summary: itemLabels.length ? itemLabels.join(" 路 ") : "Official filing published on SEC EDGAR.",
      category,
      sourceKind: "SEC",
      source: "SEC EDGAR",
      url,
      form,
      baseScore: secBaseScore(form, items),
    });
  }

  return events;
}

function decodeXml(value: string) {
  return value
    .replace(/^<!\[CDATA\[|\]\]>$/g, "")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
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

function newsCategory(title: string) {
  const text = title.toLowerCase();
  if (/earnings|revenue|profit|quarter|results|eps|forecast|guidance/.test(text)) return "Financial results";
  if (/acqui|merger|takeover|buyout|deal to buy/.test(text)) return "M&A";
  if (/launch|unveil|product|chip|model|platform|service/.test(text)) return "Product";
  if (/partner|alliance|agreement|contract|customer/.test(text)) return "Partnership";
  if (/ceo|cfo|chief|executive|appoint|resign|leadership/.test(text)) return "Leadership change";
  if (/lawsuit|court|probe|investigat|regulat|antitrust|fine|ban/.test(text)) return "Legal & regulatory";
  if (/dividend|buyback|repurchase|offering|debt|capital/.test(text)) return "Capital allocation";
  if (/analyst|rating|upgrade|downgrade|price target/.test(text)) return "Analyst action";
  return "Company news";
}

function newsBaseScore(category: string) {
  return ({
    "Financial results": 43,
    "M&A": 46,
    "Legal & regulatory": 42,
    "Product": 36,
    "Partnership": 34,
    "Leadership change": 39,
    "Capital allocation": 38,
    "Analyst action": 26,
    "Company news": 25,
  } as Record<string, number>)[category] || 25;
}

async function fetchNews(ticker: string, companyName: string): Promise<RawEvent[]> {
  const query = encodeURIComponent(`${ticker} ${companyName} stock when:1y`);
  const response = await fetch(`https://news.google.com/rss/search?q=${query}&hl=en-US&gl=US&ceid=US%3Aen`, {
    headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(18_000),
  });
  if (!response.ok) throw new Error(`${response.status} from news.google.com`);
  const xml = await response.text();
  const cutoff = yearAgoIso();
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  const seen = new Set<string>();
  const events: RawEvent[] = [];

  for (const block of blocks) {
    const rawTitle = xmlTag(block, "title");
    const source = xmlTag(block, "source") || "Google News";
    const title = rawTitle.endsWith(` - ${source}`) ? rawTitle.slice(0, -(source.length + 3)) : rawTitle;
    const published = new Date(xmlTag(block, "pubDate"));
    const date = Number.isNaN(published.getTime()) ? "" : published.toISOString().slice(0, 10);
    const url = xmlTag(block, "link");
    const normalized = title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!date || date < cutoff || !title || !url || seen.has(normalized)) continue;
    seen.add(normalized);
    const category = newsCategory(title);
    events.push({
      id: `news-${published.getTime()}-${events.length}`,
      date,
      title,
      summary: `Reported by ${source}; discovered through Google News RSS.`,
      category,
      sourceKind: "NEWS",
      source,
      url,
      baseScore: newsBaseScore(category),
    });
  }
  return events;
}

function mapPrices(prices: PricePoint[]) {
  return new Map(prices.map((point, index) => [point.date, { ...point, index }]));
}

function alignedIndex(prices: PricePoint[], eventDate: string) {
  const index = prices.findIndex((point) => point.date >= eventDate);
  if (index <= 0) return -1;
  const gap = (new Date(prices[index].date).getTime() - new Date(eventDate).getTime()) / 86_400_000;
  return gap <= 4 ? index : -1;
}

function computeImpact(
  eventDate: string,
  prices: PricePoint[],
  spyMap: ReturnType<typeof mapPrices>,
  sectorMap: ReturnType<typeof mapPrices>,
): EventImpact {
  const index = alignedIndex(prices, eventDate);
  if (index < 1) {
    return {
      marketDate: null,
      priceOnEvent: null,
      stockDay1Pct: null,
      abnormalDay1Pct: null,
      abnormalDay3Pct: null,
      sectorAbnormalDay1Pct: null,
      volumeMultiple: null,
    };
  }

  const current = prices[index];
  const previous = prices[index - 1];
  const endIndex = Math.min(index + 2, prices.length - 1);
  const day1 = current.close / previous.close - 1;
  const day3 = prices[endIndex].close / previous.close - 1;
  const spyCurrent = spyMap.get(current.date);
  const spyPrevious = spyMap.get(previous.date);
  const spyEnd = spyMap.get(prices[endIndex].date);
  const spyDay1 = spyCurrent && spyPrevious ? spyCurrent.close / spyPrevious.close - 1 : 0;
  const spyDay3 = spyEnd && spyPrevious ? spyEnd.close / spyPrevious.close - 1 : 0;
  const sectorCurrent = sectorMap.get(current.date);
  const sectorPrevious = sectorMap.get(previous.date);
  const sectorDay1 = sectorCurrent && sectorPrevious ? sectorCurrent.close / sectorPrevious.close - 1 : spyDay1;
  const priorVolumes = prices.slice(Math.max(0, index - 20), index).map((point) => point.volume).filter(Boolean);
  const averageVolume = priorVolumes.reduce((sum, value) => sum + value, 0) / Math.max(1, priorVolumes.length);

  return {
    marketDate: current.date,
    priceOnEvent: round(current.close),
    stockDay1Pct: round(day1 * 100),
    abnormalDay1Pct: round((day1 - spyDay1) * 100),
    abnormalDay3Pct: round((day3 - spyDay3) * 100),
    sectorAbnormalDay1Pct: round((day1 - sectorDay1) * 100),
    volumeMultiple: averageVolume ? round(current.volume / averageVolume) : null,
  };
}

function eventScore(event: RawEvent, impact: EventImpact) {
  const abnormalBoost = Math.min(24, Math.abs(impact.abnormalDay1Pct || 0) * 2.8);
  const persistenceBoost = Math.min(12, Math.abs(impact.abnormalDay3Pct || 0) * 1.2);
  const volumeBoost = Math.min(12, Math.max(0, (impact.volumeMultiple || 1) - 1) * 7);
  return round(event.baseScore + abnormalBoost + persistenceBoost + volumeBoost, 1);
}

function maxDrawdown(prices: PricePoint[]) {
  let peak = prices[0]?.close || 0;
  let drawdown = 0;
  for (const point of prices) {
    peak = Math.max(peak, point.close);
    if (peak) drawdown = Math.min(drawdown, point.close / peak - 1);
  }
  return drawdown * 100;
}

export function normalizeTicker(value: string) {
  const ticker = value.trim().toUpperCase().replace(".", "-");
  if (!/^[A-Z][A-Z0-9-]{0,9}$/.test(ticker)) throw new Error("Enter a valid US ticker, for example AAPL or BRK-B.");
  return ticker;
}

export async function analyzeTicker(input: string): Promise<AnalysisPayload> {
  const ticker = normalizeTicker(input);
  const cached = cache.get(ticker);
  if (cached && cached.expiresAt > Date.now()) return cached.payload;

  const configured = getConfiguredStock(ticker);
  const [stockResult, secCompanyResult] = await Promise.all([
    fetchPrices(ticker),
    findSecCompany(ticker).catch(() => null),
  ]);
  const companyName = stockResult.meta.longName || stockResult.meta.shortName || secCompanyResult?.title || configured?.name || ticker;
  const sectorEtf = configured?.sectorEtf || "SPY";

  const [spyResult, sectorResult, secResult, newsResult] = await Promise.allSettled([
    fetchPrices("SPY"),
    sectorEtf === "SPY" ? Promise.resolve(null) : fetchPrices(sectorEtf),
    secCompanyResult ? fetchSecEvents(secCompanyResult) : Promise.resolve([]),
    HISTORICAL_NEWS_ARCHIVE[ticker]?.length ? Promise.resolve([]) : fetchNews(ticker, companyName),
  ]);

  if (spyResult.status === "rejected") throw new Error("The SPY benchmark is temporarily unavailable. Please try again.");
  const warnings: string[] = [];
  const secEvents = secResult.status === "fulfilled" ? secResult.value : [];
  const newsEvents = newsResult.status === "fulfilled" ? newsResult.value : [];
  if (!secCompanyResult) warnings.push("No SEC ticker match was found; the analysis uses price and news data only.");
  else if (secResult.status === "rejected") warnings.push("SEC EDGAR was temporarily unavailable; filing events are omitted.");
  if (newsResult.status === "rejected") warnings.push("Google News RSS was temporarily unavailable; news events are omitted.");
  if (sectorResult.status === "rejected") warnings.push(`The ${sectorEtf} sector benchmark was unavailable; SPY is used instead.`);

  const allStockPrices = stockResult.prices;
  const displayCutoff = yearAgoIso();
  const prices = allStockPrices.filter((point) => point.date >= displayCutoff);
  if (prices.length < 30) throw new Error(`Insufficient one-year price history for ${ticker}.`);
  const spyMap = mapPrices(spyResult.value.prices);
  const sectorPrices = sectorResult.status === "fulfilled" && sectorResult.value ? sectorResult.value.prices : spyResult.value.prices;
  const sectorMap = mapPrices(sectorPrices);

  const ranked = [...secEvents, ...newsEvents]
    .map((event) => {
      const impact = computeImpact(event.date, allStockPrices, spyMap, sectorMap);
      return { ...event, impact, score: eventScore(event, impact) };
    })
    .sort((a, b) => b.score - a.score || b.date.localeCompare(a.date))
    .slice(0, 18)
    .map((event, index): EventItem => ({
      id: event.id,
      rank: index + 1,
      date: event.date,
      title: event.title,
      summary: event.summary,
      category: event.category,
      sourceKind: event.sourceKind,
      source: event.source,
      url: event.url,
      form: event.form,
      score: event.score,
      impact: event.impact,
    }));

  const first = prices[0];
  const last = prices[prices.length - 1];
  const payload: AnalysisPayload = {
    ticker,
    companyName,
    exchange: stockResult.meta.exchangeName || "US market",
    currency: stockResult.meta.currency || "USD",
    sector: configured?.sector || "Unclassified",
    sectorEtf,
    period: { from: first.date, to: last.date, label: "1 year 路 daily" },
    summary: {
      latestPrice: round(last.close),
      oneYearReturnPct: round((last.close / first.close - 1) * 100),
      maxDrawdownPct: round(maxDrawdown(prices)),
      keyEventCount: ranked.length,
    },
    prices,
    events: ranked,
    sources: {
      price: { status: "live", label: "Yahoo Finance chart", records: prices.length },
      sec: {
        status: !secCompanyResult ? "not-applicable" : secResult.status === "fulfilled" ? "live" : "unavailable",
        label: "SEC EDGAR submissions",
        records: secEvents.length,
      },
      news: {
        status: newsResult.status === "fulfilled" ? "live" : "unavailable",
        label: "Google News RSS",
        records: newsEvents.length,
      },
    },
    warnings,
    methodology: {
      benchmark: `Market-adjusted returns use SPY; sector comparison uses ${sectorEtf}.`,
      eventWindow: "T+1 is the first trading session on or after the event date; T+3 spans three sessions.",
      ranking: "Materiality combines source/form weight, absolute abnormal return, persistence, and volume surprise.",
    },
    generatedAt: new Date().toISOString(),
  };
  cache.set(ticker, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
  return payload;
}
