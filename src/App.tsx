import { Panel } from "./Panel";
import { MAJORITY_THRESHOLD_PCT, type PoolShare } from "./lib/concentration";
import { WINDOWS } from "./lib/mempool";
import { useWindowData, type WindowState } from "./useWindowData";

const SOURCE_URL = "https://github.com/ottonielmorais2008-rgb/btc-mining-concentration";

function alertsOf(state: WindowState): PoolShare[] {
  return state.status === "ready" ? state.data.alerts : [];
}

export function App() {
  const day = useWindowData("24h");
  const week = useWindowData("1w");
  const results = { "24h": day, "1w": week } as const;

  const alerts = WINDOWS.flatMap((w) =>
    alertsOf(results[w.id].state).map((pool) => ({ window: w, pool })),
  );
  const loading = day.state.status === "loading" || week.state.status === "loading";
  const anyReady = day.state.status === "ready" || week.state.status === "ready";
  const allReady = day.state.status === "ready" && week.state.status === "ready";

  const reloadAll = () => {
    day.reload();
    week.reload();
  };

  return (
    <main className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">Read-only · public data</p>
          <h1>Bitcoin Mining Concentration Monitor</h1>
          <p className="lede">
            Which mining pools found the latest blocks, and how few of them would it take to hold a majority?
            Shares come straight from mempool.space. No keys, no wallet, nothing is sent anywhere.
          </p>
        </div>
        <button type="button" className="primary" onClick={reloadAll} disabled={loading}>
          {loading ? "Loading…" : "Refresh"}
        </button>
      </header>

      {alerts.length > 0 && (
        <div className="banner banner-alert" role="alert">
          <strong>Concentration alert.</strong>{" "}
          {alerts.map(({ window, pool }) => `${pool.name} found ${pool.sharePct.toFixed(1)}% of blocks in ${window.long}`).join("; ")}
          . A single pool above {MAJORITY_THRESHOLD_PCT}% could, in theory, out-mine everyone else combined.
        </div>
      )}
      {alerts.length === 0 && allReady && (
        <div className="banner banner-ok" role="status">
          <strong>No alert.</strong> No single pool found more than {MAJORITY_THRESHOLD_PCT}% of blocks in either window.
        </div>
      )}
      {alerts.length === 0 && !allReady && anyReady && (
        <div className="banner banner-warn" role="status">
          No alert in the data that loaded, but one window is missing, so this is not a full check.
        </div>
      )}

      <div className="grid">
        {WINDOWS.map((w) => (
          <Panel key={w.id} window={w.id} title={w.label} state={results[w.id].state} onRetry={results[w.id].reload} />
        ))}
      </div>

      <section className="notes">
        <h2>How to read this</h2>
        <ul>
          <li>
            <strong>Share of blocks</strong> is the number of blocks a pool found divided by all blocks counted in the
            window. Pool shares are a proxy for hashrate, and they are noisy over short windows.
          </li>
          <li>
            <strong>Pools for a majority</strong> is the fewest pools whose shares add up to strictly more than
            {" "}{MAJORITY_THRESHOLD_PCT}%.
          </li>
          <li>
            A pool is not a single miner: its members can leave at any time, and many pools run several payout
            addresses. This is an educational view, not a security rating.
          </li>
        </ul>
      </section>

      <footer className="footer small muted">
        Data: <a href="https://mempool.space/graphs/mining/pools" target="_blank" rel="noreferrer">mempool.space mining pools</a>{" "}
        (<code>/api/v1/mining/pools/24h</code> and <code>/1w</code>). Source code:{" "}
        <a href={SOURCE_URL} target="_blank" rel="noreferrer">GitHub</a>.
      </footer>
    </main>
  );
}
