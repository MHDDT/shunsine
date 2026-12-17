# BlockScope

BlockScope is an alerts-only order-block scanner with a TanStack Start / React dashboard, an SVG chart, a Netlify Scheduled Function, and Drizzle on Netlify Database. It never submits broker orders. Entries, fills, stops, trailing and targets are hypothetical; OHLC candles cannot resolve intrabar ordering or slippage.

## Development

Use Node 22.13+ or 24, pnpm and a linked Netlify project. Install with `pnpm install`, then run `netlify dev --port 8889`. Apply the included migration in the local development database. The dashboard labels examples until a scan exists. The production schedule is not a local timer. `pnpm test` covers strategy fixtures. Generate new migrations with `pnpm exec drizzle-kit generate --name describe_change`.

## Scanning

Production schedules a run every five minutes UTC. Markets are EUR/USD, GBP/USD, USD/JPY, USD/CHF, USD/CAD, AUD/USD, NZD/USD, spot XAU/USD and XAG/USD, Yahoo gold and silver futures series (GC=F and SI=F), and USD pairs for BTC, ETH, SOL, XRP, ADA, DOGE and LTC. Futures are rolling series, not specific expiries. Kraken exchange prices may differ from broker quotes. Public Yahoo Finance and Dukascopy chart feeds are best effort, may change, lack coverage, rate-limit or be delayed. Verify provider terms and feed suitability before relying on them. There is no guarantee of uninterrupted delivery. No chart website is scraped indiscriminately.

The scanner checks contiguous closed 5m bars aggregated into UTC 5m, 15m, 30m, 1h and 4h intervals. Missing bars, stale feeds and incomplete intervals do not trigger signals. A symbol only qualifies on the scan for its closing boundary; late data can miss a setup. Gaps and provider changes retire open simulations rather than mixing data. The preceding two closes must progress in the trend direction. Both confirmations respect the block extreme; the second closes farther away and outside the box. Breaking the preceding two-bar extreme is a strength flag. The stop is a quarter-height outside, the target is 4R. Stops take precedence over targets, and a target is not counted on the entry bar. A stop locks that direction until a subsequent break of the previous two bars’ extreme including the block bound. Only initial setup events are dispatched.

## GitHub Actions

Until all three settings are present, dispatch is a local-only placeholder: the scanner records “Saved only” in the alert log and makes no request to GitHub. These alerts are not replayed when delivery is enabled. Example chart data is never part of the dispatch queue.

Production needs `ALERT_REPOSITORY` (owner/repository), `ALERT_EVENT_TYPE` (the exact repository_dispatch type listened for by the bot) and `ALERT_DISPATCH_TOKEN` (a repository-scoped GitHub credential with Contents write permission). Keep credentials server-side. The receiving workflow must exist on the repository’s default branch and listen for `repository_dispatch`. The payload provides `github.event.client_payload.message`, `github.event.client_payload.signal` and `github.event.client_payload.id`. The signal contains symbol, minutes, side, source, strong, low, high, entry, stop, target, block time and confirmation time in milliseconds. Use the ID for receiver-side deduplication. GitHub acceptance does not prove workflow completion or bot receipt. Throttling and server failures get one retry on the next scan. Ambiguous network failures are marked unconfirmed rather than blindly resent.

Crypto artwork: cryptocurrency-icons. Flag artwork: flag-icons.
