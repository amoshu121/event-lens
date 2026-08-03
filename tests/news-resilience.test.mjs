import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("keeps fresh and stale historical coverage during provider outages", async () => {
  const news = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");

  assert.match(news, /FRESH_CACHE_TTL_MS = 6 \* 60 \* 60 \* 1000/);
  assert.match(news, /STALE_CACHE_TTL_MS = 30 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(news, /edgeNewsCache\(\)\?\.put/);
  assert.match(news, /readCachedNews\(ticker, targetCount, true\)/);
  assert.match(news, /newsCacheKey\(ticker, targetCount\)/);
  assert.match(news, /Finnhub Company News - cached historical coverage/);
  assert.match(news, /if \(staleCached && hasHistoricalCoverage\(staleCached\.items\)\) return staleCached/);
});

test("uses Finnhub company news around each significant price window", async () => {
  const news = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");

  assert.match(news, /process\.env\.FINNHUB_API_KEY\?\.trim\(\)/);
  assert.match(news, /https:\/\/finnhub\.io\/api\/v1\/company-news/);
  assert.match(news, /new URLSearchParams\(\{ symbol: ticker, from: window\.start, to: window\.end, token \}\)/);
  assert.match(news, /if \(index > 0\) await delay\(1_050\)/);
  assert.match(news, /await delay\(1_500\)/);
  assert.match(news, /hasHistoricalCoverage\(matched\)/);
  assert.match(news, /hasPriceWindowCoverage\(matched, targetCount\)/);
  assert.match(news, /headlineMatchesCompany\(ticker, name, headline\)/);
});

test("uses Finnhub, then one bounded Google request, then recent-only Yahoo", async () => {
  const news = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");
  const provider = news.slice(news.indexOf("async function provider"), news.indexOf("function companyTokens"));
  const primaryStep = provider.indexOf("finnhubHistory(ticker, windows)");
  const googleStep = provider.indexOf("googleHistory(ticker, name, windows)");
  const recentStep = provider.indexOf("yahooRecent(ticker)");

  assert.ok(primaryStep >= 0);
  assert.ok(googleStep > primaryStep);
  assert.ok(recentStep > googleStep);
  assert.doesNotMatch(news, /feed2json\.org/);
  assert.match(news, /Google News RSS - historical fallback/);
  assert.match(news, /Yahoo Finance RSS - recent fallback/);
});

test("makes the number of price windows user configurable end to end", async () => {
  const options = await readFile(new URL("../app/lib/news-window-options.ts", import.meta.url), "utf8");
  const dashboard = await readFile(new URL("../app/StockEventDashboardV2.tsx", import.meta.url), "utf8");
  const route = await readFile(new URL("../app/api/analyze/route.ts", import.meta.url), "utf8");
  const analysis = await readFile(new URL("../app/lib/analysis.ts", import.meta.url), "utf8");
  const news = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");

  assert.match(options, /NEWS_WINDOW_OPTIONS = \[4, 6, 8, 10, 12\]/);
  assert.match(options, /DEFAULT_NEWS_WINDOW_COUNT[^=]*= 8/);
  assert.match(dashboard, /PRICE WINDOWS FOR NEWS SEARCH/);
  assert.match(dashboard, /newsWindows=\$\{newsWindowCount\}/);
  assert.match(dashboard, /newsDisplayLimit = Math\.max\(DEFAULT_NEWS_WINDOW_COUNT, newsWindowCount\)/);
  assert.match(news, /selectionLimit = Math\.max\(MIN_NEWS_ITEMS, targetCount\)/);
  assert.match(route, /normalizeNewsWindowCount\(url\.searchParams\.get\("newsWindows"\)\)/);
  assert.match(analysis, /addHistoricalNews\(raw, newsWindowCount\)/);
});

test("spreads selected news across price windows and limits each date to one story", async () => {
  const news = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");

  assert.match(news, /MAX_NEWS_PER_WINDOW = 2/);
  assert.match(news, /const buckets = windows\.map/);
  assert.match(news, /for \(const windowIndex of windowOrder\)/);
  assert.match(news, /while \(selected\.length < selectionLimit\)/);
  assert.match(news, /!dates\.has\(item\.date\)/);
  assert.match(news, /dates\.add\(match\.date\)/);
  assert.doesNotMatch(news, /perDay\.get\(item\.date\).*>= 2/);
});

test("documents the server-only Finnhub variable without a real credential", async () => {
  const example = await readFile(new URL("../.env.example", import.meta.url), "utf8");
  const ignore = await readFile(new URL("../.gitignore", import.meta.url), "utf8");

  assert.match(example, /^FINNHUB_API_KEY=\s*$/m);
  assert.match(ignore, /!\.env\.example/);
});
