# Just Market Lab

Explore daily price history, compare a ridge regression forecast with a last-close benchmark, and review recent headlines for a ticker. Built for education and research. Not financial advice.

![AAPL dashboard with simulated prices, a 14-session forecast, and backtest results](docs/screenshots/dashboard.webp)

## Run locally

Requires Node.js 22 or later and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Set `MARKET_DEMO_MODE=true` before starting the server to use synthetic prices.

## Documentation

- [Forecast algorithm](docs/forecast.md) covers inputs, model fitting, uncertainty, and backtesting.
- [Data and API](docs/data-and-api.md) covers Yahoo Finance, briefing providers, and configuration.

A JustServices™ project by maciexw2. [Discord support](https://discord.gg/MMbjtFnTEr) and [ticker icon credit](https://www.tradingview.com/symbols/AMEX-SPY/).
