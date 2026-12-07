import { untrack } from "svelte";

/**
 * Section disclosure state, adapted from jj-store: kept for the life of the page
 * (no route-keyed storage), with the same `{ open }` accessor.
 */
const flags = new Map<string, boolean>();
let version = $state(0);
export function sectionDisclosure(
  section: () => readonly string[],
  fallback = true,
) {
  return {
    get open() {
      void version;
      return flags.get(section().join("\u0000")) ?? fallback;
    },
    set open(value: boolean) {
      untrack(() => {
        flags.set(section().join("\u0000"), value);
        version++;
      });
    },
  };
}
