import { MEGA_CAP_STOCKS } from "./config";
import type { TickerSuggestion } from "../types";

type SecTickerRow = { cik_str: number; ticker: string; title: string };
let tickerCache: { expiresAt: number; rows: TickerSuggestion[] } | null = null;
const preferredOrder = new Map(MEGA_CAP_STOCKS.map((stock, index) => [stock.ticker, index]));

async function getTickerRows() {
  if (tickerCache && tickerCache.expiresAt > Date.now()) return tickerCache.rows;
  try {
    const response = await fetch("https://www.sec.gov/files/company_tickers.json", {
      headers: { Accept: "application/json", "User-Agent": "Stock Event Lens interview project contact: interview-demo@example.com" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`SEC search returned ${response.status}`);
    const data = (await response.json()) as Record<string, SecTickerRow>;
    const rows = Object.values(data).map((row) => ({ ticker: row.ticker.toUpperCase(), name: row.title }));
    tickerCache = { expiresAt: Date.now() + 24 * 60 * 60 * 1000, rows };
    return rows;
  } catch {
    return MEGA_CAP_STOCKS.map((stock) => ({ ticker: stock.ticker, name: stock.name }));
  }
}

export async function searchTickers(input: string) {
  const query = input.trim().toUpperCase().replace(".", "-");
  if (!query) return [];
  const rows = await getTickerRows();
  const score = (row: TickerSuggestion) => {
    if (row.ticker === query) return 0;
    if (preferredOrder.has(row.ticker) && row.ticker.startsWith(query)) return 10 + (preferredOrder.get(row.ticker) || 0);
    if (row.ticker.startsWith(query)) return 100;
    if (preferredOrder.has(row.ticker) && row.name.toUpperCase().includes(query)) return 150 + (preferredOrder.get(row.ticker) || 0);
    if (row.name.toUpperCase().startsWith(query)) return 200;
    if (row.ticker.includes(query)) return 300;
    return 400;
  };
  return rows
    .filter((row) => row.ticker.includes(query) || row.name.toUpperCase().includes(query))
    .sort((left, right) => score(left) - score(right) || left.ticker.localeCompare(right.ticker))
    .slice(0, 8);
}
