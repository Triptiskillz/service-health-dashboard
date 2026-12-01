# Service health dashboard

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

**Live demo: https://service-dashboard-woad.vercel.app** · API: [`/api/summary`](https://service-dashboard-woad.vercel.app/api/summary?service=search) · [`/api/health`](https://service-dashboard-woad.vercel.app/api/health)

The page an operations lead opens first thing each morning. It answers: **is anything getting worse, what does it cost, and where should I look?**

Covers 30 days of usage for 8 services (`data/service-usage.json`). Built with **Next.js 16 (App Router), React 19 and TypeScript (strict mode)**.

## In short

- **What it is:** a one-page dashboard. The first line says whether anything is wrong, in one sentence.
- **How to run it:** `npm start`, then open the URL it prints. The first run installs and builds. `npm test` runs 31 tests.
- **What it found:** **search** has been getting slower and failing more often since **Oct 21**: failures 3.2× and speed 3.3× worse than the week before. The other 7 services look normal.
- **What was wrong in the data:** a duplicate row, a service name in the wrong case, a row filed under the wrong service, two missing speed values, and one negative cost. Each is fixed or set aside (never guessed) and listed on the page.
- **What I'd change next:** the all-services numbers look worse mainly because of search. The page should say that, instead of making it look like a problem across every service.

Terms used on the page: **failed requests** = share of requests that returned an error. **Speed (slowest 5%)** = p95 latency: 95% of requests were faster than this. **This week** = the last 7 days of the selected range, compared with the 7 days before.

## Run it

```bash
npm start        # one command: installs deps if missing, builds if needed, serves in production mode
```

It prints the URL: http://localhost:3000, or the next free port if 3000 is taken. `PORT=4000 npm start` picks a port; if that port is taken, it exits with a clear message. Needs **Node 22 or newer**.

| Command | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm test` | 31 tests (Vitest) |
| `npm run check` | Lint + type check + tests, the same as CI before the build |
| `npm run build` / `npm run serve` | Plain `next build` / `next start` |

## What's on the page (in reading order)

1. **Status banner.** One sentence: "1 of 8 services needs attention: search is getting slower and failing more often since Oct 21." It turns green when nothing is wrong.
2. **Problems today.** One card per flagged service, showing before → after numbers, the day the problem started, and a trend line for each problem metric. A service is flagged when, compared with the previous 7 days, its failure rate is up 50% or more (and by at least 0.1 percentage points), its p95 is up 30% or more, or its cost is up 30% or more. It's marked *Urgent* once a metric has doubled.
3. **Three numbers** for the selection (this week, with last week's value and the change): **failed requests** (is it broken?), **speed** (is it slow?), **cost** (is it costing more?).
4. **Day by day.** Two charts: failure rate and p95. They're separate charts rather than one chart with two y-axes. The current week is shaded, a marker shows the day the problem started, and hovering shows the value for each day.
5. **Service by service.** A table with a Status column, the week-over-week change for each metric, and a 30-day trend line. Flagged services are listed first. Clicking a row or pressing Enter focuses that service.
6. **Data fixes.** Every change the cleaning step made, with its date and service.

**Filters:** service, date range, and text search over service and region. Filters are kept in the URL (`/?service=search&from=2026-10-10`), so a view can be shared as a link, and the server renders exactly that view. Light and dark mode follow the system setting.

## API

| Route | Returns | Rendering |
|---|---|---|
| `GET /api/summary?service=&from=&to=` | headline, daily series, per-service table, alerts | dynamic (reads the query) |
| `GET /api/meta` | services, date range, data issues, thresholds | static: prerendered at build time |
| `GET /api/health` | `{ status, rows, issues }` | dynamic (always live) |

Bad input (an unknown service, a malformed date, `from` after `to`) returns **400** with a readable `error`.

## Data problems I found and what I did

I profiled the file before writing any UI (`lib/clean.ts`; each case has a test).

| Problem | Where | What I did |
|---|---|---|
| Exact duplicate row | payments-api, Oct 12 | Dropped the copy. |
| Service name in the wrong case | `Payments-API` | Trimmed and lowercased all names. |
| **Row with the wrong label.** After the name fix, `Payments-API` on Oct 19 clashes with the real payments-api row for that day. Its numbers (588k requests, 46 ms, $147) look like web-gateway, not payments (about 90k requests, about 180 ms), and **web-gateway is missing exactly Oct 19**. | 1 row | Moved it to web-gateway. The rule isn't specific to this row: when two rows clash, keep the one that looks like its service. Move the other only to a service that **has no row that day** and whose median daily volume it matches within ±35%. If no service matches, set the row aside and don't guess. |
| `p95_ms: null` | media-resize Oct 5, auth-api Oct 15 | Kept the row, because its requests and errors are fine. Left out of latency figures. Never counted as 0, which would make latency look better than it is. |
| Negative cost (−130.28) | search, Oct 9 | Left out of cost totals and flagged. The daily cost chart shows a gap that day instead of a misleading dip. It's probably a flipped sign, but I didn't guess the value. |
| Missing days | found automatically | Reported and not filled in. The only gap in this file is the web-gateway day above, which the label fix fills. |
| Bad rows: bad date, non-numbers, more errors than requests | none in this file | Dropped and reported. Covered by tests. |

Result: 241 raw rows become 240 clean ones, exactly 30 days for each of the 8 services.

## Decisions and trade-offs

| Decision | Why | What it costs |
|---|---|---|
| **Next.js App Router with server rendering** | The first view arrives fully rendered: the problem sentence is in the HTML, with no loading flash. Pages and API share one typed codebase. This is how a production team would ship it. | `npm install` and a build step. `npm start` hides both behind one command. |
| **Filters in the URL; the server re-renders on change** (`router.replace` inside a transition, with `useOptimistic` for the controls) | One source of truth, shareable links, and no client-side data fetching or state library. The old view stays on screen, dimmed, until the new one arrives. | A round trip to the server per filter change. Fine at this size. |
| **Cache Components / Partial Prerendering** (Next 16) | The page shell and skeleton are static. Only the part that depends on the filters streams per request. `/api/meta` is fully static. | The filter-dependent part must sit inside `<Suspense>`, which is the model's intent. |
| **Dataset imported at build time** | No runtime file access (Next warned that reading files at runtime traces the whole project into the server bundle). A malformed file fails the build, not the live site. Cleaned once per server process. | Changing the data means rebuilding. Right for a bundled file; a live feed would be a data source instead (see below). |
| **All logic in pure `lib/` modules; route handlers and the page are thin** | The numbers on screen and in the API come from the same tested functions. | None that matter here. |
| **SVG charts by hand, no chart library** | Two simple line charts. Full control of the onset marker, gaps for missing days, the shaded week and accessible labels. No extra dependency. | More code than a library call. With more chart types, I'd use one. |
| **Fixed 7-day windows** | Compares like with like. Requests drop about 40% at weekends, and a 7-day window always contains one weekend, so the dip doesn't show up as a false change. | A problem that starts mid-week is diluted at first. The "since" date makes up for that. |
| **"Since" baseline = all days before this week** | My first version used only last week as the baseline and said "since Oct 22". That week already included the first bad day. | Needs about 2 weeks of history. With less, the page shows no comparison rather than a misleading one. |
| **p95 across days or services = request-weighted average of daily p95** | True percentiles can't be rebuilt from daily p95s. | It's an approximation, and the page says so. |
| **Never guess a value** (no sign flips, no filling gaps, no 0 for null) | A dashboard someone acts on must not invent data. | Some totals have a missing day. The page states how many. |
| **All thresholds in `lib/config.ts`** | One place to tune them, and the UI receives the same values from the server. | Thresholds are the same for every service (see below). |
| **Fixed `en-US` locale and UTC in all formatting** | Server-rendered HTML and the browser must produce identical text, or React reports a hydration mismatch. | Dates aren't localised to the viewer. |

**Assumptions:** each row is one service-day; `errors` is a subset of `requests`; "today" is the latest date in the data, not the real current date; cost is in USD per day.

**Left out on purpose:** auth, a database, a UI component library, and Tailwind. None of them help the lead decide anything in 10 minutes.

## How I checked my work

- **31 tests** (Vitest) in four suites:
  - `clean.test.ts`: one test per data problem, plus the real file end to end (240 rows, 30 days for each service, the moved row now under web-gateway).
  - `metrics.test.ts`: error-rate maths, nulls not counted as zero, a day with bad cost shown as a gap, the detector on made-up data and on the real file (only search, since Oct 21), no false alarm before Oct 21, no comparison with too little history, and the service filter not hiding alerts.
  - `api.test.ts`: calls the real **route handlers**. Covers health, meta, summary and date filters, `no-store` caching, and a 400 for each kind of bad input.
  - `format.test.ts`: the "normal" band, the up-is-worse wording, merging alerts per service, and UTC date formatting.
- **CI** (GitHub Actions) runs on Node 22 and 24: lint, type check, tests, production build, then starts the server and checks `/api/health` and that the rendered page contains the alert.
- **Drove a real browser** (headless Chrome via the DevTools protocol): pick a service → URL and page update; click a table row → focuses that service; set To = Oct 15 → "All 8 services look normal"; table search; Reset; hover tooltip. **No console or hydration errors.**
- **Checked the numbers by hand first.** I worked out search's daily failure rate and p95 separately before writing the detector. That's how I caught the "Oct 22" error above.
- **Looked at the page** at desktop width and at 390px phone width, in light and dark mode.

## What I'd change with more time

- **Exclude flagged services from the all-services numbers, or show the split.** Right now "all services p95 +89%" is almost all search. A lead could read it as a platform-wide problem.
- **Thresholds for each service, based on each service's own variation.** reports at about 1 s p95 is normal; search at 1 s is not. A fixed +30% treats a noisy service and a stable one the same.
- **Live data:** replace the bundled file with a data source, clean each day as it arrives (with `'use cache'` and tag-based revalidation), and alert on new *data* problems, not just performance problems.
- **Playwright tests in CI** for the browser flows I checked by script above.

## Layout

```
app/page.tsx              server component: reads URL filters, renders inside <Suspense>
app/api/*/route.ts        summary (dynamic), meta (static), health (always live)
app/error.tsx             error boundary with retry
components/               Dashboard (client: filters ↔ URL), StatusBanner, ProblemCards,
                          MetricTiles, TrendChart (client: resize + hover), ServiceTable, DataFixes
lib/types.ts              shared types: data rows, issues, API responses
lib/config.ts             every threshold and window size
lib/clean.ts              data cleaning (pure)
lib/metrics.ts            totals, 7-day windows, "needs attention" detector (pure)
lib/api.ts                filter validation + response building (pure, used by routes and page)
lib/data.ts               bundled dataset, cleaned once
lib/format.ts             display formatting (fixed locale, UTC)
scripts/start.mjs         one-command start: install → build → serve on a free port
tests/                    Vitest suites
data/                     the provided dataset
```

## How this was built

<!-- Fill in honestly: the brief asked for Codex. Say which tool(s) you used and where you pushed back. -->
