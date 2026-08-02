import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render(path = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the redesigned Event Lens product shell", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);
  const html = await response.text();
  assert.match(html, /<title>Event Lens .* Stock Price &amp; Event Intelligence<\/title>/i);
  assert.match(html, /Click the move/);
  assert.match(html, /COMPANY NAME OR US TICKER/);
  assert.match(html, /PRICE WINDOWS FOR NEWS SEARCH/);
  assert.match(html, /option value="8" selected/);
  assert.doesNotMatch(html, /EVENT TAPE|MEGA-CAP 20 UNIVERSE|Your site is taking shape|react-loading-skeleton|codex-preview/i);
  assert.doesNotMatch(html, /Autocomplete uses the SEC issuer directory/);
});

test("keeps the research boundary visible", async () => {
  const response = await render();
  const html = await response.text();
  assert.match(html, /no causal claims/i);
  assert.match(html, /not investment advice/i);
});

test("prevents stale analysis responses from crossing deployments", async () => {
  const route = await readFile(new URL("../app/api/analyze/route.ts", import.meta.url), "utf8");
  const dashboard = await readFile(new URL("../app/StockEventDashboardV2.tsx", import.meta.url), "utf8");
  assert.match(route, /private, no-store, no-cache/);
  assert.match(route, /CDN-Cache-Control.*no-store/);
  assert.doesNotMatch(route, /stale-while-revalidate/);
  assert.match(dashboard, /clientVersion=/);
  assert.match(dashboard, /cache: "no-store"/);
});

test("uses intentional middle-dot separators instead of mojibake", async () => {
  const engine = await readFile(new URL("../app/lib/analysis-engine.ts", import.meta.url), "utf8");

  assert.doesNotMatch(engine, /路/);
  assert.match(engine, /itemLabels\.join\(" · "\)/);
  assert.match(engine, /label: "1 year · daily"/);
});
