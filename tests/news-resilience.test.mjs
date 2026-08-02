import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("keeps fresh and stale historical coverage during provider outages", async () => {
  const news = await readFile(new URL("../app/lib/historical-news.ts", import.meta.url), "utf8");

  assert.match(news, /FRESH_CACHE_TTL_MS = 6 \* 60 \* 60 \* 1000/);
  assert.match(news, /STALE_CACHE_TTL_MS = 30 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(news, /edgeNewsCache\(\)\?\.put/);
  assert.match(news, /readCachedNews\(ticker, true\)/);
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
  assert.match(news, /hasPriceWindowCoverage\(matched\)/);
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

test("documents the server-only Finnhub variable without a real credential", async () => {
  const example = await readFile(new URL("../.env.example", import.meta.url), "utf8");
  const ignore = await readFile(new URL("../.gitignore", import.meta.url), "utf8");

  assert.match(example, /^FINNHUB_API_KEY=\s*$/m);
  assert.match(ignore, /!\.env\.example/);
});
