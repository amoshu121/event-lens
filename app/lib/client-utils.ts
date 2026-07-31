import type { EventItem, PricePoint } from "../types";

export type WindowMetrics = { preFive: number | null; postFive: number | null };

export function signed(value: number | null, digits = 2) {
  if (value === null || Number.isNaN(value)) return "Not available";
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

export function money(value: number | null, currency: string) {
  if (value === null) return "Not available";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `$${value.toFixed(2)}`;
  }
}

export function fullDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

export function monthDate(date: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit" }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

export function tone(value: number | null) {
  if (value === null || Math.abs(value) < 0.25) return "neutral";
  return value > 0 ? "positive" : "negative";
}

export function sourceName(event: EventItem) {
  return ({ SEC: "Official filing", NEWS: "Company news", MACRO: "Macro context", SIGNAL: "Price signal" } as const)[event.sourceKind];
}

export function eventWindowMetrics(prices: PricePoint[], event: EventItem): WindowMetrics {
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

export function eventNarrative(event: EventItem, window: WindowMetrics) {
  const move = event.impact.stockDay1Pct;
  const abnormal = event.impact.abnormalDay1Pct;
  const volume = event.impact.volumeMultiple;
  const moveText = move === null ? "A same-session price return is not available" : `The stock ${move >= 0 ? "rose" : "fell"} ${Math.abs(move).toFixed(2)}% in the first aligned trading session`;
  const relativeText = abnormal === null
    ? "a market-adjusted comparison could not be calculated"
    : `it ${abnormal >= 0 ? "outperformed" : "underperformed"} SPY by ${Math.abs(abnormal).toFixed(2)} percentage points`;
  const persistence = event.impact.abnormalDay3Pct === null
    ? ""
    : Math.sign(event.impact.abnormalDay3Pct) !== Math.sign(abnormal || event.impact.abnormalDay3Pct)
      ? " The relative move reversed direction within three sessions."
      : Math.abs(event.impact.abnormalDay3Pct) > Math.abs(abnormal || 0) * 0.8
        ? " The relative move remained visible across the three-session window."
        : " The initial relative move faded over the next two sessions.";
  const activity = volume === null ? "" : volume >= 1.5
    ? ` Trading volume was elevated at ${volume.toFixed(2)}× its prior 20-session average, strengthening the evidence of market attention.`
    : ` Trading volume was ${volume.toFixed(2)}× its prior 20-session average, so activity was not unusually strong.`;
  const runup = window.preFive === null ? "" : ` The stock had moved ${signed(window.preFive)} in the preceding five sessions, useful context when separating anticipation from reaction.`;
  const boundary = event.sourceKind === "SIGNAL"
    ? " This marker identifies an observed price reversal with no nearby high-confidence catalyst; it is a research prompt, not an explanation."
    : " This is an observed association, not proof that the event caused the move.";
  return `${event.title} was recorded on ${fullDate(event.date)}. ${moveText}; ${relativeText}.${persistence}${activity}${runup}${boundary}`;
}
