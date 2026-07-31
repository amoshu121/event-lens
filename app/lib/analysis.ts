import { analyzeTicker as runAnalysis, normalizeTicker } from "./analysis-engine";
import type { AnalysisPayload, EventItem } from "../types";

const nativeFetch = globalThis.fetch.bind(globalThis);
let installed = false;

function installProviderFetchPolicy() {
  if (installed) return;
  installed = true;

  const providerAwareFetch: typeof fetch = async (input, init) => {
    const originalUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const host = new URL(originalUrl).hostname;

    if (host === "www.sec.gov" || host === "data.sec.gov") {
      const secHeaders = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
      secHeaders.set("Accept", "application/json,text/plain,*/*");
      secHeaders.set("User-Agent", "Stock Event Lens interview project contact: interview-demo@example.com");
      return nativeFetch(input, { ...init, headers: secHeaders });
    }

    if (!host.endsWith("finance.yahoo.com")) return nativeFetch(input, init);

    const yahooHeaders = new Headers(init?.headers || (input instanceof Request ? input.headers : undefined));
    yahooHeaders.set("Accept", "application/json,text/plain,*/*");
    yahooHeaders.set("User-Agent", "Mozilla/5.0 (compatible; StockEventLens/1.0; public research prototype)");
    const primaryUrl = originalUrl.replace("query1.finance.yahoo.com", "query2.finance.yahoo.com");
    const primary = await nativeFetch(primaryUrl, { ...init, headers: yahooHeaders });
    if (primary.status !== 429 || primaryUrl === originalUrl) return primary;
    return nativeFetch(originalUrl, { ...init, headers: yahooHeaders });
  };

  Object.defineProperty(globalThis, "fetch", {
    value: providerAwareFetch,
    configurable: true,
    writable: true,
  });
}

function dayDistance(left: string, right: string) {
  return Math.abs(new Date(left).getTime() - new Date(right).getTime()) / 86_400_000;
}

function deduplicateRankedEvents(events: EventItem[]) {
  const unique: EventItem[] = [];
  for (const event of events) {
    const duplicatesMaterialEvent = unique.some(
      (kept) =>
        kept.sourceKind === event.sourceKind &&
        kept.category === event.category &&
        dayDistance(kept.date, event.date) <= 1,
    );
    if (!duplicatesMaterialEvent) unique.push(event);
  }
  return unique.map((event, index) => ({ ...event, rank: index + 1 }));
}

export { normalizeTicker };

export async function analyzeTicker(input: string): Promise<AnalysisPayload> {
  installProviderFetchPolicy();
  const payload = await runAnalysis(input);
  const events = deduplicateRankedEvents(payload.events);
  return {
    ...payload,
    events,
    summary: { ...payload.summary, keyEventCount: events.length },
  };
}
