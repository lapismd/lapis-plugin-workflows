import { getContext, setContext } from "svelte";
import type { QueryCapability } from "./metadata-filters";

const KEY = Symbol("workflows.query-capability");

/** Supplies the vault properties and preview the filter editors use. */
export function provideQueryCapability(read: () => QueryCapability) {
  setContext(KEY, read);
}

const NONE: QueryCapability = { properties: [] };

export function queryCapability(): QueryCapability {
  return getContext<(() => QueryCapability) | undefined>(KEY)?.() ?? NONE;
}

/**
 * Reads the context during component setup and returns a getter. Call this at
 * the top level of a component, then read the result inside `$derived`.
 */
export function queryCapabilityReader(): () => QueryCapability {
  const read = getContext<(() => QueryCapability) | undefined>(KEY);
  return () => read?.() ?? NONE;
}
