# Across yet

A one-page board for crossing between Hong Kong and Shenzhen. It shows whether two crossings are open, what Hong Kong Immigration last reported and when, and when the next buses on one KMB route arrive.

The requirements, the evidence behind them and every decision are in [HK-SZ-Crossing-Assistant-PRD.md](HK-SZ-Crossing-Assistant-PRD.md).

## What it is made of

- `src/worker/`: the route `GET /api/reading` on Cloudflare Workers. It fetches the Immigration Department feed, validates it and shares one fetch for 60 seconds. `?fresh=1` is the Update control.
- `src/shared/`: the rules with no input or output of their own: the service record (crossings, hours, links), feed parsing, opening hours and band labels.
- `src/client/`: the page's logic. The My bus section reads the KMB and Long Win arrival feed straight from the browser.
- `public/`: the HTML, the stylesheet and the response headers. `public/app.js` is built from `src/client/main.ts` and is not committed.
- `e2e/`: the Playwright tests, with both feeds mocked and a fixed Hong Kong clock.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm install` | Install the tools. Needs pnpm 11 or later. |
| `pnpm exec playwright install chromium firefox webkit` | Install the browsers for the end-to-end tests. Once is enough. |
| `pnpm dev` | Build the page and serve it at http://localhost:8787. |
| `pnpm check` | Type check, lint, format check and unit tests. |
| `pnpm coverage` | Unit tests with coverage. The threshold is 80%. |
| `pnpm test:e2e` | Browser tests: all of them in Chromium, the smoke test in Firefox and WebKit. |
| `pnpm deploy` | Build the page and deploy to Cloudflare Workers. |

## Deploy

Run `pnpm exec wrangler login` once, then `pnpm deploy`. The board then lives at `across-yet.<your-subdomain>.workers.dev`.

## Changing the hours

Edit `src/shared/service-record.ts`. Hours are minutes from midnight and half-open: a crossing that closes at 22:30 is already closed at 22:30. A temporary override has a start date, an end date and its own hours, all in Hong Kong dates. A change goes live with the next deploy.

## Data

Immigration Department (queue feed) and Transport Department (KMB and Long Win arrivals), Government of the Hong Kong Special Administrative Region, via DATA.GOV.HK. This project has no government endorsement.
