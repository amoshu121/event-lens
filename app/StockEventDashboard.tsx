"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { MEGA_CAP_STOCKS } from "./lib/config";
import type { AnalysisPayload, EventItem, PricePoint, SourceStatus } from "./types";

const FEATURED = ["AAPL", "NVDA", "MSFT", "TSLA", "JPM"];

function signed(value: number | null, suffix = "%") {
  if (value === null) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}${suffix}`;
}

function money(value: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: value >= 100 ? 2 : 3,
    }).format(value);
  } catch {
    return `$${value.toFixed(2)}`;
  }
}

function shortDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

function monthDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

function impactClass(value: number | null) {
  if (value === null || Math.abs(value) < 0.25) return "neutral";
  return value > 0 ? "positive" : "negative";
}

function sourceLabel(source: SourceStatus) {
  if (source.status === "live") return `${source.records} records`;
  if (source.status === "not-applicable") return "No issuer match";
  return "Temporarily unavailable";
}

function PriceChart({
  prices,
  events,
  selectedId,
  onSelect,
  currency,
}: {
  prices: PricePoint[];
  events: EventItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  currency: string;
}) {
  const width = 980;
  const height = 420;
  const left = 68;
  const right = 28;
  const top = 30;
  const bottom = 52;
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
  const markers = events.slice(0, 10).flatMap((event) => {
    const index = prices.findIndex((point) => point.date >= event.date);
    if (index < 0) return [];
    return [{ event, index, x: xFor(index), y: yFor(prices[index].close) }];
  });

  return (
    <div className="chart-shell">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="One-year daily price chart with ranked event markers">
        {yTicks.map((value, index) => {
          const y = yFor(value);
          return (
            <g key={value}>
              <line className="grid-line" x1={left} x2={width - right} y1={y} y2={y} />
              <text className="axis-label" x={left - 12} y={y + 4} textAnchor="end">
                {money(value, currency)}
              </text>
            </g>
          );
        })}
        {xTicks.map((index) => (
          <text className="axis-label" key={prices[index].date} x={xFor(index)} y={height - 18} textAnchor="middle">
            {monthDate(prices[index].date)}
          </text>
        ))}
        <path className="price-area" d={area} />
        <path className="price-line" d={line} />
        {markers.map(({ event, x, y }) => {
          const selected = event.id === selectedId;
          return (
            <g
              className={`event-marker ${selected ? "is-selected" : ""}`}
              key={event.id}
              onClick={() => onSelect(event.id)}
              role="button"
              tabIndex={0}
              aria-label={`Event ${event.rank}: ${event.title}`}
              onKeyDown={(keyboardEvent) => {
                if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") onSelect(event.id);
              }}
            >
              <line x1={x} x2={x} y1={top + 4} y2={top + plotHeight} />
              <circle cx={x} cy={y} r={selected ? 13 : 10} />
              <text x={x} y={y + 4} textAnchor="middle">{event.rank}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Metric({ label, value, tone, note }: { label: string; value: string; tone?: string; note?: string }) {
  return (
    <div className="metric">
      <span className="metric-label">{label}</span>
      <strong className={tone || ""}>{value}</strong>
      {note ? <small>{note}</small> : null}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="loading-board" role="status">
      <div className="loading-copy">
        <span className="eyebrow">ASSEMBLING THE EVIDENCE</span>
        <h2>Aligning filings, headlines, and trading sessions…</h2>
        <p>Live requests can take a few seconds on the first analysis.</p>
      </div>
      <div className="loading-track"><span /></div>
      <div className="loading-grid">
        <div /><div /><div />
      </div>
    </div>
  );
}

export default function StockEventDashboard() {
  const [query, setQuery] = useState("AAPL");
  const [activeTicker, setActiveTicker] = useState("AAPL");
  const [payload, setPayload] = useState<AnalysisPayload | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [filter, setFilter] = useState<"ALL" | "SEC" | "NEWS">("ALL");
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
        setSelectedId(body.events[0]?.id || "");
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

  const visibleEvents = useMemo(
    () => payload?.events.filter((event) => filter === "ALL" || event.sourceKind === filter) || [],
    [filter, payload],
  );
  const selectedEvent = payload?.events.find((event) => event.id === selectedId) || visibleEvents[0] || null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = query.trim().toUpperCase().replace(".", "-");
    if (next) setActiveTicker(next);
  }

  function chooseTicker(ticker: string) {
    setQuery(ticker);
    setActiveTicker(ticker);
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Event Lens home">
          <span className="brand-mark">E/L</span>
          <span>EVENT LENS</span>
        </a>
        <div className="header-meta">
          <span className="live-dot" />
          PUBLIC DATA PIPELINE
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero-copy">
          <p className="eyebrow">US EQUITY EVENT INTELLIGENCE</p>
          <h1>Price moves.<br /><em>Events leave fingerprints.</em></h1>
          <p className="hero-description">
            Enter a US ticker to connect one year of daily prices with official SEC filings and public news—then rank the events by observable market response.
          </p>
        </div>
        <div className="search-panel">
          <form onSubmit={submit} className="ticker-form">
            <label htmlFor="ticker">ANALYZE A TICKER</label>
            <div className="search-row">
              <span className="search-prefix">$</span>
              <input
                id="ticker"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="AAPL"
                maxLength={10}
                autoComplete="off"
                spellCheck={false}
              />
              <button type="submit" disabled={loading}>Run analysis <span>↗</span></button>
            </div>
          </form>
          <div className="quick-picks" aria-label="Popular ticker shortcuts">
            <span>QUICK PICKS</span>
            {FEATURED.map((ticker) => (
              <button key={ticker} onClick={() => chooseTicker(ticker)} className={activeTicker === ticker ? "active" : ""}>
                {ticker}
              </button>
            ))}
          </div>
          <label className="universe-select">
            <span>MEGA-CAP 20 UNIVERSE</span>
            <select value={MEGA_CAP_STOCKS.some((stock) => stock.ticker === activeTicker) ? activeTicker : ""} onChange={(event) => event.target.value && chooseTicker(event.target.value)}>
              <option value="">Choose a company…</option>
              {MEGA_CAP_STOCKS.map((stock) => <option value={stock.ticker} key={stock.ticker}>{stock.ticker} · {stock.name}</option>)}
            </select>
          </label>
        </div>
      </section>

      {loading ? <DashboardSkeleton /> : null}

      {!loading && error ? (
        <section className="error-state" role="alert">
          <span className="eyebrow">REQUEST INCOMPLETE</span>
          <h2>We couldn’t build this evidence trail.</h2>
          <p>{error}</p>
          <button onClick={() => setActiveTicker(query.trim().toUpperCase())}>Try again</button>
        </section>
      ) : null}

      {!loading && payload ? (
        <>
          <section className="security-strip" aria-label="Security summary">
            <div className="security-identity">
              <div className="ticker-tile">{payload.ticker.slice(0, 5)}</div>
              <div>
                <p>{payload.exchange} · {payload.currency}</p>
                <h2>{payload.companyName}</h2>
                <span>{payload.sector} · {payload.period.from} → {payload.period.to}</span>
              </div>
            </div>
            <div className="summary-metrics">
              <Metric label="LAST CLOSE" value={money(payload.summary.latestPrice, payload.currency)} />
              <Metric label="1Y RETURN" value={signed(payload.summary.oneYearReturnPct)} tone={impactClass(payload.summary.oneYearReturnPct)} />
              <Metric label="MAX DRAWDOWN" value={signed(payload.summary.maxDrawdownPct)} tone="negative" />
              <Metric label="KEY EVENTS" value={String(payload.summary.keyEventCount)} note="ranked" />
            </div>
          </section>

          <section className="analysis-grid">
            <div className="chart-panel panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">PRICE × EVENT MAP</p>
                  <h2>One year of evidence</h2>
                </div>
                <div className="legend"><span className="legend-line" /> Daily close <span className="legend-event">1</span> Ranked event</div>
              </div>
              <PriceChart
                prices={payload.prices}
                events={payload.events}
                selectedId={selectedEvent?.id || ""}
                onSelect={setSelectedId}
                currency={payload.currency}
              />
              <div className="chart-caption">
                <span>{payload.prices.length} trading sessions</span>
                <span>Markers show the 10 highest-ranked events</span>
              </div>
            </div>

            <aside className="timeline-panel panel">
              <div className="panel-heading timeline-heading">
                <div>
                  <p className="eyebrow">EVENT TAPE</p>
                  <h2>What mattered</h2>
                </div>
                <span className="event-count">{visibleEvents.length}</span>
              </div>
              <div className="filter-tabs" role="group" aria-label="Filter event source">
                {(["ALL", "SEC", "NEWS"] as const).map((kind) => (
                  <button key={kind} onClick={() => setFilter(kind)} aria-pressed={filter === kind}>{kind}</button>
                ))}
              </div>
              <div className="event-list">
                {visibleEvents.map((event) => (
                  <button
                    className={`event-row ${selectedEvent?.id === event.id ? "selected" : ""}`}
                    key={event.id}
                    onClick={() => setSelectedId(event.id)}
                  >
                    <span className="event-rank">{event.rank.toString().padStart(2, "0")}</span>
                    <span className="event-copy">
                      <span className="event-row-meta"><b>{event.sourceKind}</b> {shortDate(event.date)} · {event.category}</span>
                      <strong>{event.title}</strong>
                    </span>
                    <span className={impactClass(event.impact.abnormalDay1Pct)}>{signed(event.impact.abnormalDay1Pct)}</span>
                  </button>
                ))}
              </div>
            </aside>
          </section>

          {selectedEvent ? (
            <section className="event-detail panel">
              <div className="detail-copy">
                <div className="detail-meta">
                  <span className={`source-badge ${selectedEvent.sourceKind.toLowerCase()}`}>{selectedEvent.sourceKind}</span>
                  <span>{selectedEvent.category}</span>
                  <span>{shortDate(selectedEvent.date)}</span>
                  <span>Materiality score {selectedEvent.score}</span>
                </div>
                <h2>{selectedEvent.title}</h2>
                <p>{selectedEvent.summary}</p>
                <a href={selectedEvent.url} target="_blank" rel="noreferrer">Open original source <span>↗</span></a>
              </div>
              <div className="impact-grid">
                <Metric label="T+1 STOCK" value={signed(selectedEvent.impact.stockDay1Pct)} tone={impactClass(selectedEvent.impact.stockDay1Pct)} note="close-to-close" />
                <Metric label="T+1 VS SPY" value={signed(selectedEvent.impact.abnormalDay1Pct)} tone={impactClass(selectedEvent.impact.abnormalDay1Pct)} note="market adjusted" />
                <Metric label="T+3 VS SPY" value={signed(selectedEvent.impact.abnormalDay3Pct)} tone={impactClass(selectedEvent.impact.abnormalDay3Pct)} note="3 sessions" />
                <Metric label="VOLUME" value={selectedEvent.impact.volumeMultiple === null ? "—" : `${selectedEvent.impact.volumeMultiple.toFixed(2)}×`} note="vs prior 20d" />
              </div>
            </section>
          ) : null}

          <section className="evidence-section">
            <div>
              <p className="eyebrow">PROVENANCE</p>
              <h2>Every layer stays inspectable.</h2>
              <p>Official filings and news remain linked to their public source. Price reaction is measured—not narrated as causation.</p>
            </div>
            <div className="source-table">
              {Object.entries(payload.sources).map(([key, source]) => (
                <div className="source-row" key={key}>
                  <span className={`status-light ${source.status}`} />
                  <strong>{source.label}</strong>
                  <span>{sourceLabel(source)}</span>
                </div>
              ))}
            </div>
          </section>

          {payload.warnings.length ? (
            <div className="warnings">{payload.warnings.map((warning) => <p key={warning}>DATA NOTE · {warning}</p>)}</div>
          ) : null}

          <section className="method-section">
            <p className="eyebrow">METHOD, NOT MAGIC</p>
            <div className="method-grid">
              <div><span>01</span><h3>Normalize</h3><p>Daily closes, filing dates, and publication dates are aligned to US trading sessions.</p></div>
              <div><span>02</span><h3>Measure</h3><p>{payload.methodology.benchmark} {payload.methodology.eventWindow}</p></div>
              <div><span>03</span><h3>Rank</h3><p>{payload.methodology.ranking}</p></div>
            </div>
          </section>
        </>
      ) : null}

      <footer>
        <span>EVENT LENS / INTERVIEW PROTOTYPE</span>
        <p>For research demonstration only. Event proximity and market reaction do not prove causality or constitute investment advice.</p>
      </footer>
    </main>
  );
}
