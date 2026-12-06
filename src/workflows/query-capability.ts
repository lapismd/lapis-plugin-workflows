import { getContext, setContext } from "svelte";
import type { QueryCapability } from "./bases-filters";

const KEY = Symbol("workflows.query-capability");

/** Supplies what a query trigger may use; `null` means Bases is not enabled. */
export function provideQueryCapability(read: () => QueryCapability | null) {
  setContext(KEY, read);
}

export function queryCapability(): QueryCapability | null {
  return (
    getContext<(() => QueryCapability | null) | undefined>(KEY)?.() ?? null
  );
}
