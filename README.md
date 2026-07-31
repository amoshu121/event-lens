# Event Lens

Event Lens is an interview-ready research prototype that connects one year of US stock prices with official disclosures, public news, macro context, and explicitly measured market response.

## Product flow

1. Search by company name or exact US ticker. Autocomplete uses the SEC issuer directory.
2. Click a filing, news, macro, or unmatched-turn marker on the one-year price chart.
3. Read the selected event and open its original public source.
4. Review a dedicated impact panel with metric definitions and a plain-language interpretation.
5. Browse news evidence separately from impact analysis; inspect official filings in a secondary disclosure table.

The tool reports association, not causality, and is not investment advice.

## Analysis metrics

- Event close: close on the first trading session on or after the event date.
- T+1 stock return: first aligned close versus the previous session close.
- T+1 and T+3 versus SPY: stock return minus the broad-market ETF over the same window.
- T+1 versus sector ETF: stock return minus the configured sector benchmark.
- Volume surprise: event-session volume divided by the prior 20-session average.
- Pre-event five-day move: context for possible anticipation or pre-existing momentum.
- Post-event five-day move: raw stock movement through five aligned sessions.
- Materiality score: a relative ranking index combining source weight, response size, persistence, and volume; it is not a probability.

## Event coverage

- SEC EDGAR filings supply official issuer events.
- Google News RSS supplies public headline discovery and source links.
- The Federal Reserve monetary-policy feed supplies official macro context.
- A price-reversal detector flags local turns when no nearby ranked disclosure or headline is matched. These are explicitly labeled as unexplained research signals, never as causal events.
- Source quotas keep the price map and evidence sections from being dominated by one source type.

## Data sources

| Layer | Source | Cost | Notes |
| --- | --- | --- | --- |
| Prices | Yahoo Finance chart endpoint | Free/public | Daily close and volume; no API key |
| Filings and ticker search | SEC EDGAR | Free/official | No API key; descriptive user agent required |
| Company news | Google News RSS | Free/public | Headline discovery; original publishers retain their content |
| Macro | Federal Reserve monetary-policy RSS | Free/official | FOMC statements and related releases |
| Benchmarks | SPY and selected SPDR sector ETFs | Free/public | Used for market- and sector-relative context |

## Run locally

```bash
npm install
npm run dev
```

For production, set `SEC_USER_AGENT` to a descriptive application name and monitored contact address, add durable caching, and review each provider’s current terms and rate limits.

## Validation set

Cross-sector regression uses `AAPL`, `TSLA`, and `JPM`, plus autocomplete checks such as `A` → `AAPL`, `AVGO`, `AMD`, and `AMZN`.
