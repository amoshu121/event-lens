export type SourceKind = "SEC" | "NEWS" | "MACRO" | "SIGNAL";

export type StockOption = {
  ticker: string;
  name: string;
  sector: string;
  sectorEtf: string;
};

export type TickerSuggestion = {
  ticker: string;
  name: string;
};

export type PricePoint = {
  date: string;
  close: number;
  volume: number;
};

export type EventImpact = {
  marketDate: string | null;
  priceOnEvent: number | null;
  stockDay1Pct: number | null;
  abnormalDay1Pct: number | null;
  abnormalDay3Pct: number | null;
  sectorAbnormalDay1Pct: number | null;
  volumeMultiple: number | null;
};

export type EventItem = {
  id: string;
  rank: number;
  date: string;
  title: string;
  summary: string;
  category: string;
  sourceKind: SourceKind;
  source: string;
  url: string;
  form?: string;
  score: number;
  impact: EventImpact;
};

export type SourceStatus = {
  status: "live" | "unavailable" | "not-applicable";
  label: string;
  records: number;
};

export type AnalysisPayload = {
  ticker: string;
  companyName: string;
  exchange: string;
  currency: string;
  sector: string;
  sectorEtf: string;
  period: { from: string; to: string; label: string };
  summary: {
    latestPrice: number;
    oneYearReturnPct: number;
    maxDrawdownPct: number;
    keyEventCount: number;
  };
  prices: PricePoint[];
  events: EventItem[];
  sources: {
    price: SourceStatus;
    sec: SourceStatus;
    news: SourceStatus;
  };
  warnings: string[];
  methodology: {
    benchmark: string;
    eventWindow: string;
    ranking: string;
  };
  generatedAt: string;
};
