# Event Lens

**Live demo:** https://event-lens-stocks.amoshu250.chatgpt.site/

## What I built

Event Lens is an interactive research product that helps users investigate what happened around meaningful movements in a US stock price.

A user can search for a company or ticker, explore up to one year of price history, choose a date range, and click an event marker directly on the chart. Event Lens brings together a short explanation, the original source, and the stock's observed price and volume response. Its purpose is not to predict stock prices or imply causation, but to help users understand and visualize the relationship between stock price movements and relevant news, announcements, and events.

## Why I designed it this way

When a stock moves sharply, a user usually has to jump between a price chart, a news feed, company filings, and market commentary to understand the surrounding context. Most finance products present these as separate streams. A latest-first news feed can also overrepresent recent events, repeat the same story, and leave the user to decide which headlines matter.

The problem, therefore, is not a lack of information. It is turning fragmented information into a focused investigation without implying that every price move has one simple cause.

I chose a **price-first approach**. The chart is the main navigation tool: the user starts from a movement, selects a nearby event, and then reviews the evidence and measured market response in one place. The central product question is: **what happened around the price moves that are worth investigating?**

## Key product decisions

1. **Cover the full year, not just recent news.** The user can divide the one-year price history into 4, 6, 8, 10, or 12 sections, with eight as the balanced default. The most notable move or reversal in each section guides the search for nearby news. This spreads attention across the period rather than allowing one busy day to dominate. These windows guide discovery; they do not claim that a nearby event caused the movement.

2. **Use an evidence hierarchy.** SEC filings provide official company disclosures, company news adds timely context, and Federal Reserve releases add broader market context. Each event is clearly labelled by source so the user can judge the nature of the evidence.

3. **Be selective rather than exhaustive.** Stories are prioritised by event type, closeness to an important move, and the observed price and volume response. Event Lens is designed as a curated research view, not another long news feed.

4. **Separate evidence from interpretation.** Each event links to its original source. A separate impact panel shows how the stock behaved around the event, including its return relative to the broader market and sector, trading-volume change, and price movement before and after the event.

5. **Show uncertainty instead of inventing an explanation.** If the product finds a significant reversal but no nearby high-confidence filing or news item, it marks the point as an unmatched turn. This remains a research prompt, not a causal claim. 

## How the product works

1. The user searches by company name or US ticker.
2. Event Lens loads the stock's price and volume history, together with market and sector comparisons.
3. It identifies notable periods, gathers relevant disclosures, news, and macro events, then filters and places the selected evidence on the chart.
4. The user clicks a marker to understand the event, open the original source, and review the measured response.

Quick Picks are only convenient examples; they are not the supported-stock list. Search suggestions use the SEC issuer directory, and users can also enter an exact Yahoo-compatible ticker directly. The product is therefore designed to support the broad US equity universe rather than a fixed list. 

## Data sources

The prototype uses publicly accessible sources and does not require a paid market-data licence:

- **Yahoo Finance:** daily stock prices and trading volume, plus SPY and sector ETF prices for comparison.
- **SEC EDGAR:** the issuer directory used for search suggestions and official filings such as 8-K, 10-Q, and 10-K.
- **Finnhub Company News:** company-specific headlines retrieved through its free developer access. Public Google News and Yahoo Finance RSS feeds provide fallback news coverage when needed.
- **Federal Reserve:** official monetary-policy releases used as macroeconomic context.

Every selected event shows its source and, where available, links back to the original evidence. Although these sources are accessible without a paid licence for this prototype, their availability and terms still apply; a commercial version would require a formal data-licensing review.

## How turning points and news are selected

### Turning points

Event Lens compares the five trading sessions before and after each potential turning point. A point is retained only when the direction of the move reverses, at least one side of the move is 4.5% or greater, and the selected date is a local high or low within the surrounding nine sessions. Candidates are then ranked using the size of the reversal and any unusual trading volume. To keep the chart readable, the product displays no more than five unmatched turns and keeps them at least 14 days apart. 

### Company news

To avoid a feed dominated by certain headlines, Event Lens uses the strongest move or reversal in each user-selected section as a news-search window. It searches the days around those windows, then removes duplicate or out-of-period stories and rejects headlines that do not clearly match the ticker, company name, or a recognised company alias. Candidates are prioritised using the type of event, their proximity to the price move, the observed stock response, and unusual trading volume. The best story near each window is considered first, and no date can contribute more than two stories. The display limit is eight stories for 4-8 windows, ten for 10 windows, and twelve for 12 windows. This creates representative coverage across the year while keeping the result focused and usable.

Eight remains the balanced default, while the interface lets users choose 4, 6, 8, 10, or 12 sections. Fewer sections provide a faster, lighter scan; more sections search around more price moves and may take longer.
