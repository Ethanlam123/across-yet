# Across yet

A one-page board for crossing between Hong Kong and Shenzhen. It shows whether two crossings are open, what Hong Kong Immigration last reported and when, and when the next buses on one KMB, Long Win, Citybus or New Lantao Bus route arrive. Under the two cards sit the selectors that change them, then a strip shows the other crossings at a glance, and each card also shows its status for the other direction. The crossing cards and the strip do not move when the data arrives or a status changes. A train section shows the next East Rail trains to Lo Wu and Lok Ma Chau, and the published last train.

The requirements, the evidence behind them and every decision are in [HK-SZ-Crossing-Assistant-PRD.md](HK-SZ-Crossing-Assistant-PRD.md).

## What it is made of

- `api/reading.ts`: the file Vercel runs as the route `GET /api/reading`. It hands over the handler below.
- `src/worker/`: the handler for `GET /api/reading`. It fetches the Immigration Department feed, validates it and shares one fetch for 60 seconds. `?fresh=1` is the Update control.
- `src/shared/`: the rules with no input or output of their own: the service record (crossings, hours, links), feed parsing, opening hours and band labels.
- `src/client/`: the page's logic. The My bus section reads the KMB and Long Win feed straight from the browser, and for a route it does not list the Citybus feed and then the New Lantao Bus feed. The My train section reads MTR's next-train feed the same way.
- `public/`: the HTML and the stylesheets. `public/app.js` is built from `src/client/main.ts` and is not committed. The response headers are in `vercel.json`.
- `scripts/handler.mjs`: the reading route's handler bundled in memory, so Node can run it without a deploy.
- `scripts/dev-server.mjs`: a local stand-in for Vercel that needs no login. It serves the page and the route.
- `scripts/sample.mjs`: asks the board's route for the queue feed once and prints the answer as one line. `.github/workflows/sampler.yml` runs it every five minutes, six times a day, and keeps each run's lines as a run artifact. Nothing is pushed and the board is not changed.
- `e2e/`: the Playwright tests, with every feed mocked and a fixed Hong Kong clock.

## Commands

| Command | What it does |
| --- | --- |
| `pnpm install` | Install the tools. Needs pnpm 11 or later. |
| `pnpm exec playwright install chromium firefox webkit` | Install the browsers for the end-to-end tests. Once is enough. |
| `pnpm dev` | Build the page and serve it at http://localhost:8787. |
| `pnpm check` | Type check, lint, format check and unit tests. |
| `pnpm coverage` | Unit tests with coverage. The threshold is 80%. |
| `pnpm test:e2e` | Browser tests: all of them in Chromium, the smoke test in Firefox and WebKit. A second checkout can use another address: `BOARD_URL=http://localhost:8797 pnpm test:e2e`. |
| `pnpm run deploy` | Deploy to Vercel and publish to the project's live address. Vercel builds the page itself. |

GitHub Actions runs the type check, lint, format check, unit tests with coverage and the browser tests on every push and pull request. See [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Deploy

The board lives at [across-yet.vercel.app](https://across-yet.vercel.app). Run `pnpm exec vercel login` once, then `pnpm exec vercel link --yes --project across-yet` once in each checkout, then `pnpm run deploy`. Vercel builds the page and runs the route in its Hong Kong region. For a preview address instead, run `pnpm exec vercel deploy` without `--prod`.

Vercel keeps import paths as written, so the files behind the route (`api/reading.ts` and `src/worker/`) import each other with a `.js` extension although they are `.ts`. The browser script keeps `.ts`, because esbuild bundles it.

## Changing the hours

Edit `src/shared/service-record.ts`. Hours are minutes from midnight and half-open: a crossing that closes at 22:30 is already closed at 22:30. A temporary override has a start date, an end date and its own hours, all in Hong Kong dates. A change goes live with the next deploy. The `portNames` of a crossing are the names the bus feeds use for it. The My bus section reads them to tell which way of a route is towards the port, so a new bus route to a crossing may need its feed's name for the port there.

The last-train times are a table in `src/client/train.ts`, copied from [MTR's service hours search](https://www.mtr.com.hk/en/customer/services/service_hours_search.php). Re-check it before holidays, when MTR can extend the East Rail Line, and change the date in the section's credit line in `src/client/i18n.ts`.

## Data

Immigration Department (queue feed) and Transport Department (KMB and Long Win arrivals), Government of the Hong Kong Special Administrative Region, Citybus and New Lantao Bus (their arrivals), and MTR Corporation (next trains), via DATA.GOV.HK. This project has no government endorsement.
