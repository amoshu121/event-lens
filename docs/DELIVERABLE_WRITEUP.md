# Event Lens

## Technical interview deliverable - brief write-up

**Live demo:** https://event-lens-stocks.amoshu250.chatgpt.site/

### Deliverable

Event Lens is an interactive US equity research prototype that connects one year of daily price action with SEC filings, company news, Federal Reserve releases, and measured market response. A user can search for a US ticker or company, explore the price series, and select an event directly on the chart to inspect its original evidence and event-aligned metrics.

The product is built around one interaction: **click the move, then read the evidence closest to it**. The selected event, source, price response, and analytical boundary are presented together rather than split across an isolated chart and a generic news feed.

### Reasoning

The main problem is not a shortage of financial headlines. It is deciding which information is relevant to the moments in a full year of prices that deserve investigation. A chronological feed tends to overrepresent recent news; attaching every available headline creates noise and encourages unsupported causal explanations.

I therefore chose a price-first approach. The one-year series is divided into eight chronological segments, and the strongest move or reversal in each segment becomes a target window for evidence discovery. This distributes attention across the year while keeping provider usage and chart density bounded.

The system then:

1. loads the stock, SPY, sector benchmark, volume, and issuer metadata;
2. identifies eight significant price windows across the year;
3. collects SEC filings, company-specific news, and Federal Reserve releases;
4. filters, deduplicates, classifies, and ranks the evidence;
5. aligns every retained event to an actual trading session; and
6. keeps a small number of significant unmatched reversals visible when no nearby high-confidence catalyst is found.

Unmatched turns are research prompts, not explanations. If a qualifying filing, headline, or macro event is found near a turning point, the unmatched label is removed.

### Data and event selection

- **Prices and volume:** Yahoo Finance daily closing-price and volume data for the selected stock, SPY, and a configured SPDR sector ETF.
- **Official company evidence:** SEC EDGAR submissions, with emphasis on forms such as 8-K, 10-Q, 10-K, 6-K, and 20-F. Important 8-K items are mapped into readable event categories.
- **Company news:** Finnhub Company News queried sequentially around the eight target windows. Headlines must directly match the ticker, issuer name, or an explicit brand alias.
- **Coverage controls:** Finnhub results are accepted only when they cover at least four distinct dates over 120 days and at least five target windows. This prevents a recent-only result from being presented as annual coverage.
- **News selection:** candidates are ranked using event category, proximity to a significant price window, first-session stock movement, and volume surprise. Each target window is offered its best nearby story first, no date contributes more than two stories, and the final set contains no more than eight news items.
- **Macro context:** official Federal Reserve monetary-policy releases are added as market context, not company-specific causal claims.
- **Unmatched signals:** a price-derived detector finds local extremes where the preceding and following five-session moves reverse direction, at least one leg exceeds 4.5%, and no ranked event is nearby.

The final event set is source-aware and deduplicated. Its materiality score is a heuristic ranking index for research attention - not a probability, forecast, or statistical significance measure.

### Impact analysis

Each event is aligned to the first trading session on or after its publication date, provided the next session is within four calendar days. The analysis includes:

- event-session closing price;
- first-session raw stock return;
- first-session and three-session return relative to SPY;
- first-session return relative to the selected sector ETF;
- event-session volume divided by the previous 20-session average;
- five-session pre-event and post-event price context; and
- a source-aware materiality score for relative ranking.

These metrics describe observed association. Daily data cannot fully separate an event from simultaneous company, sector, market, or macro information, and the interface states this limitation explicitly.

### Engineering and reliability

The application uses Next.js, React, TypeScript, vinext, and a Cloudflare Workers-compatible server build. All external provider calls run on the server, so the Finnhub key is not exposed to the browser.

Reliability was a meaningful part of the implementation because local and deployed provider behavior differed. Finnhub window requests are deliberately sequential and retry once after a rate-limit response. Historical news uses a six-hour fresh cache and a 30-day stale cache. If the primary path is unavailable or too narrow, the application can use a deterministic Quick Pick archive, a bounded Google News historical request, and finally an honestly labeled Yahoo recent-news fallback. Yahoo price requests use two hosts, and provider calls have explicit timeouts.

The final analysis response itself is not cached by the browser or CDN. This prevents old response structures and event semantics from crossing deployments, while lower-level provider data remains cached for performance and resilience. The interface also exposes whether news is live, cached, historical fallback, or recent-only fallback.

### Validation

The final implementation passes the production build, TypeScript checking, linting, and 11 automated regression tests. The suite covers rendering, event reconciliation, provider ordering, cache behavior, historical breadth, ticker relevance, stale-response prevention, secret handling, and encoding quality.

The public deployment was also exercised with Quick Pick and arbitrary tickers, including AAPL, KO, IBM, GOOGL, and AMD. Checks covered anonymous access, multi-month news breadth, company-matched headlines, event interaction, and complete impact metrics.

### Limitations and next steps

- The current price series uses daily closing prices rather than adjusted close.
- News is aligned by publication date, not precise market-time timestamp.
- Event windows and market-adjusted returns do not establish causation.
- Sector mappings are curated for the configured large-cap universe; other tickers fall back to SPY.
- Third-party coverage and terms can change.
- A cold ticker analysis can take approximately 10 to 15 seconds because historical news requests are rate-limited.

With more time, I would add provider observability, adjusted-price handling, timestamp-aware event alignment, broader sector classification, licensed full-text news with an explainable semantic reranker, and a back-tested framework for evaluating event-selection precision.
