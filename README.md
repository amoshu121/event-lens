# Event Lens

Event Lens is an interview-ready prototype that connects one year of US stock prices with official company filings and public news, then visualizes the highest-signal events on the price path.

## What it does

- Accepts any Yahoo-compatible US ticker, with a curated Mega-Cap 20 universe for fast demos.
- Retrieves daily prices from Yahoo Finance’s public chart endpoint.
- Retrieves issuer filings from the official SEC EDGAR submissions API.
- Retrieves public headlines from Google News RSS and links back to the source.
- Aligns event dates to the next available trading session.
- Measures T+1 and T+3 stock returns, SPY-adjusted returns, sector-ETF-adjusted T+1 returns, and volume surprise versus the prior 20 trading sessions.
- Ranks events using transparent source/form weights plus observed abnormal return, persistence, and volume.

The tool reports association, not causality, and is not investment advice.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL shown by Vite. The first ticker request can take several seconds because the public sources are queried live; responses are cached in memory for six hours.

## Data sources and constraints

| Layer | Source | Cost | Notes |
| --- | --- | --- | --- |
| Price | Yahoo Finance chart endpoint | Free/public | Daily OHLCV; no API key |
| Filings | SEC EDGAR submissions API | Free/official | No API key; respectful user agent and request rate required |
| News | Google News RSS | Free/public | Headline discovery; original publishers retain their content |
| Benchmarks | SPY and selected SPDR sector ETFs | Free/public | Used for market/sector-relative context |

For a production deployment, set `SEC_USER_AGENT` to a descriptive application name and monitored contact address, add durable caching, and review each provider’s current terms and rate limits.

## Scope choices

- Display window: trailing one year of daily sessions.
- Internal price lookback: two years, so early-window events still have prior-session and 20-day volume context.
- Default universe: 20 recognizable US mega-cap companies across technology, communication, consumer, health care, financials, and energy.
- Event cap: top 18 events after transparent scoring; top 10 are marked on the chart.

## Validation set

The prototype is designed to be exercised with `AAPL`, `TSLA`, and `JPM` as cross-sector test cases, then extended to any supported ticker through the same route: `/api/analyze?ticker=AAPL`.
