// Storage key kept stable so previously saved pane widths survive.
export const historyLayoutKey = "jj-store/layout/v1/agent-inbox/sessions";

export function loadHistoryWidth(storage?: Storage): number | undefined {
  try {
    const value = JSON.parse(storage?.getItem(historyLayoutKey) ?? "null");
    return value?.version === 1 &&
      value.panel === "agent-sessions" &&
      typeof value.width === "number" &&
      Number.isFinite(value.width)
      ? Math.min(480, Math.max(224, value.width))
      : undefined;
  } catch {
    return undefined;
  }
}
export function saveHistoryWidth(
  storage: Storage | undefined,
  width: number | undefined,
) {
  try {
    storage?.setItem(
      historyLayoutKey,
      JSON.stringify({
        version: 1,
        panel: "agent-sessions",
        width: width ?? null,
      }),
    );
  } catch {
    /* Layout remains usable when device storage is unavailable. */
  }
}
