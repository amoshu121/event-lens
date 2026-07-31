"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { AnalysisPayload, EventItem, PricePoint, TickerSuggestion } from "./types";

const QUICK_PICKS = ["AAPL", "NVDA", "MSFT", "TSLA", "JPM"];

function signed(value: number | null, digits = 2) {
  if (value === null || Number.isNaN(value)) return "Not available";
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

function money(value: number | null, currency: string) {
  if (value === null) return "Not available";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `$${value.toFixed(2)}`;
  }
}

function fullDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

function monthDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

function tone(value: number | null) {
  if (value === null || Math.abs(value) < 0.25) return "neutral";
  return value > 0 ? "positive" : "negative";
}

function sourceName(event: EventItem) {
  return ({ SEC: "Official filing", NEWS: "Company news", MACRO: "Macro context", SIGNAL: "Price signal" } as const)[event.sourceKind];
}

function selectChartEvents(events: EventItem[]) {
  const quotas = { SEC: 5, NEWS: 5, MACRO: 4, SIGNAL: 5 };
  const selected: EventItem[] = [];
  for (const kind of Object.keys(quotas) as Array<keyof typeof quotas>) {
    selected.push(...events.filter((event) => event.sourceKind === kind).slice(0, quotas[kind]));
  }
  const perDate = new Map<string, EventItem>();
  for (const event of selected.sort((left, right) => right.score - left.score)) {
    if (!perDate.has(event.date)) perDate.set(event.date, event);
  }
  return [...perDate.values()].sort((left, right) => left.date.localeCompare(right.date));
}

function PriceEventChart({
  prices,
  events,
  selectedId,
  onSelect,
  currency,
}: {
  prices: PricePoint[];
  events: EventItem[];
  selectedId: string;
  onSelect: (event: EventItem) => void;
  currency: string;
}) {
  const width = 1180;
  const height = 470;
  const left = 78;
  const right = 34;
  const top = 34;
  const bottom = 54;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const closes = prices.map((point) => point.close);
  const rawMin = Math.min(...closes);
  const rawMax = Math.max(...closes);
  const padding = Math.max(1, (rawMax - rawMin) * 0.1);
  const min = rawMin - padding;
  const max = rawMax + padding;
  const xFor = (index: number) => left + (index / Math.max(1, prices.length - 1)) * plotWidth;
  const yFor = (value: number) => top + ((max - value) / Math.max(1, max - min)) * plotHeight;
  const line = prices.map((point, index) => `${index ? "L" : "M"}${xFor(index).toFixed(1)},${yFor(point.close).toFixed(1)}`).join(" ");
  const area = `${line} L${xFor(prices.length - 1).toFixed(1)},${top + plotHeight} L${left},${top + plotHeight} Z`;
  const yTicks = Array.from({ length: 5 }, (_, index) => min + ((max - min) * index) / 4).reverse();
  const xTicks = Array.from({ length: 6 }, (_, index) => Math.round(((prices.length - 1) * index) / 5));
  const markers = selectChartEvents(events).flatMap((event) => {
    const index = prices.findIndex((point) => point.date >= event.date);
    if (index < 0) return [];
    return [{ event, index, x: xFor(index), y: yFor(prices[index].close) }];
  });

  return (
    <div className="v2-chart-scroll">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="One year price chart with clickable filing, news, macro, and turning-point markers">
        {yTicks.map((value) => {
          const y = yFor(value);
          return <g key={value}><line className="v2-grid-line" x1={left} x2={width - right} y1={y} y2={y} /><text className="v2-axis" x={left - 12} y={y + 4} textAnchor="end">{money(value, currency)}</text></g>;
        })}
        {xTicks.map((index) => <text className="v2-axis" key={prices[index].date} x={xFor(index)} y={height - 17} textAnchor="middle">{monthDate(prices[index].date)}</text>)}
        <path className="v2-price-area" d={area} />
        <path className="v2-price-line" d={line} />
        {markers.map(({ event, x, y }) => (
          <g
            className={`v2-marker v2-marker-${event.sourceKind.toLowerCase()} ${event.id === selectedId ? "selected" : ""}`}
            key={event.id}
            onClick={() => onSelect(event)}
            onKeyDown={(keyboardEvent) => {
              if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") onSelect(event);
            }}
            tabIndex={0}
            role="button"
            aria-label={`${sourceName(event)} on ${fullDate(event.date)}: ${event.title}`}
          >
            <line x1={x} x2={x} y1={top} y2={top + plotHeight} />
            <circle cx={x} cy={y} r={event.id === selectedId ? 13 : 10} />
            <text x={x} y={y + 4} textAnchor="middle">{event.rank}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

type WindowMetrics = { preFive: number | null; postFive: number | null };

function eventWindowMetrics(prices: PricePoint[], event: EventItem): WindowMetrics {
  const date = event.impact.marketDate || event.date;
  const index = prices.findIndex((point) => point.date >= date);
  if (index < 1) return { preFive: null, postFive: null };
  const priorIndex = index - 1;
  const preIndex = Math.max(0, priorIndex - 5);
  const postIndex = Math.min(prices.length - 1, index + 4);
  return {
    preFive: prices[priorIndex].close / prices[preIndex].close * 100 - 100,
    postFive: prices[postIndex].close / prices[priorIndex].close * 100 - 100,
  };
}

function eventNarrative(event: EventItem, window: WindowMetrics) {
  if (event.sourceKind === "SIGNAL") {
    return `${event.summary} It is intentionally marked as an unexplained price signal: a prompt for further research, not a claimed catalyst.`;
  }
  const move = event.impact.stockDay1Pct;
  const abnormal = event.impact.abnormalDay1Pct;
  const volume = event.impact.volumeMultiple;
  const moveText = move === null ? "A same-session price return is not available" : `The stock ${move >= 0 ? "rose" : "fell"} ${Math.abs(move).toFixed(2)}% in the first aligned trading session`;
  const relativeText = abnormal === null
    ? "A market-adjusted comparison is not calculated for this overlay"
    : `and ${abnormal >= 0 ? "outperformed" : "underperformed"} SPY by ${Math.abs(abnormal).toFixed(2)} percentage points`;
  const persistence = event.impact.abnormalDay3Pct === null
    ? ""
    : Math.sign(event.impact.abnormalDay3Pct) !== Math.sign(abnormal || event.impact.abnormalDay3Pct)
      ? " The relative move reversed direction within three sessions."
      : Math.abs(event.impact.abnormalDay3Pct) > Math.abs(abnormal || 0) * 0.8
        ? " The relative move remained visible across the three-session window."
        : " The initial relative move faded over the next two sessions.";
  const activity = volume === null ? "" : volume >= 1.5
    ? ` Trading volume was elevated at ${volume.toFixed(2)}× its prior 20-session average, which strengthens the evidence of market attention.`
    : ` Trading volume was ${volume.toFixed(2)}× its prior 20-session average, so activity was not unusually strong.`;
  const runup = window.preFive === null ? "" : ` The stock had moved ${signed(window.preFive)} in the preceding five sessions, useful context when separating anticipation from reaction.`;
  return `${event.title} was published on ${fullDate(event.date)}. ${moveText} ${relativeText}.${persistence}${activity}${runup} This is an observed association, not proof that the event caused the move.`;
}

function AnalysisMetric({ label, value, detail, valueTone = "" }: { label: string; value: string; detail: string; valueTone?: string }) {
  return <div className="v2-analysis-metric"><span>{label}</span><strong className={valueTone}>{value}</strong><p>{detail}</p></div>;
}

function LoadingState() {
  return <section className="v2-loading" role="status"><p className="eyebrow">ASSEMBLING THE EVIDENCE</p><h2>Aligning prices, events, and trading sessions…</h2><div className="v2-loading-line"><span /></div><p>Live public sources can take a few seconds on the first request.</p></section>;
}

export default function StockEventDashboardV2() {
  const [query, setQuery] = useState("AAPL");
  const [activeTicker, setActiveTicker] = useState("AAPL");
  const [payload, setPayload] = useState<AnalysisPayload | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [suggestions, setSuggestions] = useState<TickerSuggestion[]>([]);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/analyze?ticker=${encodeURIComponent(activeTicker)}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Analysis failed.");
        return body as AnalysisPayload;
      })
      .then((body) => {
        setPayload(body);
        const preferred = body.events.find((event) => event.sourceKind !== "SIGNAL") || body.events[0];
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
  }, [activeTicker]);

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
  const macroAndSignals = useMemo(() => payload?.events.filter((event) => event.sourceKind === "MACRO" || event.sourceKind === "SIGNAL") || [], [payload]);
  const windowMetrics = payload && selectedEvent ? eventWindowMetrics(payload.prices, selectedEvent) : { preFive: null, postFive: null };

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
    if (scroll) window.setTimeout(() => document.getElementById("impact-analysis")?.scrollIntoView({ behavior: "smooth", block: "start" }), 40);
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
              <button type="submit" disabled={loading}>Analyze <b>↗</b></button>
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
          <p className="v2-input-note">Autocomplete uses the SEC issuer directory. You can still enter an exact Yahoo-compatible ticker if a company is not suggested.</p>
        </div>
      </section>

      {loading ? <LoadingState /> : null}
      {!loading && error ? <section className="v2-error" role="alert"><p className="eyebrow">REQUEST INCOMPLETE</p><h2>We couldn’t build this evidence trail.</h2><p>{error}</p><button onClick={() => runTicker(query)}>Try again</button></section> : null}

      {!loading && payload ? (
        <>
          <section className="v2-security-summary">
            <div className="v2-company"><span>{payload.ticker}</span><div><small>{payload.exchange} · {payload.currency}</small><h2>{payload.companyName}</h2><p>{payload.sector} · {payload.period.from} → {payload.period.to}</p></div></div>
            <div className="v2-top-stat"><span>LAST CLOSE</span><strong>{money(payload.summary.latestPrice, payload.currency)}</strong><small>{payload.period.to}</small></div>
            <div className="v2-top-stat"><span>1Y RETURN</span><strong className={tone(payload.summary.oneYearReturnPct)}>{signed(payload.summary.oneYearReturnPct)}</strong><small>first close → last close</small></div>
            <div className="v2-top-stat"><span>MAX DRAWDOWN</span><strong className="negative">{signed(payload.summary.maxDrawdownPct)}</strong><small>largest peak-to-trough decline</small></div>
          </section>

          <section className="v2-chart-panel">
            <div className="v2-section-heading">
              <div><p className="eyebrow">01 · PRICE × EVENT MAP</p><h2>Click any marker to inspect it</h2></div>
              <div className="v2-chart-legend"><span className="sec">SEC</span><span className="news">NEWS</span><span className="macro">MACRO</span><span className="signal">UNMATCHED TURN</span></div>
            </div>
            <PriceEventChart prices={payload.prices} events={payload.events} selectedId={selectedEvent?.id || ""} onSelect={(event) => chooseEvent(event)} currency={payload.currency} />
            {selectedEvent ? (
              <div className="v2-selected-dock">
                <div className={`v2-dock-rank ${selectedEvent.sourceKind.toLowerCase()}`}><small>SELECTED</small><strong>{selectedEvent.rank.toString().padStart(2, "0")}</strong></div>
                <div className="v2-dock-copy">
                  <div><span>{sourceName(selectedEvent)}</span><span>{selectedEvent.category}</span><span>{fullDate(selectedEvent.date)}</span></div>
                  <h3>{selectedEvent.title}</h3>
                  <p>{selectedEvent.summary}</p>
                  {selectedEvent.url ? <a href={selectedEvent.url} target="_blank" rel="noreferrer">Open original evidence ↗</a> : <span className="v2-no-source">No external catalyst matched</span>}
                </div>
                <div className="v2-dock-reaction">
                  <span>FIRST SESSION</span><strong className={tone(selectedEvent.impact.stockDay1Pct)}>{signed(selectedEvent.impact.stockDay1Pct)}</strong>
                  <small>{selectedEvent.impact.marketDate ? `Aligned to ${fullDate(selectedEvent.impact.marketDate)}` : "No aligned session"}</small>
                  <button onClick={() => document.getElementById("impact-analysis")?.scrollIntoView({ behavior: "smooth" })}>See full impact analysis ↓</button>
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
                <div className="v2-analysis-boundary"><strong>Interpretation boundary</strong><span>Returns are aligned observations. They do not isolate the event from every simultaneous company, sector, or macro influence.</span></div>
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
              <div><p className="eyebrow">03 · NEWS EVIDENCE</p><h2>Headlines worth opening</h2><p>News stays as evidence. Its market-impact interpretation lives in the dedicated analysis section above.</p></div>
              <span>{news.length} ranked stories</span>
            </div>
            <div className="v2-news-grid">
              {news.length ? news.slice(0, 8).map((event) => (
                <article key={event.id} className={event.id === selectedId ? "selected" : ""}>
                  <div className="v2-news-meta"><span>{event.source}</span><time>{fullDate(event.date)}</time></div>
                  <span className="v2-category">{event.category}</span>
                  <h3>{event.title}</h3>
                  <p>{event.summary}</p>
                  <div><button onClick={() => chooseEvent(event, true)}>Analyze this event</button><a href={event.url} target="_blank" rel="noreferrer">Read source ↗</a></div>
                </article>
              )) : <p className="v2-empty">No news items reached the current materiality threshold.</p>}
            </div>
          </section>

          <section className="v2-secondary-evidence">
            <div className="v2-filings">
              <div className="v2-section-heading"><div><p className="eyebrow">04 · OFFICIAL DISCLOSURES</p><h2>SEC filings</h2></div><span>{filings.length}</span></div>
              <div className="v2-filing-list">
                {filings.slice(0, 7).map((event) => <div key={event.id} className={event.id === selectedId ? "selected" : ""}><time>{event.date}</time><span>{event.form || event.category}</span><button onClick={() => chooseEvent(event, true)}>{event.title}</button><a href={event.url} target="_blank" rel="noreferrer">↗</a></div>)}
              </div>
            </div>
            <aside className="v2-coverage">
              <p className="eyebrow">COVERAGE NOTES</p>
              <h2>What fills the gaps?</h2>
              <p>Official Federal Reserve releases add macro context. Price-derived turning points flag large reversals when no nearby ranked filing or news item explains them.</p>
              <div>{macroAndSignals.map((event) => <button key={event.id} onClick={() => chooseEvent(event, true)}><span className={event.sourceKind.toLowerCase()}>{event.sourceKind}</span><strong>{event.title}</strong><small>{event.date}</small></button>)}</div>
              <p className="v2-caution">An unmatched turn is deliberately not labeled as a causal event.</p>
            </aside>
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
