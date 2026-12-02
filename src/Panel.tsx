import { BarChart } from "./BarChart";
import { groupSmallPools, MAJORITY_THRESHOLD_PCT } from "./lib/concentration";
import type { Window } from "./lib/mempool";
import type { WindowState } from "./useWindowData";

const MAX_BARS = 12;

interface Props {
  window: Window;
  title: string;
  state: WindowState;
  onRetry: () => void;
}

export function Panel({ window, title, state, onRetry }: Props) {
  return (
    <section className="panel" aria-labelledby={`h-${window}`} aria-busy={state.status === "loading"}>
      <h2 id={`h-${window}`}>{title}</h2>
      {state.status === "loading" && (
        <div className="status" role="status">
          <span className="spinner" aria-hidden="true" /> Loading blocks from mempool.space…
        </div>
      )}
      {state.status === "error" && (
        <div className="status status-error" role="alert">
          <p>{state.message}</p>
          <button type="button" onClick={onRetry}>Try again</button>
        </div>
      )}
      {state.status === "ready" && state.data.totalBlocks === 0 && (
        <div className="status" role="status">
          <p>mempool.space returned no mined blocks for this window, so there is nothing to chart yet.</p>
          <button type="button" onClick={onRetry}>Reload</button>
        </div>
      )}
      {state.status === "ready" && state.data.totalBlocks > 0 && (() => {
        const { data } = state;
        const { bars, otherCount } = groupSmallPools(data.pools, MAX_BARS);
        const majorityNames = new Set(data.majorityPools.map((p) => p.name));
        // In a very fragmented window the majority can reach into the grouped tail.
        if (otherCount > 0 && data.majorityCount > bars.length - 1) majorityNames.add("Other");
        const top = data.top!;
        return (
          <>
            <dl className="metrics">
              <div>
                <dt>Blocks counted</dt>
                <dd>{data.totalBlocks}</dd>
              </div>
              <div>
                <dt>Largest pool</dt>
                <dd>
                  {top.sharePct.toFixed(1)}%
                  <span className="sub">{top.name}</span>
                </dd>
              </div>
              <div>
                <dt>Pools for a majority</dt>
                <dd>
                  {data.majorityCount}
                  <span className="sub">{data.majorityCount === 1 ? "pool holds" : "pools hold"} over {MAJORITY_THRESHOLD_PCT}%</span>
                </dd>
              </div>
            </dl>
            <BarChart
              bars={bars}
              majorityNames={majorityNames}
              label={`Share of blocks by pool, ${title}. Largest is ${top.name} at ${top.sharePct.toFixed(1)} percent.`}
            />
            <p className="legend small muted">
              <span className="swatch swatch-majority" /> pools that together pass 50%
              <span className="swatch swatch-rest" /> other pools
              {otherCount > 0 && <> · {otherCount} smallest pools are grouped as "Other"</>}
            </p>
            <p className="small muted">
              Updated {new Date(state.fetchedAt).toISOString().slice(11, 19)} UTC
            </p>
          </>
        );
      })()}
    </section>
  );
}
