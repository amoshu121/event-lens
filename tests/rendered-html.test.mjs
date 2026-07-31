import assert from "node:assert/strict";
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
  assert.doesNotMatch(html, /EVENT TAPE|MEGA-CAP 20 UNIVERSE|Your site is taking shape|react-loading-skeleton|codex-preview/i);
});

test("keeps the research boundary visible", async () => {
  const response = await render();
  const html = await response.text();
  assert.match(html, /no causal claims/i);
  assert.match(html, /not investment advice/i);
});
