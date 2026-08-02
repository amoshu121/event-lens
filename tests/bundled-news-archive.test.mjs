import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const QUICK_PICKS = ["AAPL", "NVDA", "MSFT", "TSLA", "JPM"];

test("bundles multi-date historical news for every quick pick", async () => {
  const source = await readFile(new URL("../app/lib/historical-news-archive.ts", import.meta.url), "utf8");
  const marker = "export const HISTORICAL_NEWS_ARCHIVE: Record<string, ArchivedHeadline[]> = ";
  const archive = JSON.parse(source.slice(source.indexOf(marker) + marker.length).replace(/;\s*$/, ""));

  for (const ticker of QUICK_PICKS) {
    const items = archive[ticker] || [];
    const dates = [...new Set(items.map((item) => item.date))].sort();
    const spanDays = (new Date(dates.at(-1)) - new Date(dates[0])) / 86_400_000;
    assert.ok(items.length >= 6, `${ticker} should have at least six archived headlines`);
    assert.ok(dates.length >= 4, `${ticker} should cover at least four distinct dates`);
    assert.ok(spanDays >= 120, `${ticker} should span at least four months`);
  }
});

test("delegates all runtime news work to the resilient historical provider", async () => {
  const engine = await readFile(new URL("../app/lib/analysis-engine.ts", import.meta.url), "utf8");
  const historical = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");
  const provider = historical.slice(historical.indexOf("async function provider"), historical.indexOf("function companyTokens"));
  const finnhubStep = provider.indexOf("finnhubHistory(ticker, windows)");
  const archiveStep = provider.indexOf("HISTORICAL_NEWS_ARCHIVE[ticker]");

  assert.doesNotMatch(engine, /news\.google\.com|fetchNews\(/);
  assert.match(historical, /Built-in historical archive - Google News sources/);
  assert.ok(finnhubStep >= 0);
  assert.ok(archiveStep > finnhubStep);
});
