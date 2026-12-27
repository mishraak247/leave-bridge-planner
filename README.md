# Leave Bridge Planner — exact best long weekends for your leave

[![CI](https://github.com/mishraak247/leave-bridge-planner/actions/workflows/ci.yml/badge.svg)](https://github.com/mishraak247/leave-bridge-planner/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)](CHANGELOG.md)

**Most leave planners list long weekends and let you guess. This one proves the best plan.**
Give it your holiday list, how many leave days you will spend, and how many restricted
holidays you may take — it computes the mathematically optimal set of bridge days:
maximum total days inside holiday-anchored breaks, for exactly that budget.
Free, offline, no upload, English / हिन्दी / मराठी.

▶ **Try it in one click:** https://mishraak247.github.io/leave-bridge-planner/

![Leave Bridge Planner](docs/social-preview.svg)

## The 30-second demo

```console
$ node src/cli.mjs --leave 5 --restricted 2
Best plan: 10 breaks, 34 days off, 5 leave + 2 restricted used (optimal: true)
  2027-01-14 → 2027-01-17  4 days  leave: 2027-01-15  restricted: 2027-01-14
  2027-01-23 → 2027-01-26  4 days  [Republic Day]  leave: 2027-01-25
  2027-03-20 → 2027-03-23  4 days  [Holi]  no leave needed  restricted: 2027-03-22
  2027-03-26 → 2027-03-28  3 days  [Good Friday]  ...
```

(Real output, India Central Government 2027 preset. 5 leave + 2 restricted → 34 days off.)

Why exact matters: with **1** leave day in 2027, the longest single break is
Thu 15 – Mon 19 April (take Fri 16th, 5 days) — but Sat–Mon already counted, so it
only nets **+2** counted days. Taking Mon 25 January nets **+4**. A greedy
"longest break first" planner picks April; the exact optimiser picks January.
That difference is the whole product.

## Why existing tools fall short

- Long-weekend listicles and per-holiday planners show breaks one at a time;
  they never solve the budget problem across the whole year.
- The exact-optimiser APIs we found in Dec 2026 are paid per call and need your
  dates sent to a server.
- Restricted holidays (pick any 2 of 32, in Indian central-government service)
  are a second budget almost nobody models.
- Holiday data is country/state/office specific — so the list is yours to paste,
  with an India Central Government 2027 preset to start from.

## Features

- **Exact dynamic-programming optimiser** — days × leave budget × restricted
  budget × current run × holiday-anchor. Not greedy, not heuristic.
- **Holiday-anchored breaks only** — a plain weekend you pad with leave does
  not count as a bridge.
- **Any holiday list** — paste `YYYY-MM-DD Name` lines; any weekend pattern
  (Sat/Sun, Fri/Sat, …); configurable minimum break length.
- **Calendar export** — RFC 5545 `.ics`, one event per break, with a reminder
  14 days before each leave day so you actually apply in time.
- **EN / हिन्दी / मराठी**, accessible (aria-live results, focus-visible,
  reduced-motion), runs fully offline in the browser or Node ≥ 18.
- **Tested like maths, not vibes** — DP output is checked against exhaustive
  brute force on 200 random calendars, plus known-value, monotonicity,
  ICS and i18n-parity tests (10/10).

## Quickstart

```bash
git clone https://github.com/mishraak247/leave-bridge-planner
cd leave-bridge-planner
npm test
node src/cli.mjs --leave 8 --restricted 2 --ics my-2027.ics
node src/cli.mjs --holidays examples/india-2027.txt --leave 5 --json
```

## Library API

```js
import { planLeave, parseHolidayLines, toICS, INDIA_CENTRAL_2027 } from "leave-bridge-planner";

const plan = planLeave({
  start: "2027-01-01", end: "2027-12-31",
  holidays: INDIA_CENTRAL_2027,          // or parseHolidayLines(text)
  restricted: [{ date: "2027-03-22", name: "Holika Dahan" }],
  weekend: [0, 6],                        // Sun, Sat (JS weekday numbers)
  leaveBudget: 5, restrictedBudget: 2, minBreak: 3,
});
plan.breaks;          // [{start, end, length, leaveDates, restrictedDates, holidays}]
plan.totalBreakDays;  // 34
plan.optimal;         // true — reconstructed plan achieves the DP optimum
toICS(plan);          // RFC 5545 string
```

## Honest status

v0.1.0. The preset is the India Central Government gazetted list for 2027 as
published for Delhi/New Delhi offices (DoPT memorandum of 16 July 2026, as
reported by public planners in Dec 2026). Your state/office list will differ,
and moon-based festival dates can shift by a day — always check your own
office circular before booking travel. This tool optimises the list you give
it; it does not certify the list.

## Roadmap

- More verified presets (Indian states, other countries) with sources per list
- "Keep N leave days in reserve after June" constraint
- Multi-year planning and carry-over rules
- Shareable plan image

See [issues](https://github.com/mishraak247/leave-bridge-planner/issues).

## Contributing

Presets with a citable official source are the most valuable contribution.
See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md),
[SECURITY.md](SECURITY.md).

## Licence

MIT — see [LICENSE](LICENSE).
