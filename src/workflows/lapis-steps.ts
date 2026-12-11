/**
 * Step kinds the workflow editor can author and how their `with:` inputs map
 * between flat form text and YAML values. Unknown keys inside `with` are kept
 * by the writer, so a definition written by hand survives an edit.
 */
export const stepKinds = [
  "command",
  "delay",
  "webhook",
  "set-metadata",
] as const;
export type StepKind = (typeof stepKinds)[number];

export const webhookMethods = [
  "POST",
  "GET",
  "PUT",
  "PATCH",
  "DELETE",
] as const;

export const stepLabels: Record<StepKind, string> = {
  command: "Run a command",
  delay: "Wait",
  webhook: "Call a webhook",
  "set-metadata": "Set note metadata",
};

/** Flat form values; maps are `key: value` lines, lists are comma separated. */
export type StepInputs = {
  duration?: string;
  url?: string;
  method?: string;
  headers?: string;
  body?: string;
  path?: string;
  set?: string;
  remove?: string;
  only_if_missing?: boolean;
};

export const stepKind = (uses: unknown): StepKind =>
  stepKinds.includes(uses as StepKind) && uses !== "command"
    ? (uses as StepKind)
    : "command";

export function parseLines(text: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of (text ?? "").split("\n")) {
    const at = line.indexOf(":");
    if (at < 1) continue;
    const key = line.slice(0, at).trim();
    if (key) out[key] = line.slice(at + 1).trim();
  }
  return out;
}

export const formatLines = (value: unknown): string =>
  value && typeof value === "object" && !Array.isArray(value)
    ? Object.entries(value as Record<string, unknown>)
        .map(
          ([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`,
        )
        .join("\n")
    : "";

export const splitList = (text: string | undefined): string[] =>
  (text ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/** Reads `with:` into flat inputs for the given kind. */
export function readInputs(kind: StepKind, raw: unknown): StepInputs {
  const w = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const text = (v: unknown) => (typeof v === "string" ? v : undefined);
  if (kind === "delay") return { duration: text(w.duration) };
  if (kind === "webhook")
    return {
      url: text(w.url),
      method: text(w.method) ?? "POST",
      headers: formatLines(w.headers),
      body: typeof w.body === "string" ? w.body : undefined,
    };
  if (kind === "set-metadata")
    return {
      path: text(w.path),
      set: formatLines(w.set),
      remove: Array.isArray(w.remove) ? w.remove.join(", ") : undefined,
      only_if_missing: w.only_if_missing === true,
    };
  return {};
}

/** Values to write for a kind; empty entries are returned as `undefined`. */
export function writeInputs(
  kind: StepKind,
  i: StepInputs,
): Record<string, unknown> {
  const map = (t?: string) => {
    const v = parseLines(t);
    return Object.keys(v).length ? v : undefined;
  };
  const list = (t?: string) => {
    const v = splitList(t);
    return v.length ? v : undefined;
  };
  if (kind === "delay") return { duration: i.duration || undefined };
  if (kind === "webhook")
    return {
      url: i.url || undefined,
      method: i.method && i.method !== "POST" ? i.method : undefined,
      headers: map(i.headers),
      body: i.body || undefined,
    };
  if (kind === "set-metadata")
    return {
      path: i.path || undefined,
      set: map(i.set),
      remove: list(i.remove),
      only_if_missing: i.only_if_missing ? true : undefined,
    };
  return {};
}

export function defaultInputs(kind: StepKind): StepInputs {
  if (kind === "delay") return { duration: "30s" };
  if (kind === "webhook") return { url: "", method: "POST" };
  if (kind === "set-metadata") return { set: "status: reviewed" };
  return {};
}

export function stepSummary(
  kind: StepKind,
  run: string,
  i: StepInputs,
): string {
  if (kind === "delay") return `Wait ${i.duration || "…"}`;
  if (kind === "webhook")
    return `${i.method || "POST"} ${i.url || "(set a URL)"}`;
  if (kind === "set-metadata") {
    const keys = [
      ...Object.keys(parseLines(i.set)),
      ...splitList(i.remove).map((k) => `-${k}`),
    ];
    return `Set ${keys.join(", ") || "metadata"}`;
  }
  return run.split("\n")[0] ?? "";
}
