import { describe, expect, it, vi } from "vitest";
import { MempoolError, fetchPools, parsePoolsResponse, windowUrl } from "../src/lib/mempool";

const sample = {
  pools: [
    { poolId: 45, name: "AntPool", blockCount: 33, rank: 1, slug: "antpool" },
    { poolId: 112, name: "Foundry USA", blockCount: 26, rank: 2, slug: "foundryusa" },
  ],
  blockCount: 59,
};

function reply(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  return vi.fn().mockResolvedValue({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  }) as unknown as typeof fetch;
}

describe("windowUrl", () => {
  it("points at the keyless mempool.space endpoints", () => {
    expect(windowUrl("24h")).toBe("https://mempool.space/api/v1/mining/pools/24h");
    expect(windowUrl("1w")).toBe("https://mempool.space/api/v1/mining/pools/1w");
  });
});

describe("parsePoolsResponse", () => {
  it("keeps only the name and block count", () => {
    expect(parsePoolsResponse(sample)).toEqual([
      { name: "AntPool", blocks: 33 },
      { name: "Foundry USA", blocks: 26 },
    ]);
  });

  it("accepts an empty pools list as no data", () => {
    expect(parsePoolsResponse({ pools: [] })).toEqual([]);
  });

  it.each([
    ["null", null],
    ["an array", []],
    ["no pools key", { blockCount: 3 }],
    ["pools not an array", { pools: "x" }],
    ["a pool without a name", { pools: [{ blockCount: 3 }] }],
    ["a blank name", { pools: [{ name: " ", blockCount: 3 }] }],
    ["a string count", { pools: [{ name: "A", blockCount: "3" }] }],
    ["a fractional count", { pools: [{ name: "A", blockCount: 1.5 }] }],
    ["a negative count", { pools: [{ name: "A", blockCount: -1 }] }],
  ])("rejects %s", (_label, body) => {
    expect(() => parsePoolsResponse(body)).toThrow(MempoolError);
  });
});

describe("fetchPools", () => {
  it("returns parsed pools", async () => {
    const fetchImpl = reply(sample);
    await expect(fetchPools("24h", undefined, fetchImpl)).resolves.toHaveLength(2);
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://mempool.space/api/v1/mining/pools/24h",
      expect.objectContaining({ headers: { Accept: "application/json" } }),
    );
  });

  it("reports a network failure", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new TypeError("Failed to fetch")) as unknown as typeof fetch;
    await expect(fetchPools("1w", undefined, fetchImpl)).rejects.toMatchObject({ kind: "network" });
  });

  it("reports an HTTP error with its status", async () => {
    const fetchImpl = reply({}, { ok: false, status: 503 });
    await expect(fetchPools("1w", undefined, fetchImpl)).rejects.toMatchObject({
      kind: "http",
      message: expect.stringContaining("503"),
    });
  });

  it("reports a body that is not JSON", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError("bad json");
      },
    }) as unknown as typeof fetch;
    await expect(fetchPools("24h", undefined, fetchImpl)).rejects.toMatchObject({ kind: "shape" });
  });

  it("passes an abort through instead of calling it a network error", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new DOMException("Aborted", "AbortError")) as unknown as typeof fetch;
    await expect(fetchPools("24h", undefined, fetchImpl)).rejects.toMatchObject({ name: "AbortError" });
  });
});
