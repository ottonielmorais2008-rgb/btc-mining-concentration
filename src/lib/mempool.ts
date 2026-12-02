import type { PoolBlocks } from "./concentration";

export type Window = "24h" | "1w";

export const WINDOWS: readonly { id: Window; label: string; long: string }[] = [
  { id: "24h", label: "24 hours", long: "the last 24 hours" },
  { id: "1w", label: "1 week", long: "the last week" },
];

export const MEMPOOL_BASE = "https://mempool.space/api/v1/mining/pools";

export function windowUrl(window: Window): string {
  return `${MEMPOOL_BASE}/${window}`;
}

export class MempoolError extends Error {
  constructor(
    message: string,
    readonly kind: "network" | "http" | "shape",
  ) {
    super(message);
    this.name = "MempoolError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate the mempool.space response. Only `pools[].name` and `pools[].blockCount`
 * are used. An empty `pools` array is valid and means "no data".
 */
export function parsePoolsResponse(raw: unknown): PoolBlocks[] {
  if (!isRecord(raw) || !Array.isArray(raw.pools)) {
    throw new MempoolError("Unexpected response: no pools list.", "shape");
  }
  return raw.pools.map((item, index) => {
    if (
      !isRecord(item) ||
      typeof item.name !== "string" ||
      item.name.trim() === "" ||
      typeof item.blockCount !== "number" ||
      !Number.isInteger(item.blockCount) ||
      item.blockCount < 0
    ) {
      throw new MempoolError(`Unexpected response: pool ${index + 1} is malformed.`, "shape");
    }
    return { name: item.name, blocks: item.blockCount };
  });
}

export async function fetchPools(
  window: Window,
  signal?: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<PoolBlocks[]> {
  let response: Response;
  try {
    response = await fetchImpl(windowUrl(window), { signal, headers: { Accept: "application/json" } });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new MempoolError("Could not reach mempool.space. Check your connection and try again.", "network");
  }
  if (!response.ok) {
    throw new MempoolError(`mempool.space answered with HTTP ${response.status}.`, "http");
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new MempoolError("mempool.space returned something that is not JSON.", "shape");
  }
  return parsePoolsResponse(body);
}
