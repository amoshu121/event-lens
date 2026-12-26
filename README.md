# Event Lens

Pick a move on a US stock chart. See which filings, headlines and Federal Reserve announcements appeared nearby, then compare the stock with its sector and the broader market.

**[▶ Explore a ticker](https://event-lens-stocks.amoshu250.chatgpt.site/)**　 · 　[Run locally](#run-locally)　 · 　[Design decisions](docs/PRODUCT_BRIEF.md)　 · 　[中文技术详解](docs/TECHNICAL_WALKTHROUGH_CN.md)

[![Event Lens showing the AAPL price series and linked event markers over 251 trading sessions](docs/preview.png)](https://event-lens-stocks.amoshu250.chatgpt.site/)

*One AAPL query returned 251 trading sessions. The chart and its sources change as new data arrives.*

## Follow one event

1. Search for a company or ticker. A first request may take 10–15 seconds.
2. Select a marker and open its source. Diamonds mark turns with no clear nearby explanation.
3. Compare the stock’s move with SPY and its sector ETF. Check the volume against the previous 20 trading sessions.

These comparisons describe associations. Timing alone cannot establish the cause of a price move. This prototype is for research only.

## How the chart is built

The app first locates significant moves across a year of prices. It then searches for nearby evidence so that recent headlines do not crowd out earlier events.

| Stage | What the app does |
| --- | --- |
| Locate | Split the price history into windows and flag moves or reversals. |
| Match | Retrieve filings, company news and macro announcements. Align dates to trading sessions. |
| Rank | Remove duplicates and compare price response, volume and source quality. |
| Review | Show the source and market impact side by side. Keep unexplained turns visible. |

<details>
<summary><b>Selection rules, metric definitions and data providers</b></summary>

## Event selection

- The user can divide the one-year price series into 4, 6, 8, 10, or 12 segments; eight is the balanced default. The strongest move or reversal in each segment becomes a target window.
- Finnhub company news is queried sequentially around the selected number of windows to respect rate limits. Headlines must directly match the ticker, issuer name, or an explicit brand alias.
- The minimum accepted historical coverage scales with the selected number of windows, preventing narrow recent-only results from being presented as annual coverage.
- Results are deduplicated and distributed across price windows before any window receives a second story. The chart shows at most one story per date and two per window. Stories are ranked by event type, proximity to a significant move, observed price response, and volume surprise. The display limit is eight stories for 4-8 windows, ten for 10 windows, and twelve for 12 windows.
- SEC forms such as 8-K, 10-Q, and 10-K provide official company evidence.
- Federal Reserve releases add macro context.
- A reversal detector labels large local turns that do not have a nearby high-confidence catalyst. These remain explicitly unmatched rather than being assigned a speculative cause.

## Analysis metrics

- Event close: close on the first trading session on or after the event date.
- T+1 stock return: first aligned close versus the previous session close.
- T+1 and T+3 versus SPY: stock return minus the broad-market ETF over the same window.
- T+1 versus sector ETF: stock return minus the configured sector benchmark.
- Volume surprise: event-session volume divided by the prior 20-session average.
- Pre-event five-day move: context for possible anticipation or pre-existing momentum.
- Post-event five-day move: raw stock movement through five aligned sessions.
- Materiality score: a relative ranking index combining source weight, response size, persistence, and volume. It does not estimate probability.

## Data sources

| Layer | Primary source | Resilience and use |
| --- | --- | --- |
| Prices and volume | Yahoo Finance chart endpoint | Two Yahoo hosts are attempted; six-hour in-memory cache |
| Filings and search | SEC EDGAR | Official submissions and issuer directory |
| Company news | Finnhub Company News | Price-window queries, company-title validation, six-hour fresh cache, 30-day stale cache |
| News fallbacks | Google News RSS, then Yahoo Finance RSS | Bounded historical fallback, followed by an honestly labeled recent-only fallback |
| Macro context | Federal Reserve monetary-policy RSS | Official FOMC and monetary-policy releases |
| Benchmarks | SPY and selected SPDR sector ETFs | Broad-market and sector-relative calculations |

## Reliability choices

- Provider requests use explicit timeouts and bounded fallback paths.
- Finnhub requests are rate-limited and retried once after a 429 response.
- Historical news is cached for fast repeat analysis and retained as stale coverage during temporary provider outages.
- Cache keys and client versions are changed when response semantics change, preventing stale results from crossing deployments.
- Source labels in the UI reveal whether the result is live, cached, historical fallback, or recent-only fallback.
- Every selected event is aligned to a real trading session before metrics are shown.

</details>

## Technology

- Next.js 16, React 19, TypeScript, and vinext
- Cloudflare Workers-compatible server output
- Server-side provider orchestration and caching
- Responsive SVG price chart with accessible event markers

## Run locally

Use Node.js 22.13 or newer and a Finnhub API key.

```bash
npm install
cp .env.example .env.local
```

Set the following values in `.env.local` before starting the development server.

```dotenv
FINNHUB_API_KEY=your_key_here
SEC_USER_AGENT=StockEventLens/1.0 your_email@example.com
```

```bash
npm run dev
```

Never commit `.env.local`. The repository includes only `.env.example`.

## Validation

```bash
npm run lint
npx tsc --noEmit
npm test
```

The automated suite covers rendering, stale-response prevention, news-provider ordering, caching behavior, historical coverage, ticker relevance, event reconciliation, and character-encoding regressions. The deployed application was also tested with both Quick Pick and non-Quick Pick tickers, including AAPL, KO, IBM, GOOGL, and AMD.

## Project structure

```text
app/
  api/                     API routes for analysis and ticker search
  components/              Interactive chart
  lib/                     Data acquisition, event selection, and impact logic
  StockEventDashboardV2.tsx Product UI
tests/                     Regression and resilience tests
docs/                      Product brief
```

## Limitations

- News discovery quality depends on third-party provider coverage and licensing.
- Event proximity and abnormal returns show association, not proof of causation.
- Unclassified tickers use SPY when a sector ETF is not configured.
- The first uncached analysis for a ticker can take approximately 10 to 15 seconds because historical news calls are deliberately rate-limited.
- This prototype uses public endpoints and should receive provider-term, monitoring, and observability review before commercial use.
