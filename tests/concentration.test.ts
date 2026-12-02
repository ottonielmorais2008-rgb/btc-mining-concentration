import { describe, expect, it } from "vitest";
import {
  analyze,
  computeShares,
  groupSmallPools,
  majorityPools,
  normalizePools,
  poolsAboveThreshold,
} from "../src/lib/concentration";

const pools = (...blocks: number[]) => blocks.map((b, i) => ({ name: `P${i + 1}`, blocks: b }));

describe("normalizePools", () => {
  it("drops empty and invalid pools, merges duplicates and sorts largest first", () => {
    const result = normalizePools([
      { name: "B", blocks: 2 },
      { name: "A", blocks: 5 },
      { name: "B", blocks: 4 },
      { name: "Zero", blocks: 0 },
      { name: "Neg", blocks: -3 },
      { name: "NaN", blocks: Number.NaN },
    ]);
    expect(result).toEqual([
      { name: "B", blocks: 6 },
      { name: "A", blocks: 5 },
    ]);
  });

  it("breaks ties by name so the order is stable", () => {
    expect(normalizePools([{ name: "b", blocks: 1 }, { name: "a", blocks: 1 }]).map((p) => p.name)).toEqual(["a", "b"]);
  });
});

describe("computeShares", () => {
  it("returns shares that add up to 100", () => {
    const { totalBlocks, pools: shares } = computeShares(pools(33, 26, 24, 14, 13, 29));
    expect(totalBlocks).toBe(139);
    expect(shares.reduce((s, p) => s + p.sharePct, 0)).toBeCloseTo(100, 10);
    expect(shares[0]).toMatchObject({ name: "P1", blocks: 33 });
    expect(shares[0]!.sharePct).toBeCloseTo((33 / 139) * 100, 10);
  });

  it("returns an empty result for no data", () => {
    expect(computeShares([])).toEqual({ totalBlocks: 0, pools: [] });
    expect(computeShares(pools(0, 0))).toEqual({ totalBlocks: 0, pools: [] });
  });
});

describe("majorityPools", () => {
  it("counts the fewest pools above 50%", () => {
    const { totalBlocks, pools: shares } = computeShares(pools(30, 25, 20, 15, 10));
    // 30 + 25 = 55 of 100
    expect(majorityPools(shares, totalBlocks).map((p) => p.name)).toEqual(["P1", "P2"]);
  });

  it("is one pool when a single pool is above 50%", () => {
    const { totalBlocks, pools: shares } = computeShares(pools(51, 30, 19));
    expect(majorityPools(shares, totalBlocks)).toHaveLength(1);
  });

  it("does not count exactly 50% as a majority", () => {
    const { totalBlocks, pools: shares } = computeShares(pools(50, 30, 20));
    expect(majorityPools(shares, totalBlocks)).toHaveLength(2);
  });

  it("needs every pool when they are equal and even in number", () => {
    const { totalBlocks, pools: shares } = computeShares(pools(1, 1));
    expect(majorityPools(shares, totalBlocks)).toHaveLength(2);
  });

  it("handles a single pool and no data", () => {
    const one = computeShares(pools(7));
    expect(majorityPools(one.pools, one.totalBlocks)).toHaveLength(1);
    expect(majorityPools([], 0)).toEqual([]);
  });

  it("does not depend on the order it is given", () => {
    const { totalBlocks, pools: shares } = computeShares(pools(10, 40, 20, 30));
    expect(majorityPools([...shares].reverse(), totalBlocks)).toHaveLength(2);
  });
});

describe("poolsAboveThreshold", () => {
  it("alerts only on a pool strictly above 50%", () => {
    const above = computeShares(pools(51, 49));
    expect(poolsAboveThreshold(above.pools, above.totalBlocks).map((p) => p.name)).toEqual(["P1"]);
    const equal = computeShares(pools(50, 50));
    expect(poolsAboveThreshold(equal.pools, equal.totalBlocks)).toEqual([]);
    const below = computeShares(pools(49, 48, 3));
    expect(poolsAboveThreshold(below.pools, below.totalBlocks)).toEqual([]);
  });

  it("accepts another threshold", () => {
    const { totalBlocks, pools: shares } = computeShares(pools(35, 33, 32));
    expect(poolsAboveThreshold(shares, totalBlocks, 33)).toHaveLength(1);
  });

  it("never alerts without data", () => {
    expect(poolsAboveThreshold([], 0)).toEqual([]);
  });
});

describe("analyze", () => {
  it("combines the pieces for a typical day", () => {
    const result = analyze(pools(33, 26, 24, 14, 13, 13, 8, 4, 3, 1));
    expect(result.totalBlocks).toBe(139);
    expect(result.top?.name).toBe("P1");
    expect(result.majorityCount).toBe(3);
    expect(result.alerts).toEqual([]);
  });

  it("raises an alert for a dominant pool", () => {
    const result = analyze(pools(60, 20, 20));
    expect(result.alerts.map((p) => p.name)).toEqual(["P1"]);
    expect(result.majorityCount).toBe(1);
  });

  it("is empty and honest when there are no blocks", () => {
    expect(analyze([])).toEqual({
      totalBlocks: 0,
      pools: [],
      top: null,
      majorityPools: [],
      majorityCount: 0,
      alerts: [],
    });
  });
});

describe("groupSmallPools", () => {
  const { pools: shares } = computeShares(pools(40, 20, 15, 10, 8, 5, 2));

  it("keeps everything when it fits", () => {
    expect(groupSmallPools(shares, 10)).toEqual({ bars: shares, otherCount: 0 });
  });

  it("folds the smallest pools into Other and keeps the total", () => {
    const { bars, otherCount } = groupSmallPools(shares, 4);
    expect(bars.map((b) => b.name)).toEqual(["P1", "P2", "P3", "Other"]);
    expect(otherCount).toBe(4);
    expect(bars[3]!.blocks).toBe(25);
    expect(bars.reduce((s, b) => s + b.sharePct, 0)).toBeCloseTo(100, 10);
  });
});
