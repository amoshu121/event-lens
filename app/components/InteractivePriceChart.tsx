"use client";

import { useEffect, useMemo, useState } from "react";
import type { EventItem, PricePoint, SourceKind } from "../types";
import { fullDate, money, monthDate, sourceName } from "../lib/client-utils";

export type ChartRange = "1M" | "3M" | "6M" | "1Y";
export const CHART_RANGES: ChartRange[] = ["1M", "3M", "6M", "1Y"];
const sessionsByRange: Record<ChartRange, number> = { "1M": 23, "3M": 66, "6M": 132, "1Y": 999 };
const quotas: Record<SourceKind, number> = { SEC: 6, NEWS: 10, MACRO: 4, SIGNAL: 5 };

function boundsForRange(prices: PricePoint[], range: ChartRange) {
  const count = sessionsByRange[range];
  const visible = count >= prices.length ? prices : prices.slice(-count);
  return { start: visible[0].date, end: visible[visible.length - 1].date };
}

function chartEvents(events: EventItem[], startDate: string, endDate: string) {
  const selected: EventItem[] = [];
  for (const kind of Object.keys(quotas) as SourceKind[]) {
    selected.push(
      ...events
        .filter((event) => event.sourceKind === kind && event.date >= startDate && event.date <= endDate)
        .slice(0, quotas[kind]),
    );
  }
  return selected.sort((left, right) => left.date.localeCompare(right.date) || right.score - left.score);
}

export default function InteractivePriceChart({
  allPrices,
  events,
  selectedId,
  onSelect,
  currency,
  range,
}: {
  allPrices: PricePoint[];
  events: EventItem[];
  selectedId: string;
  onSelect: (event: EventItem) => void;
  currency: string;
  range: ChartRange;
}) {
  const preset = useMemo(() => boundsForRange(allPrices, range), [allPrices, range]);
  const [customStart, setCustomStart] = useState(preset.start);
  const [customEnd, setCustomEnd] = useState(preset.end);
  const [customized, setCustomized] = useState(false);

  useEffect(() => {
    setCustomStart(preset.start);
    setCustomEnd(preset.end);
    setCustomized(false);
  }, [preset.start, preset.end]);

  const requestedPrices = allPrices.filter((point) => point.date >= customStart && point.date <= customEnd);
  const prices = requestedPrices.length >= 2 ? requestedPrices : allPrices;
  const visibleStart = prices[0].date;
  const visibleEnd = prices[prices.length - 1].date;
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
  const tickCount = Math.min(6, prices.length);
  const xTicks = Array.from({ length: tickCount }, (_, index) => Math.round(((prices.length - 1) * index) / Math.max(1, tickCount - 1)));
  const selectedEvents = chartEvents(events, visibleStart, visibleEnd);
  const eventGroups = new Map<string, EventItem[]>();
  for (const event of selectedEvents) {
    const group = eventGroups.get(event.date) || [];
    group.push(event);
    eventGroups.set(event.date, group);
  }
  const markers = selectedEvents.flatMap((event) => {
    const priceIndex = prices.findIndex((point) => point.date >= event.date);
    if (priceIndex < 0) return [];
    const sameDay = eventGroups.get(event.date) || [event];
    const position = sameDay.findIndex((item) => item.id === event.id);
    const offset = (position - (sameDay.length - 1) / 2) * 15;
    return [{ event, x: xFor(priceIndex) + offset, lineX: xFor(priceIndex), y: yFor(prices[priceIndex].close) }];
  });

  function updateStart(value: string) {
    setCustomStart(value);
    if (value > customEnd) setCustomEnd(value);
    setCustomized(true);
  }

  function updateEnd(value: string) {
    setCustomEnd(value);
    if (value < customStart) setCustomStart(value);
    setCustomized(true);
  }

  function resetRange() {
    setCustomStart(preset.start);
    setCustomEnd(preset.end);
    setCustomized(false);
  }

  function markerShape(event: EventItem, x: number, y: number) {
    if (event.sourceKind === "MACRO") return <rect className="v3-marker-shape" x={x - 10} y={y - 10} width="20" height="20" rx="3" />;
    if (event.sourceKind === "SIGNAL") return <rect className="v3-marker-shape" x={x - 8} y={y - 8} width="16" height="16" transform={`rotate(45 ${x} ${y})`} />;
    return <circle className="v3-marker-shape" cx={x} cy={y} r={event.id === selectedId ? 13 : 10} />;
  }

  return (
    <div>
      <div className={`v4-custom-range ${customized ? "is-custom" : ""}`}>
        <span>{customized ? "CUSTOM RANGE ACTIVE" : "CUSTOM DATE RANGE"}</span>
        <label>From<input type="date" min={allPrices[0].date} max={customEnd} value={customStart} onChange={(event) => updateStart(event.target.value)} /></label>
        <span className="v4-range-arrow">→</span>
        <label>To<input type="date" min={customStart} max={allPrices[allPrices.length - 1].date} value={customEnd} onChange={(event) => updateEnd(event.target.value)} /></label>
        <button type="button" onClick={resetRange} disabled={!customized}>Reset to {range}</button>
      </div>
      <div className="v2-chart-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Price chart from ${visibleStart} to ${visibleEnd} with filing, news, macro, and unmatched-turn markers`}>
          {yTicks.map((value) => {
            const y = yFor(value);
            return <g key={value}><line className="v2-grid-line" x1={left} x2={width - right} y1={y} y2={y} /><text className="v2-axis" x={left - 12} y={y + 4} textAnchor="end">{money(value, currency)}</text></g>;
          })}
          {[...new Set(xTicks)].map((index) => <text className="v2-axis" key={prices[index].date} x={xFor(index)} y={height - 17} textAnchor="middle">{monthDate(prices[index].date)}</text>)}
          <path className="v2-price-area" d={area} />
          <path className="v2-price-line" d={line} />
          {markers.map(({ event, x, lineX, y }) => (
            <g
              className={`v3-marker v3-marker-${event.sourceKind.toLowerCase()} ${event.id === selectedId ? "selected" : ""}`}
              key={event.id}
              onClick={() => onSelect(event)}
              onKeyDown={(keyboardEvent) => { if (keyboardEvent.key === "Enter" || keyboardEvent.key === " ") onSelect(event); }}
              tabIndex={0}
              role="button"
              aria-label={`${sourceName(event)} on ${fullDate(event.date)}: ${event.title}`}
            >
              <line x1={lineX} x2={lineX} y1={top} y2={top + plotHeight} />
              {markerShape(event, x, y)}
              <text x={x} y={y + 4} textAnchor="middle">{event.rank}</text>
            </g>
          ))}
        </svg>
        <div className="v3-range-caption">
          <span>{visibleStart} → {visibleEnd}</span>
          <span>{prices.length} trading sessions · {markers.filter((marker) => marker.event.sourceKind === "NEWS").length} news markers visible</span>
        </div>
      </div>
    </div>
  );
}
