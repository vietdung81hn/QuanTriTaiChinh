import { createContext, useContext, useEffect } from "react";

/** Lightweight description of what the user is currently looking at, sent to the
 * AI assistant as a default hint (e.g. { report: "debt", year: 2026, month: 1 }). */
export type PageContextValue = Record<string, unknown> | null;

type PageContextStore = {
  context: PageContextValue;
  setContext: (value: PageContextValue) => void;
  charts: Record<string, unknown>;
  registerChart: (key: string, data: unknown) => void;
  unregisterChart: (key: string) => void;
};

export const PageContext = createContext<PageContextStore>({
  context: null,
  setContext: () => {},
  charts: {},
  registerChart: () => {},
  unregisterChart: () => {},
});

export function usePageContext(): PageContextValue {
  return useContext(PageContext).context;
}

/** Report pages call this to register the kỳ/bộ lọc they are showing. Clears on unmount. */
export function useSetPageContext(value: PageContextValue, deps: unknown[] = []): void {
  const { setContext } = useContext(PageContext);
  useEffect(() => {
    setContext(value);
    return () => setContext(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Chart components call this to register their rendered data with the AI context.
 * Data is merged under `charts[key]` in the system prompt.
 * Automatically unregisters when the component unmounts (e.g. tab switch).
 *
 * @param key   Stable identifier, e.g. "bcg_matrix", "cashflow_chart"
 * @param data  The data currently rendered — keep concise (no raw time-series)
 * @param deps  Re-register when these change (same as useEffect deps)
 */
export function useRegisterChartData(key: string, data: unknown, deps: unknown[] = []): void {
  const { registerChart, unregisterChart } = useContext(PageContext);
  useEffect(() => {
    if (data != null) registerChart(key, data);
    return () => unregisterChart(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
