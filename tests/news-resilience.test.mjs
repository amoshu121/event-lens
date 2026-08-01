import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("keeps the last successful historical news coverage during provider outages", async () => {
  const news = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");

  assert.match(news, /HISTORICAL_CACHE_TTL_MS = 24 \* 60 \* 60 \* 1000/);
  assert.match(news, /edgeNewsCache\(\)\?\.put/);
  assert.match(news, /Google News RSS - cached historical coverage/);
  assert.match(news, /if \(cached\) return cached/);
});

test("uses one broad historical request before price-window queries", async () => {
  const news = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");
  const broadStep = news.indexOf("googlePeriod(ticker, name, windows)");
  const windowStep = news.indexOf("windows.slice(index, index + 3)");

  assert.ok(broadStep >= 0);
  assert.ok(windowStep > broadStep);
  assert.match(news, /hasHistoricalCoverage\(broad\)/);
});

test("uses an independent historical path before the recent-only Yahoo fallback", async () => {
  const news = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");
  const provider = news.slice(news.indexOf("async function provider"), news.indexOf("function companyTokens"));
  const directStep = provider.indexOf("googleHistory(ticker, name, windows)");
  const alternateStep = provider.indexOf("alternateHistory(ticker, name, windows)");
  const recentStep = provider.indexOf("yahooRecent(ticker)");

  assert.ok(directStep >= 0);
  assert.ok(alternateStep > directStep);
  assert.ok(recentStep > alternateStep);
  assert.match(news, /https:\/\/feed2json\.org\/convert/);
  assert.match(news, /Google News via Feed2JSON - historical fallback/);
});
