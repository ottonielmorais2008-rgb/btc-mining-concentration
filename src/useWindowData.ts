import { useCallback, useEffect, useState } from "react";
import { analyze, type Concentration } from "./lib/concentration";
import { fetchPools, type Window } from "./lib/mempool";

export type WindowState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: Concentration; fetchedAt: number };

/** Loads one window from mempool.space and exposes a reload function. */
export function useWindowData(window: Window): { state: WindowState; reload: () => void } {
  const [state, setState] = useState<WindowState>({ status: "loading" });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    fetchPools(window, controller.signal)
      .then((pools) => {
        setState({ status: "ready", data: analyze(pools), fetchedAt: Date.now() });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          status: "error",
          message: error instanceof Error ? error.message : "Something went wrong while loading the data.",
        });
      });
    return () => controller.abort();
  }, [window, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { state, reload };
}
