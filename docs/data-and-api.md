# Data and API

## Market data

The server loads daily OHLCV history from Yahoo Finance and requires at least 55 usable sessions. It caches prices for 15 minutes by ticker and lookback. If the provider fails, it can reuse data for up to seven days after the cache expires or generate synthetic prices. The dashboard labels the source.

The news panel shows up to six matching Yahoo Finance headlines from the past 14 days. The browser refreshes news every five minutes while the tab is visible. Demo mode uses synthetic prices and skips news requests to Yahoo Finance.

## Market briefing

Fallback mode builds a briefing from computed metrics and up to three headlines. Browser LLM runs SmolLM2 on the device through WebGPU and downloads model files on first use. OpenRouter Free sends the briefing inputs to OpenRouter from the server. In both LLM modes, the model selects from sentences written by the app. The price forecast uses only the price series.

## Configuration

Copy [`.env.example`](../.env.example) to `.env.local` for local settings.

| Variable | Purpose |
| --- | --- |
| `MARKET_DEMO_MODE` | Set to `true` for synthetic prices. |
| `OPENROUTER_API_KEY` | Server-side key for OpenRouter Free. |
| `OPENROUTER_FREE_MODEL` | Defaults to `openrouter/free`. Accepts a model ID ending in `:free`. |
| `OPENROUTER_HTTP_REFERER`, `OPENROUTER_APP_TITLE` | Optional OpenRouter request headers. |

## API routes

| Route | Request and response |
| --- | --- |
| `GET /api/forecast` | Accepts `symbol`, `lookback`, and `horizon`. Defaults to AAPL, 6M, and 14 sessions. Returns price history, indicators, forecast, and backtest. |
| `GET /api/news` | Requires `symbol` and returns an `articles` array. |
| `POST /api/ai-summary` | Accepts up to 4,096 bytes of [briefing input](../src/lib/llm/schema.ts). Returns text, provider, latency, and an optional fallback reason. |

```sh
curl 'http://localhost:3000/api/forecast?symbol=NVDA&lookback=6M&horizon=14'
```

Run `npm run typecheck` to check types. Run `npm run build` and `npm start` to launch a production build.
