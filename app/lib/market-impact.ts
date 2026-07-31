import type { AnalysisPayload, EventImpact, PricePoint } from "../types";

type YahooResult = {
  timestamp?: number[];
  indicators?: { quote?: Array<{ close?: Array<number | null>; volume?: Array<number | null> }> };
};

const benchmarkCache = new Map<string, { expiresAt: number; prices: PricePoint[] }>();

function round(value: number, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

async function fetchBenchmark(ticker: string) {
  const cached = benchmarkCache.get(ticker);
  if (cached && cached.expiresAt > Date.now()) return cached.prices;
  const response = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=2y&interval=1d&events=div%2Csplits`,
    { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(18_000) },
  );
  if (!response.ok) throw new Error(`${ticker} benchmark returned ${response.status}`);
  const data = (await response.json()) as { chart?: { result?: YahooResult[] } };
  const result = data.chart?.result?.[0];
  const quote = result?.indicators?.quote?.[0];
  if (!result?.timestamp || !quote) throw new Error(`No benchmark prices for ${ticker}`);
  const prices = result.timestamp
    .map((stamp, index) => ({
      date: new Date(stamp * 1000).toISOString().slice(0, 10),
      close: quote.close?.[index] ?? null,
      volume: quote.volume?.[index] ?? null,
    }))
    .filter((point): point is PricePoint => point.close !== null && point.volume !== null)
    .sort((left, right) => left.date.localeCompare(right.date));
  benchmarkCache.set(ticker, { expiresAt: Date.now() + 6 * 60 * 60 * 1000, prices });
  return prices;
}

function mapPrices(prices: PricePoint[]) {
  return new Map(prices.map((point) => [point.date, point]));
}

function completeImpact(
  stockPrices: PricePoint[],
  eventDate: string,
  spyMap: Map<string, PricePoint>,
  sectorMap: Map<string, PricePoint>,
  existing: EventImpact,
): EventImpact {
  const index = stockPrices.findIndex((point) => point.date >= eventDate);
  if (index < 1) return existing;
  const gap = Math.abs(new Date(stockPrices[index].date).getTime() - new Date(eventDate).getTime()) / 86_400_000;
  if (gap > 4) return existing;
  const current = stockPrices[index];
  const previous = stockPrices[index - 1];
  const endIndex = Math.min(stockPrices.length - 1, index + 2);
  const end = stockPrices[endIndex];
  const stockDay1 = current.close / previous.close - 1;
  const stockDay3 = end.close / previous.close - 1;
  const spyCurrent = spyMap.get(current.date);
  const spyPrevious = spyMap.get(previous.date);
  const spyEnd = spyMap.get(end.date);
  const sectorCurrent = sectorMap.get(current.date);
  const sectorPrevious = sectorMap.get(previous.date);
  if (!spyCurrent || !spyPrevious || !spyEnd || !sectorCurrent || !sectorPrevious) return existing;
  const spyDay1 = spyCurrent.close / spyPrevious.close - 1;
  const spyDay3 = spyEnd.close / spyPrevious.close - 1;
  const sectorDay1 = sectorCurrent.close / sectorPrevious.close - 1;
  const priorVolumes = stockPrices.slice(Math.max(0, index - 20), index).map((point) => point.volume).filter(Boolean);
  const averageVolume = priorVolumes.reduce((sum, value) => sum + value, 0) / Math.max(1, priorVolumes.length);
  return {
    marketDate: current.date,
    priceOnEvent: round(current.close),
    stockDay1Pct: round(stockDay1 * 100),
    abnormalDay1Pct: round((stockDay1 - spyDay1) * 100),
    abnormalDay3Pct: round((stockDay3 - spyDay3) * 100),
    sectorAbnormalDay1Pct: round((stockDay1 - sectorDay1) * 100),
    volumeMultiple: averageVolume ? round(current.volume / averageVolume) : existing.volumeMultiple,
  };
}

export async function enrichEventImpacts(payload: AnalysisPayload) {
  const spy = await fetchBenchmark("SPY");
  const sector = payload.sectorEtf === "SPY" ? spy : await fetchBenchmark(payload.sectorEtf).catch(() => spy);
  const spyMap = mapPrices(spy);
  const sectorMap = mapPrices(sector);
  const events = payload.events.map((event) => ({
    ...event,
    impact: completeImpact(payload.prices, event.date, spyMap, sectorMap, event.impact),
  }));
  return { ...payload, events };
}
