import { analyzeTicker as runAnalysis, normalizeTicker } from "./analysis-engine";
import { addEventOverlays } from "./event-overlays";
import { addHistoricalNews } from "./historical-news";
import { enrichEventImpacts } from "./market-impact";
import { DEFAULT_NEWS_WINDOW_COUNT, type NewsWindowCount } from "./news-window-options";
import type { AnalysisPayload, EventItem } from "../types";

const nativeFetch = globalThis.fetch.bind(globalThis);
const MATCHED_CATALYST_WINDOW_DAYS = 3;
let installed = false;

function installProviderFetchPolicy() {
  if (installed) return;
  installed = true;
  const providerAwareFetch: typeof fetch = async (input, init) => {
    const originalUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const host = new URL(originalUrl).hostname;
    if (host === "www.sec.gov" || host === "data.sec.gov") {
      const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      headers.set("Accept", "application/json,text/plain,*/*");
      headers.set("User-Agent", "Stock Event Lens interview project contact: interview-demo@example.com");
      return nativeFetch(input, { ...init, headers });
    }
    if (!host.endsWith("finance.yahoo.com")) return nativeFetch(input, init);
    const headers = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    headers.set("Accept", "application/json,text/plain,*/*");
    headers.set("User-Agent", "Mozilla/5.0 (compatible; StockEventLens/1.0; public research prototype)");
    const primaryUrl = originalUrl.replace("query1.finance.yahoo.com", "query2.finance.yahoo.com");
    const primary = await nativeFetch(primaryUrl, { ...init, headers });
    if (primary.status !== 429 || primaryUrl === originalUrl) return primary;
    return nativeFetch(originalUrl, { ...init, headers });
  };
  Object.defineProperty(globalThis, "fetch", { value: providerAwareFetch, configurable: true, writable: true });
}

function dayDistance(left: string, right: string) {
  return Math.abs(new Date(left).getTime() - new Date(right).getTime()) / 86_400_000;
}

function normalizedTitle(event: EventItem) {
  return event.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function deduplicateRankedEvents(events: EventItem[]) {
  const unique: EventItem[] = [];
  for (const event of events.sort((left, right) => right.score - left.score)) {
    const duplicate = unique.some((kept) => {
      if (kept.sourceKind !== event.sourceKind) return false;
      if (event.sourceKind === "SIGNAL") return false;
      if (event.sourceKind === "MACRO") return kept.date === event.date;
      if (event.sourceKind === "SEC") return kept.category === event.category && dayDistance(kept.date, event.date) <= 1;
      return normalizedTitle(kept) === normalizedTitle(event);
    });
    if (!duplicate) unique.push(event);
  }
  return unique
    .sort((left, right) => right.score - left.score || right.date.localeCompare(left.date))
    .map((event, index) => ({ ...event, rank: index + 1 }));
}

function withDeduplicatedEvents(payload: AnalysisPayload) {
  const events = deduplicateRankedEvents([...payload.events]);
  return { ...payload, events, summary: { ...payload.summary, keyEventCount: events.length } };
}

function removeMatchedSignals(payload: AnalysisPayload) {
  const catalysts = payload.events.filter((event) => event.sourceKind !== "SIGNAL");
  const events = deduplicateRankedEvents(
    payload.events.filter(
      (event) =>
        event.sourceKind !== "SIGNAL" ||
        catalysts.every((catalyst) => dayDistance(catalyst.date, event.date) > MATCHED_CATALYST_WINDOW_DAYS),
    ),
  );
  return { ...payload, events, summary: { ...payload.summary, keyEventCount: events.length } };
}

export { normalizeTicker };

export async function analyzeTicker(input: string, newsWindowCount: NewsWindowCount = DEFAULT_NEWS_WINDOW_COUNT): Promise<AnalysisPayload> {
  installProviderFetchPolicy();
  const raw = withDeduplicatedEvents(await runAnalysis(input));
  const withNews = withDeduplicatedEvents(await addHistoricalNews(raw, newsWindowCount));
  const withOverlays = await addEventOverlays(withNews);
  return enrichEventImpacts(removeMatchedSignals(withOverlays));
}
