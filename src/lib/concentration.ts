/** Pure logic: no network, no DOM. Everything here is unit tested. */

export const MAJORITY_THRESHOLD_PCT = 50;

export interface PoolBlocks {
  /** Display name of the pool, for example "Foundry USA". */
  name: string;
  /** Number of blocks the pool found in the window. */
  blocks: number;
}

export interface PoolShare extends PoolBlocks {
  /** Share of all blocks in the window, 0 to 100. */
  sharePct: number;
}

export interface Concentration {
  totalBlocks: number;
  /** Pools sorted by blocks, largest first. */
  pools: PoolShare[];
  /** Largest pool, or null when there is no data. */
  top: PoolShare | null;
  /** Pools that, taken from the largest down, first pass half of all blocks. */
  majorityPools: PoolShare[];
  /** Fewest pools whose combined blocks are strictly above 50%. 0 when there is no data. */
  majorityCount: number;
  /** Pools strictly above the alert threshold. Empty when nothing is above it. */
  alerts: PoolShare[];
}

/** Merge duplicate names, drop pools with no blocks, sort largest first (ties by name). */
export function normalizePools(pools: readonly PoolBlocks[]): PoolBlocks[] {
  const merged = new Map<string, number>();
  for (const pool of pools) {
    if (!Number.isFinite(pool.blocks) || pool.blocks <= 0) continue;
    merged.set(pool.name, (merged.get(pool.name) ?? 0) + pool.blocks);
  }
  return [...merged.entries()]
    .map(([name, blocks]) => ({ name, blocks }))
    .sort((a, b) => b.blocks - a.blocks || a.name.localeCompare(b.name));
}

/** Share of blocks per pool. The total is the sum of the pools, so shares always add up to 100. */
export function computeShares(pools: readonly PoolBlocks[]): { totalBlocks: number; pools: PoolShare[] } {
  const clean = normalizePools(pools);
  const totalBlocks = clean.reduce((sum, pool) => sum + pool.blocks, 0);
  if (totalBlocks === 0) return { totalBlocks: 0, pools: [] };
  return {
    totalBlocks,
    pools: clean.map((pool) => ({ ...pool, sharePct: (pool.blocks / totalBlocks) * 100 })),
  };
}

/**
 * Smallest group of pools that holds a strict majority. Uses integer maths
 * (blocks * 2 > total) so a pool at exactly 50% is not counted as a majority.
 */
export function majorityPools(pools: readonly PoolShare[], totalBlocks: number): PoolShare[] {
  if (totalBlocks <= 0) return [];
  const sorted = [...pools].sort((a, b) => b.blocks - a.blocks);
  const picked: PoolShare[] = [];
  let running = 0;
  for (const pool of sorted) {
    picked.push(pool);
    running += pool.blocks;
    if (running * 2 > totalBlocks) return picked;
  }
  return picked;
}

/** Pools strictly above the threshold (default 50%). Exactly 50% does not alert. */
export function poolsAboveThreshold(
  pools: readonly PoolShare[],
  totalBlocks: number,
  thresholdPct: number = MAJORITY_THRESHOLD_PCT,
): PoolShare[] {
  if (totalBlocks <= 0) return [];
  return pools.filter((pool) => (pool.blocks * 100) / totalBlocks > thresholdPct);
}

export function analyze(pools: readonly PoolBlocks[], thresholdPct: number = MAJORITY_THRESHOLD_PCT): Concentration {
  const { totalBlocks, pools: shares } = computeShares(pools);
  const majority = majorityPools(shares, totalBlocks);
  return {
    totalBlocks,
    pools: shares,
    top: shares[0] ?? null,
    majorityPools: majority,
    majorityCount: majority.length,
    alerts: poolsAboveThreshold(shares, totalBlocks, thresholdPct),
  };
}

/** Group the smallest pools into one "Other" bar so the chart stays readable. */
export function groupSmallPools(
  pools: readonly PoolShare[],
  maxBars: number,
): { bars: PoolShare[]; otherCount: number } {
  if (maxBars < 2 || pools.length <= maxBars) return { bars: [...pools], otherCount: 0 };
  const head = pools.slice(0, maxBars - 1);
  const tail = pools.slice(maxBars - 1);
  const blocks = tail.reduce((sum, pool) => sum + pool.blocks, 0);
  const sharePct = tail.reduce((sum, pool) => sum + pool.sharePct, 0);
  return { bars: [...head, { name: "Other", blocks, sharePct }], otherCount: tail.length };
}
