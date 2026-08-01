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

test("uses the archive before runtime news providers for quick picks", async () => {
  const engine = await readFile(new URL("../app/lib/analysis-engine.ts", import.meta.url), "utf8");
  const historical = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");

  assert.match(engine, /HISTORICAL_NEWS_ARCHIVE\[ticker\]\?\.length \? Promise\.resolve\(\[\]\) : fetchNews/);
  assert.match(historical, /Built-in historical archive - Google News sources/);
  assert.match(historical, /if \(hasHistoricalCoverage\(archived\)\)/);
});
