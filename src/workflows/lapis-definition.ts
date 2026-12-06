/**
 * Form model for a Lapis workflow file (`name`, `enabled`, `on`, `actions`).
 * Edits are applied to the existing YAML document so fields the form does not
 * model (`when`, `concurrency`, `env`, `retry`, further triggers) survive.
 */
import { isMap, isSeq, parseDocument, type Document } from "yaml";
import { readFilters, type BasesFilters } from "./bases-filters";

export const triggerKinds = ["manual", "schedule", "note", "query"] as const;
export type TriggerKind = (typeof triggerKinds)[number];

export type FormTrigger = {
  on: TriggerKind;
  /** schedule */
  cron?: string;
  every?: string;
  /** note: comma separated globs */
  paths?: string;
  /** query: a Bases filter, how often it is checked and when it fires */
  filters?: BasesFilters;
  mode?: "transition" | "nonempty" | "threshold";
  threshold?: number;
};

export type FormAction = {
  id: string;
  run: string;
  /** Whole seconds; written back as `Ns`. */
  timeout_seconds?: number;
};

export type FormDefinition = {
  name: string;
  enabled: boolean;
  trigger: FormTrigger;
  actions: FormAction[];
};

export const MAX_ACTIONS = 32;
const MAX_BYTES = 65536;

export function initialDefinition(): FormDefinition {
  return {
    name: "",
    enabled: true,
    trigger: { on: "manual" },
    actions: [{ id: "step", run: "echo hello", timeout_seconds: 300 }],
  };
}

export const triggerLabel = (t: FormTrigger) =>
  t.on === "manual"
    ? "Run manually"
    : t.on === "schedule"
      ? `Schedule ${t.cron ?? t.every ?? ""}`.trim()
      : t.on === "note"
        ? "Note changed"
        : t.filters
          ? `Bases filter ${t.mode === "nonempty" ? "has matches" : t.mode === "threshold" ? `reaches ${t.threshold ?? 1}` : "gains a match"}`
          : "Query condition met";

export const actionLabel = (a: FormAction) => a.run.split("\n")[0] ?? "";

function seconds(value: unknown): number | undefined {
  if (typeof value === "number") return value;
  const m = /^(\d+)\s*(ms|s|m|h)?$/.exec(String(value ?? "").trim());
  if (!m) return undefined;
  const n = Number(m[1]);
  return m[2] === "m"
    ? n * 60
    : m[2] === "h"
      ? n * 3600
      : m[2] === "ms"
        ? Math.ceil(n / 1000)
        : n;
}

function triggerOf(value: unknown): FormTrigger {
  if (value === "manual") return { on: "manual" };
  if (value && typeof value === "object") {
    const [kind, body] =
      Object.entries(value as Record<string, unknown>)[0] ?? [];
    const b = (body ?? {}) as Record<string, unknown>;
    if (kind === "schedule")
      return {
        on: "schedule",
        cron: b.cron as string | undefined,
        every: b.every as string | undefined,
      };
    if (kind === "note")
      return {
        on: "note",
        paths: Array.isArray(b.paths) ? b.paths.join(", ") : undefined,
      };
    if (kind === "query")
      return {
        on: "query",
        filters: readFilters(b.filters),
        mode: ["nonempty", "threshold"].includes(String(b.mode))
          ? (b.mode as FormTrigger["mode"])
          : "transition",
        threshold: typeof b.threshold === "number" ? b.threshold : undefined,
        every: typeof b.every === "string" ? b.every : undefined,
      };
    if (kind === "manual") return { on: "manual" };
  }
  throw Error("Choose a supported trigger: manual, schedule, note or query");
}

function document(text: string): Document {
  if (new TextEncoder().encode(text).length > MAX_BYTES)
    throw Error("Workflow YAML exceeds 64 KiB");
  const doc = parseDocument(text, { uniqueKeys: true });
  if (doc.errors.length) throw Error(doc.errors[0]!.message);
  return doc;
}

/** Reads the form model; a draft tolerates an empty name or no actions. */
export function readDefinition(text: string, draft = false): FormDefinition {
  const doc = document(text);
  const value = doc.toJS({ maxAliasCount: 16 }) as Record<
    string,
    unknown
  > | null;
  if (!value || typeof value !== "object")
    throw Error("A workflow is a YAML mapping");
  const name = typeof value.name === "string" ? value.name : "";
  if (!draft && !name.trim()) throw Error("Choose a name");
  const on = Array.isArray(value.on) ? value.on : [];
  if (!on.length && !draft) throw Error("Choose at least one trigger");
  const raw = Array.isArray(value.actions) ? value.actions : [];
  if (!raw.length && !draft) throw Error("Add at least one action");
  if (raw.length > MAX_ACTIONS)
    throw Error(`A workflow has at most ${MAX_ACTIONS} actions`);
  const ids = new Set<string>();
  const actions = raw.map((a: Record<string, unknown>) => {
    const id = String(a?.id ?? "");
    if (!draft && (!id || ids.has(id)))
      throw Error(`Action ids must be unique (${id || "empty"})`);
    ids.add(id);
    return {
      id,
      run: typeof a?.run === "string" ? a.run : "",
      timeout_seconds: seconds(a?.timeout),
    };
  });
  return {
    name,
    enabled: value.enabled !== false,
    trigger: on.length ? triggerOf(on[0]) : { on: "manual" },
    actions,
  };
}

function triggerNode(t: FormTrigger): unknown {
  const clean = (o: Record<string, unknown>) =>
    Object.fromEntries(
      Object.entries(o).filter(([, v]) => v !== undefined && v !== ""),
    );
  if (t.on === "manual") return "manual";
  if (t.on === "schedule")
    return { schedule: clean({ cron: t.cron, every: t.every }) };
  if (t.on === "note")
    return {
      note: clean({
        events: ["modify"],
        paths: t.paths
          ? t.paths
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
      }),
    };
  return {
    query: clean({
      type: "bases",
      filters: t.filters,
      mode: t.mode && t.mode !== "transition" ? t.mode : undefined,
      threshold: t.mode === "threshold" ? t.threshold : undefined,
      every: t.every,
    }),
  };
}

/** Writes the form model into `base`, keeping everything the form does not own. */
export function writeDefinition(def: FormDefinition, base = ""): string {
  // A new file starts from block-style keys so it stays readable.
  const doc = document(base.trim() ? base : "name: x\n");
  doc.set("name", def.name);
  if (def.enabled) doc.delete("enabled");
  else doc.set("enabled", false);
  const on = doc.get("on");
  const first = doc.createNode(triggerNode(def.trigger));
  if (isSeq(on) && on.items.length) on.items[0] = first;
  else doc.set("on", doc.createNode([triggerNode(def.trigger)]));
  const actions = doc.get("actions");
  const items = isSeq(actions) ? actions.items : [];
  const next = def.actions.map((a, i) => {
    const existing =
      items.find((n) => isMap(n) && n.get("id") === a.id) ?? items[i];
    const node = isMap(existing)
      ? existing
      : (doc.createNode({}) as never as import("yaml").YAMLMap);
    node.set("id", a.id);
    node.set("run", a.run);
    if (a.timeout_seconds && a.timeout_seconds !== 300)
      node.set("timeout", `${a.timeout_seconds}s`);
    else node.delete("timeout");
    return node;
  });
  doc.set("actions", doc.createNode(next));
  return doc.toString({ lineWidth: 0 });
}
