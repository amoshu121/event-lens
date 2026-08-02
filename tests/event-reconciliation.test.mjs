import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("matches catalysts before generating unmatched turning-point signals", async () => {
  const analysis = await readFile(new URL("../app/lib/analysis.ts", import.meta.url), "utf8");
  const newsStep = analysis.indexOf("addHistoricalNews(raw, newsWindowCount)");
  const overlayStep = analysis.indexOf("addEventOverlays(withNews)");

  assert.ok(newsStep >= 0, "historical news should be added to the raw event set");
  assert.ok(overlayStep > newsStep, "news matching should finish before unmatched overlays are generated");
  assert.match(analysis, /MATCHED_CATALYST_WINDOW_DAYS = 3/);
  assert.match(analysis, /removeMatchedSignals\(withOverlays\)/);
  assert.match(analysis, /event\.sourceKind !== "SIGNAL"/);
});
