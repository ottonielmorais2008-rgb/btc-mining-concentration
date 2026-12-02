# Bitcoin Mining Concentration Monitor

**Live demo:** https://btc-mining-concentration.vercel.app
[![CI](https://github.com/ottonielmorais2008-rgb/btc-mining-concentration/actions/workflows/ci.yml/badge.svg)](https://github.com/ottonielmorais2008-rgb/btc-mining-concentration/actions/workflows/ci.yml)

![The Bitcoin Mining Concentration Monitor, with pool shares for the last 24 hours and the last week](docs/screenshot.png)

A read-only dashboard that shows which mining pools found the latest Bitcoin blocks. For the last 24 hours and the last week it charts each pool's share of blocks, raises an alert banner when a single pool is above 50%, and counts the fewest pools that together hold a majority.

It reads only public chain statistics from the keyless [mempool.space](https://mempool.space) API. There are no API keys, no wallet connection, and nothing is ever sent or signed.

## Why

Bitcoin's security depends on hashrate not being controlled by one party. Pool shares are an imperfect but visible proxy: if one pool produced more than half of recent blocks, that is worth knowing about. The idea is simple: compare public chain data with what a project claims, and flag a risk when the data disagrees. This app does that for mining.

## Features

- Share of blocks per pool for **24 hours** and **1 week**, side by side, as plain SVG bar charts on a fixed 0-100% scale with a marked 50% line.
- **Alert banner** when any single pool is strictly above 50% in either window. Exactly 50% does not alert.
- **Majority count**: the minimum number of pools whose shares add up to strictly more than 50%, with those pools highlighted in the chart.
- Honest states: a loading indicator, a clear message with a retry button when the network or API fails, a message when the response is empty, and a warning when only one of the two windows loaded.
- Response validation: a malformed payload is rejected instead of being charted.
- Very small pools are grouped into an "Other" bar so the chart stays readable.

## How it works

1. The browser requests `https://mempool.space/api/v1/mining/pools/24h` and `/1w` (the API allows cross-origin reads, so no backend is needed).
2. `parsePoolsResponse` validates the shape and keeps only each pool's name and block count.
3. `analyze` computes shares from the sum of the pools' blocks, so they always add up to 100%, then the majority count and any alerts. It uses integer comparisons (`blocks * 2 > total`) so the 50% boundary has no rounding error.

## Tech

- React 19, TypeScript, Vite
- Plain SVG charts, no chart library
- Vitest unit tests for the share calculation, the majority count, the 50% boundary, grouping small pools, response validation and the fetch error paths
- GitHub Actions: lint, typecheck, test and build on every push and pull request

```
src/lib/concentration.ts   Pure logic: shares, majority count, threshold alert
src/lib/mempool.ts         API URLs, response validation, fetch with error kinds
src/useWindowData.ts       Loads one window and exposes loading / error / ready
src/BarChart.tsx           SVG bar chart with the 50% line
src/Panel.tsx              One window: metrics, chart and states
tests/                     Vitest tests
```

## Limits

- A pool is not a single miner. Its members can leave at any time, and one pool can run several payout addresses.
- Short windows are noisy. A large share over 24 hours can be luck, which is why the week is shown next to it.
- This is an educational view, not a security rating, and not financial advice.
- It depends on mempool.space being reachable. If it is not, the app says so instead of showing stale numbers.

## Running it yourself

Requires Node.js 20.9+.

```bash
npm install
npm test
npm run dev
```

## License

[MIT](LICENSE)
