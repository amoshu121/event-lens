# Event Lens

## Brief deliverable write-up

**Live demo:** https://event-lens-stocks.amoshu250.chatgpt.site/

### Deliverable

Event Lens is an interactive US equity research prototype. A user can enter a ticker, view one year of daily prices, and inspect SEC filings, company news, Federal Reserve events, and unexplained turning points directly on the price chart. Selecting an event opens the original evidence and a dedicated analysis panel that explains the observed market response.

The interface is designed around one simple interaction: click a price move and read the evidence closest to it. This makes the result more useful than a separate news feed because the event, price response, and analytical limitations are visible in the same context.

### Reasoning

The core problem is not a lack of financial headlines. It is the difficulty of connecting a full year of noisy information to the moments in the price series that deserve investigation. A purely chronological list overweights recent news, while attaching every headline creates clutter and encourages false causal stories.

I therefore used a price-first approach:

1. Divide the one-year price series into eight segments.
2. Select the strongest move or reversal in each segment as a target window.
3. Search for official disclosures and company-specific news around those windows.
4. Align each event to an actual trading session.
5. Measure the stock, market-relative, sector-relative, and volume response.
6. Keep meaningful unmatched turns visible when no nearby catalyst passes the evidence threshold.

This approach provides coverage across the full year, limits same-day headline duplication, and avoids pretending that every price move has a known cause.

### Data and event approach

- **Prices and volume:** Yahoo Finance daily chart data for the selected ticker, SPY, and a configured sector ETF.
- **Official company events:** SEC EDGAR submissions, prioritizing forms such as 8-K, 10-Q, and 10-K.
- **Company news:** Finnhub Company News queried around significant price windows. Headlines must directly match the ticker, issuer name, or an explicit brand alias. Results are accepted only when they span at least five price windows.
- **News resilience:** six-hour fresh caching, 30-day stale caching, a bounded Google News historical fallback, and a final Yahoo Finance recent-news fallback with transparent source labels.
- **Macro context:** official Federal Reserve monetary-policy releases.
- **Unmatched events:** a price-reversal detector identifies large local extremes with no nearby ranked disclosure or headline. These are labeled as signals, not causal events.

The final event set is deduplicated and ranked by source or event weight, proximity to a significant move, observed response size, persistence, and volume surprise. No more than two news items are retained for one date.

### Impact analysis

Each event is aligned to the first trading session on or after its publication date. The analysis includes:

- event-session closing price;
- T+1 raw stock return;
- T+1 and T+3 stock return relative to SPY;
- T+1 stock return relative to a sector ETF;
- event-session volume divided by the previous 20-session average;
- five-session pre-event and post-event price context; and
- a materiality score used only for relative ranking.

The language in the product deliberately describes association rather than causation. Simultaneous company, sector, and macro information may contribute to the measured move.

### Engineering and reliability choices

The application uses Next.js, React, TypeScript, vinext, and a Cloudflare Workers-compatible server build. Provider calls run on the server so API keys are never exposed to the browser.

Finnhub calls are sequentially rate-limited because production behavior differed from local burst requests. Partial annual coverage is rejected unless it spans at least five target windows. Cache versioning prevents older response semantics from leaking into a new deployment. Yahoo requests use two hosts, while each external provider has a timeout and bounded fallback path.

The source shown in the UI is part of the product contract: users can see whether news is live, cached, historical fallback, or recent-only fallback.

### Validation

The final build passes TypeScript checking, linting, and an automated regression suite covering rendering, event reconciliation, provider ordering, cache behavior, historical breadth, relevance filtering, stale-response prevention, and encoding quality.

The deployed product was directly tested with Quick Pick and arbitrary tickers, including AAPL, KO, IBM, GOOGL, and AMD. Production checks confirmed multi-month news coverage, company-matched headlines, complete impact metrics, and successful anonymous access to the public URL.

### Limitations and next steps

- Third-party provider coverage and terms can change.
- Event windows and abnormal returns do not establish causation.
- Sector mappings are curated for the configured large-cap universe; other tickers fall back to SPY.
- A cold analysis can take approximately 10 to 15 seconds because news queries are deliberately rate-limited.

With more time, I would add provider observability, broader sector classification, licensed full-text news or embeddings for stronger relevance scoring, and a back-tested framework for evaluating event-selection precision.
