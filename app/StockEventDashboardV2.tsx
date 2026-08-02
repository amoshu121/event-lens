"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import InteractivePriceChart, { CHART_RANGES, type ChartRange } from "./components/InteractivePriceChart";
import {
  eventNarrative,
  eventWindowMetrics,
  fullDate,
  money,
  signed,
  sourceName,
  tone,
} from "./lib/client-utils";
import {
  DEFAULT_NEWS_WINDOW_COUNT,
  NEWS_WINDOW_OPTIONS,
  type NewsWindowCount,
} from "./lib/news-window-options";
import type { AnalysisPayload, EventItem, TickerSuggestion } from "./types";

const QUICK_PICKS = ["AAPL", "NVDA", "MSFT", "TSLA", "JPM"];
const ANALYSIS_API_VERSION = "2026-08-02-news-windows-v1";

function AnalysisMetric({ label, value, detail, valueTone = "" }: { label: string; value: string; detail: string; valueTone?: string }) {
  return <div className="v2-analysis-metric"><span>{label}</span><strong className={valueTone}>{value}</strong><p>{detail}</p></div>;
}

function LoadingState() {
  return (
    <section className="v2-loading" role="status">
      <p className="eyebrow">ASSEMBLING THE EVIDENCE</p>
      <h2>Aligning prices, events, and trading sessions...</h2>
      <div className="v2-loading-line"><span /></div>
      <p>Live public sources can take a few seconds on the first request.</p>
    </section>
  );
}

export default function StockEventDashboardV2() {
  const [query, setQuery] = useState("AAPL");
  const [activeTicker, setActiveTicker] = useState("AAPL");
  const [payload, setPayload] = useState<AnalysisPayload | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [suggestions, setSuggestions] = useState<TickerSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [chartRange, setChartRange] = useState<ChartRange>("1Y");
  const [newsWindowCount, setNewsWindowCount] = useState<NewsWindowCount>(DEFAULT_NEWS_WINDOW_COUNT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/analyze?ticker=${encodeURIComponent(activeTicker)}&newsWindows=${newsWindowCount}&clientVersion=${ANALYSIS_API_VERSION}`, {
      signal: controller.signal,
      cache: "no-store",
      headers: { "Cache-Control": "no-cache" },
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Analysis failed.");
        return body as AnalysisPayload;
      })
      .then((body) => {
        setPayload(body);
        const preferred = body.events.find((event) => event.sourceKind === "NEWS")
          || body.events.find((event) => event.sourceKind !== "SIGNAL")
          || body.events[0];
        setSelectedId(preferred?.id || "");
        setQuery(body.ticker);
      })
      .catch((requestError) => {
        if (requestError.name !== "AbortError") setError(requestError.message || "Analysis failed.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [activeTicker, newsWindowCount]);

  useEffect(() => {
    const cleaned = query.trim();
    if (!cleaned) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(cleaned)}`, { signal: controller.signal })
        .then((response) => response.json())
        .then((body) => setSuggestions(body.suggestions || []))
        .catch(() => setSuggestions([]));
    }, 180);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const selectedEvent = payload?.events.find((event) => event.id === selectedId) || payload?.events[0] || null;
  const news = useMemo(() => payload?.events.filter((event) => event.sourceKind === "NEWS") || [], [payload]);
  const filings = useMemo(() => payload?.events.filter((event) => event.sourceKind === "SEC") || [], [payload]);
  const windowMetrics = payload && selectedEvent
    ? eventWindowMetrics(payload.prices, selectedEvent)
    : { preFive: null, postFive: null };
  const newsDisplayLimit = Math.max(DEFAULT_NEWS_WINDOW_COUNT, newsWindowCount);

  function runTicker(ticker: string) {
    const normalized = ticker.trim().toUpperCase().replace(".", "-");
    if (!normalized) return;
    setQuery(normalized);
    setActiveTicker(normalized);
    setSuggestionsOpen(false);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    runTicker(query);
  }

  function chooseEvent(event: EventItem, scroll = false) {
    setSelectedId(event.id);
    if (scroll) {
      window.setTimeout(
        () => document.getElementById("impact-analysis")?.scrollIntoView({ behavior: "smooth", block: "start" }),
        40,
      );
    }
  }

  return (
    <main className="v2-main">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Event Lens home"><span className="brand-mark">E/L</span><span>EVENT LENS</span></a>
        <div className="header-meta"><span className="live-dot" />PUBLIC DATA · RESEARCH, NOT ADVICE</div>
      </header>

      <section className="v2-hero" id="top">
        <div>
          <p className="eyebrow">US EQUITY EVENT INTELLIGENCE</p>
          <h1>Click the move.<br /><em>Read the evidence.</em></h1>
          <p>One year of prices, official filings, public news, macro context, and clearly measured market response.</p>
        </div>
        <div className="v2-search-card">
          <form onSubmit={submit}>
            <label htmlFor="ticker-search">COMPANY NAME OR US TICKER</label>
            <div className="v2-search-row">
              <span>$</span>
              <input
                id="ticker-search"
                role="combobox"
                aria-expanded={suggestionsOpen && suggestions.length > 0}
                aria-controls="ticker-suggestions"
                aria-autocomplete="list"
                autoComplete="off"
                spellCheck={false}
                value={query}
                onFocus={() => setSuggestionsOpen(true)}
                onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 140)}
                onChange={(event) => { setQuery(event.target.value); setSuggestionsOpen(true); }}
                placeholder="AAPL or Apple"
              />
              <button type="submit" disabled={loading}>Analyze <b>→</b></button>
            </div>
            {suggestionsOpen && suggestions.length ? (
              <div className="v2-suggestions" id="ticker-suggestions" role="listbox">
                {suggestions.map((suggestion) => (
                  <button type="button" role="option" aria-selected="false" key={suggestion.ticker} onMouseDown={() => runTicker(suggestion.ticker)}>
                    <strong>{suggestion.ticker}</strong><span>{suggestion.name}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </form>
          <div className="v2-quick-picks"><span>QUICK PICKS</span>{QUICK_PICKS.map((ticker) => <button key={ticker} className={activeTicker === ticker ? "active" : ""} onClick={() => runTicker(ticker)}>{ticker}</button>)}</div>
          <label className="v4-news-window-control">
            <span>PRICE WINDOWS FOR NEWS SEARCH</span>
            <select value={newsWindowCount} disabled={loading} onChange={(event) => setNewsWindowCount(Number(event.target.value) as NewsWindowCount)}>
              {NEWS_WINDOW_OPTIONS.map((count) => (
                <option key={count} value={count}>{count} windows{count === DEFAULT_NEWS_WINDOW_COUNT ? " · balanced (default)" : count === 4 ? " · faster" : count === 12 ? " · broader" : ""}</option>
              ))}
            </select>
            <small>Splits the year into {newsWindowCount} sections and searches around one notable move in each. More windows may take longer.</small>
          </label>
          <p className="v2-input-note">Autocomplete uses the SEC issuer directory. You can still enter an exact Yahoo-compatible ticker if a company is not suggested.</p>
        </div>
      </section>

      {loading ? <LoadingState /> : null}
      {!loading && error ? (
        <section className="v2-error" role="alert"><p className="eyebrow">REQUEST INCOMPLETE</p><h2>We could not build this evidence trail.</h2><p>{error}</p><button onClick={() => runTicker(query)}>Try again</button></section>
      ) : null}

      {!loading && payload ? (
        <>
          <section className="v2-security-summary">
            <div className="v2-company"><span>{payload.ticker}</span><div><small>{payload.exchange} · {payload.currency}</small><h2>{payload.companyName}</h2><p>{payload.sector} · {payload.period.from} → {payload.period.to}</p></div></div>
            <div className="v2-top-stat"><span>LAST CLOSE</span><strong>{money(payload.summary.latestPrice, payload.currency)}</strong><small>{payload.period.to}</small></div>
            <div className="v2-top-stat"><span>1Y RETURN</span><strong className={tone(payload.summary.oneYearReturnPct)}>{signed(payload.summary.oneYearReturnPct)}</strong><small>first close → last close</small></div>
            <div className="v2-top-stat"><span>MAX DRAWDOWN</span><strong className="negative">{signed(payload.summary.maxDrawdownPct)}</strong><small>largest peak-to-trough decline</small></div>
          </section>

          <section className="v2-chart-panel">
            <div className="v2-section-heading v3-chart-heading">
              <div><p className="eyebrow">01 · PRICE × EVENT MAP</p><h2>Click any marker to inspect it</h2></div>
              <div className="v3-chart-tools">
                <div className="v3-range-controls" aria-label="Price chart time range">
                  {CHART_RANGES.map((range) => <button key={range} type="button" aria-pressed={chartRange === range} onClick={() => setChartRange(range)}>{range}</button>)}
                </div>
                <div className="v2-chart-legend" aria-label="Event marker legend">
                  <span className="v3-legend-item sec"><i />SEC</span>
                  <span className="v3-legend-item news"><i />NEWS</span>
                  <span className="v3-legend-item macro"><i />MACRO</span>
                  <span className="v3-legend-item signal"><i />UNMATCHED TURN</span>
                </div>
              </div>
            </div>
            <InteractivePriceChart
              allPrices={payload.prices}
              events={payload.events}
              selectedId={selectedEvent?.id || ""}
              onSelect={(event) => chooseEvent(event)}
              currency={payload.currency}
              range={chartRange}
            />
            {selectedEvent ? (
              <div className="v2-selected-dock">
                <div className={`v2-dock-rank ${selectedEvent.sourceKind.toLowerCase()}`}><small>SELECTED</small><strong>{selectedEvent.rank.toString().padStart(2, "0")}</strong></div>
                <div className="v2-dock-copy">
                  <div><span>{sourceName(selectedEvent)}</span><span>{selectedEvent.category}</span><span>{fullDate(selectedEvent.date)}</span></div>
                  <h3>{selectedEvent.title}</h3>
                  <p>{selectedEvent.summary}</p>
                  {selectedEvent.url ? <a href={selectedEvent.url} target="_blank" rel="noreferrer">Open original evidence →</a> : <span className="v2-no-source">No external catalyst matched</span>}
                </div>
                <div className="v2-dock-reaction">
                  <span>FIRST SESSION</span><strong className={tone(selectedEvent.impact.stockDay1Pct)}>{signed(selectedEvent.impact.stockDay1Pct)}</strong>
                  <small>{selectedEvent.impact.marketDate ? `Aligned to ${fullDate(selectedEvent.impact.marketDate)}` : "No aligned session"}</small>
                  <button onClick={() => document.getElementById("impact-analysis")?.scrollIntoView({ behavior: "smooth" })}>See full impact analysis →</button>
                </div>
              </div>
            ) : null}
          </section>

          {selectedEvent ? (
            <section className="v2-impact" id="impact-analysis">
              <div className="v2-impact-intro">
                <p className="eyebrow">02 · SELECTED EVENT ANALYSIS</p>
                <span className={`v2-source-chip ${selectedEvent.sourceKind.toLowerCase()}`}>{sourceName(selectedEvent)}</span>
                <h2>What happened—and what the price did next</h2>
                <p className="v2-narrative">{eventNarrative(selectedEvent, windowMetrics)}</p>
                <div className="v2-analysis-boundary">
                  <strong>Interpretation boundary</strong>
                  <span>
                    {selectedEvent.sourceKind === "SIGNAL"
                      ? "Unmatched turns are price-derived signals without a nearby high-confidence company catalyst. They do not claim a cause."
                      : selectedEvent.sourceKind === "MACRO"
                        ? "Macro markers provide market context. They do not imply that the release caused this stock move."
                        : "Returns are aligned observations. They do not isolate the event from every simultaneous company, sector, or macro influence."}
                  </span>
                </div>
              </div>
              <div className="v2-metric-grid">
                <AnalysisMetric label="EVENT CLOSE" value={money(selectedEvent.impact.priceOnEvent, payload.currency)} detail="Closing price on the first trading session on or after the event date." />
                <AnalysisMetric label="T+1 STOCK RETURN" value={signed(selectedEvent.impact.stockDay1Pct)} valueTone={tone(selectedEvent.impact.stockDay1Pct)} detail="First aligned session close versus the prior trading session close." />
                <AnalysisMetric label="T+1 VS SPY" value={signed(selectedEvent.impact.abnormalDay1Pct)} valueTone={tone(selectedEvent.impact.abnormalDay1Pct)} detail="Stock T+1 return minus SPY return. Positive means the stock outperformed the broad market." />
                <AnalysisMetric label="T+3 VS SPY" value={signed(selectedEvent.impact.abnormalDay3Pct)} valueTone={tone(selectedEvent.impact.abnormalDay3Pct)} detail="Cumulative three-session stock return minus SPY over the same sessions." />
                <AnalysisMetric label={`T+1 VS ${payload.sectorEtf}`} value={signed(selectedEvent.impact.sectorAbnormalDay1Pct)} valueTone={tone(selectedEvent.impact.sectorAbnormalDay1Pct)} detail={`First-session stock return minus the ${payload.sectorEtf} sector ETF return.`} />
                <AnalysisMetric label="VOLUME SURPRISE" value={selectedEvent.impact.volumeMultiple === null ? "Not available" : `${selectedEvent.impact.volumeMultiple.toFixed(2)}×`} detail="Event-session volume divided by average volume over the prior 20 sessions." />
                <AnalysisMetric label="PRE-EVENT 5D MOVE" value={signed(windowMetrics.preFive)} valueTone={tone(windowMetrics.preFive)} detail="Raw stock move across the five sessions before the aligned event session." />
                <AnalysisMetric label="POST-EVENT 5D MOVE" value={signed(windowMetrics.postFive)} valueTone={tone(windowMetrics.postFive)} detail="Raw stock move from the pre-event close through five aligned sessions." />
                <AnalysisMetric label="MATERIALITY SCORE" value={selectedEvent.score.toFixed(1)} detail="Relative ranking index combining source weight, price response, persistence, and volume—not a probability." />
              </div>
            </section>
          ) : null}

          <section className="v2-newsroom">
            <div className="v2-section-heading">
              <div><p className="eyebrow">03 · NEWS EVIDENCE</p><h2>Headlines worth opening</h2><p>Headlines are sampled across the full year around significant price moves. No more than two are retained for the same date; select one to measure its market response above.</p></div>
              <span>{news.length} ranked stories</span>
            </div>
            <div className="v2-news-grid">
              {news.length ? news.slice(0, newsDisplayLimit).map((event) => (
                <article key={event.id} className={event.id === selectedId ? "selected" : ""}>
                  <div className="v2-news-meta"><span>{event.source}</span><time>{fullDate(event.date)}</time></div>
                  <span className="v2-category">{event.category}</span>
                  <h3>{event.title}</h3>
                  <p>{event.summary}</p>
                  <div><button onClick={() => chooseEvent(event, true)}>Analyze this event</button><a href={event.url} target="_blank" rel="noreferrer">Read source →</a></div>
                </article>
              )) : <p className="v2-empty">No news items reached the current materiality threshold.</p>}
            </div>
          </section>

          <section className="v2-secondary-evidence">
            <div className="v2-filings">
              <div className="v2-section-heading"><div><p className="eyebrow">04 · OFFICIAL DISCLOSURES</p><h2>SEC filings</h2></div><span>{filings.length}</span></div>
              <div className="v2-filing-list">
                {filings.slice(0, 7).map((event) => <div key={event.id} className={event.id === selectedId ? "selected" : ""}><time>{event.date}</time><span>{event.form || event.category}</span><button onClick={() => chooseEvent(event, true)}>{event.title}</button><a href={event.url} target="_blank" rel="noreferrer">→</a></div>)}
              </div>
            </div>
          </section>

          <section className="v2-provenance">
            <div><p className="eyebrow">METHOD & PROVENANCE</p><h2>Inspectable by design.</h2><p>{payload.methodology.benchmark} {payload.methodology.eventWindow}</p></div>
            <div>{Object.values(payload.sources).map((source) => <div key={source.label}><span className={source.status} /><strong>{source.label}</strong><small>{source.status === "live" ? `${source.records} records` : source.status}</small></div>)}</div>
          </section>
        </>
      ) : null}

      <footer><span>EVENT LENS / INTERVIEW PROTOTYPE</span><p>Public information, transparent heuristics, no causal claims. For research demonstration only—not investment advice.</p></footer>
    </main>
  );
}
