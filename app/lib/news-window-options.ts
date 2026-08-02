export const NEWS_WINDOW_OPTIONS = [4, 6, 8, 10, 12] as const;

export type NewsWindowCount = (typeof NEWS_WINDOW_OPTIONS)[number];

export const DEFAULT_NEWS_WINDOW_COUNT: NewsWindowCount = 8;

export function normalizeNewsWindowCount(value: string | number | null | undefined): NewsWindowCount {
  const parsed = typeof value === "number" ? value : Number.parseInt(value || "", 10);
  return NEWS_WINDOW_OPTIONS.includes(parsed as NewsWindowCount)
    ? parsed as NewsWindowCount
    : DEFAULT_NEWS_WINDOW_COUNT;
}
