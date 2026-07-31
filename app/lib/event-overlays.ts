import type { AnalysisPayload, EventImpact, EventItem, PricePoint } from "../types";

type MacroFeedItem = { title: string; date: string; url: string; summary: string };

let macroCache: { expiresAt: number; events: MacroFeedItem[] } | null = null;

function round(value: number, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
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
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function xmlTag(block: string, tag: string) {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? decodeXml(match[1]) : "";
}

function dayDistance(left: string, right: string) {
  return Math.abs(new Date(left).getTime() - new Date(right).getTime()) / 86_400_000;
}

function marketIndex(prices: PricePoint[], date: string) {
  const index = prices.findIndex((point) => point.date >= date);
  if (index < 1) return -1;
  return dayDistance(prices[index].date, date) <= 4 ? index : -1;
}

function priceImpact(prices: PricePoint[], date: string): EventImpact {
  const index = marketIndex(prices, date);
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
  const priorVolumes = prices.slice(Math.max(0, index - 20), index).map((point) => point.volume).filter(Boolean);
  const averageVolume = priorVolumes.reduce((sum, value) => sum + value, 0) / Math.max(1, priorVolumes.length);
  return {
    marketDate: current.date,
    priceOnEvent: round(current.close),
    stockDay1Pct: round((current.close / previous.close - 1) * 100),
    abnormalDay1Pct: null,
    abnormalDay3Pct: null,
    sectorAbnormalDay1Pct: null,
    volumeMultiple: averageVolume ? round(current.volume / averageVolume) : null,
  };
}

async function fetchMacroEvents() {
  if (macroCache && macroCache.expiresAt > Date.now()) return macroCache.events;
  const response = await fetch("https://www.federalreserve.gov/feeds/press_monetary.xml", {
    headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Federal Reserve feed returned ${response.status}`);
  const xml = await response.text();
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  const cutoff = new Date();
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
  const cutoffIso = cutoff.toISOString().slice(0, 10);
  const events = blocks.flatMap((block) => {
    const title = xmlTag(block, "title");
    const parsedDate = new Date(xmlTag(block, "pubDate"));
    const date = Number.isNaN(parsedDate.getTime()) ? "" : parsedDate.toISOString().slice(0, 10);
    const url = xmlTag(block, "link");
    const description = xmlTag(block, "description");
    if (!date || date < cutoffIso || !/FOMC|federal funds|monetary policy/i.test(`${title} ${description}`)) return [];
    return [{
      title,
      date,
      url,
      summary: description || "Official Federal Reserve monetary-policy release.",
    }];
  });
  macroCache = { expiresAt: Date.now() + 12 * 60 * 60 * 1000, events };
  return events;
}

function createMacroOverlay(payload: AnalysisPayload, macro: MacroFeedItem, index: number): EventItem {
  const impact = priceImpact(payload.prices, macro.date);
  const responseBoost = Math.min(24, Math.abs(impact.stockDay1Pct || 0) * 3);
  const volumeBoost = Math.min(10, Math.max(0, (impact.volumeMultiple || 1) - 1) * 6);
  return {
    id: `macro-fed-${macro.date}-${index}`,
    rank: 0,
    date: macro.date,
    title: macro.title,
    summary: macro.summary,
    category: "Monetary policy",
    sourceKind: "MACRO",
    source: "Federal Reserve",
    url: macro.url,
    score: round(43 + responseBoost + volumeBoost, 1),
    impact,
  };
}

function createTurningPointOverlays(payload: AnalysisPayload, coveredEvents: EventItem[]) {
  const prices = payload.prices;
  const candidates: EventItem[] = [];
  for (let index = 6; index < prices.length - 6; index += 1) {
    const before = prices[index].close / prices[index - 5].close - 1;
    const after = prices[index + 5].close / prices[index].close - 1;
    if (before * after >= 0 || Math.max(Math.abs(before), Math.abs(after)) < 0.045) continue;
    const window = prices.slice(index - 4, index + 5).map((point) => point.close);
    const localExtreme = prices[index].close === Math.max(...window) || prices[index].close === Math.min(...window);
    if (!localExtreme) continue;
    const date = prices[index].date;
    if (coveredEvents.some((event) => dayDistance(event.date, date) <= 2)) continue;
    const impact = priceImpact(prices, date);
    const score = round(31 + (Math.abs(before) + Math.abs(after)) * 110 + Math.min(8, Math.max(0, (impact.volumeMultiple || 1) - 1) * 5), 1);
    candidates.push({
      id: `signal-turn-${date}`,
      rank: 0,
      date,
      title: "Price reversal without a matched high-confidence catalyst",
      summary: `The stock moved ${signedPct(before * 100)} over the five sessions into this turning point and ${signedPct(after * 100)} over the next five. No nearby SEC filing or ranked news item confidently explains the move.`,
      category: "Unmatched turning point",
      sourceKind: "SIGNAL",
      source: "Price-series signal",
      url: "",
      score,
      impact,
    });
  }

  const spaced: EventItem[] = [];
  for (const candidate of candidates.sort((left, right) => right.score - left.score)) {
    if (spaced.every((kept) => dayDistance(kept.date, candidate.date) > 14)) spaced.push(candidate);
    if (spaced.length === 5) break;
  }
  return spaced;
}

function signedPct(value: number) {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}%`;
}

export async function addEventOverlays(payload: AnalysisPayload) {
  const macroFeed = await fetchMacroEvents().catch(() => []);
  const macros = macroFeed
    .map((event, index) => createMacroOverlay(payload, event, index))
    .filter((event) => event.impact.marketDate)
    .sort((left, right) => right.score - left.score)
    .slice(0, 4);
  const signals = createTurningPointOverlays(payload, [...payload.events, ...macros]);
  const events = [...payload.events, ...macros, ...signals]
    .sort((left, right) => right.score - left.score || right.date.localeCompare(left.date))
    .map((event, index) => ({ ...event, rank: index + 1 }));
  return {
    ...payload,
    events,
    summary: { ...payload.summary, keyEventCount: events.length },
  };
}
