import type { StockOption } from "../types";

export const MEGA_CAP_STOCKS: StockOption[] = [
  { ticker: "NVDA", name: "NVIDIA", sector: "Technology", sectorEtf: "XLK" },
  { ticker: "AAPL", name: "Apple", sector: "Technology", sectorEtf: "XLK" },
  { ticker: "GOOGL", name: "Alphabet", sector: "Communication", sectorEtf: "XLC" },
  { ticker: "MSFT", name: "Microsoft", sector: "Technology", sectorEtf: "XLK" },
  { ticker: "AVGO", name: "Broadcom", sector: "Technology", sectorEtf: "XLK" },
  { ticker: "META", name: "Meta Platforms", sector: "Communication", sectorEtf: "XLC" },
  { ticker: "AMD", name: "AMD", sector: "Technology", sectorEtf: "XLK" },
  { ticker: "MU", name: "Micron", sector: "Technology", sectorEtf: "XLK" },
  { ticker: "ORCL", name: "Oracle", sector: "Technology", sectorEtf: "XLK" },
  { ticker: "AMZN", name: "Amazon", sector: "Consumer discretionary", sectorEtf: "XLY" },
  { ticker: "TSLA", name: "Tesla", sector: "Consumer discretionary", sectorEtf: "XLY" },
  { ticker: "WMT", name: "Walmart", sector: "Consumer staples", sectorEtf: "XLP" },
  { ticker: "COST", name: "Costco", sector: "Consumer staples", sectorEtf: "XLP" },
  { ticker: "LLY", name: "Eli Lilly", sector: "Health care", sectorEtf: "XLV" },
  { ticker: "JNJ", name: "Johnson & Johnson", sector: "Health care", sectorEtf: "XLV" },
  { ticker: "BRK-B", name: "Berkshire Hathaway", sector: "Financials", sectorEtf: "XLF" },
  { ticker: "JPM", name: "JPMorgan Chase", sector: "Financials", sectorEtf: "XLF" },
  { ticker: "V", name: "Visa", sector: "Financials", sectorEtf: "XLF" },
  { ticker: "MA", name: "Mastercard", sector: "Financials", sectorEtf: "XLF" },
  { ticker: "XOM", name: "Exxon Mobil", sector: "Energy", sectorEtf: "XLE" },
];

export function getConfiguredStock(ticker: string) {
  return MEGA_CAP_STOCKS.find((stock) => stock.ticker === ticker);
}
