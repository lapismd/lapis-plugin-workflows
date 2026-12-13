/**
 * Form model for a Lapis workflow file (`name`, `enabled`, `on`, `actions`).
 * Edits are applied to the existing YAML document so fields the form does not
 * model (`concurrency`, `env`, `retry`, unknown keys and comments) survive.
 */
import {
  isMap,
  isNode,
  isSeq,
  parseDocument,
  type Document,
  type YAMLMap,
} from "yaml";
import { readFilters, type MetadataFilters } from "./metadata-filters";
import {
  defaultInputs,
  readInputs,
  splitList,
  stepKind,
  stepSummary,
  writeInputs,
  type StepInputs,
  type StepKind,
} from "./lapis-steps";

export const noteEvents = ["create", "modify", "delete", "rename"] as const;
export type NoteEvent = (typeof noteEvents)[number];
/** Per-note criteria: a metadata filter or a read-only SQL query. */
export type NoteCriteria = {
  filters?: MetadataFilters;
  sql?: string;
  /** Which one is saved; the other stays in the form while editing. */
  source: "filters" | "sql";
};

export const triggerKinds = [
  "manual",
  "schedule",
  "note",
  "query",
  "plugin",
] as const;
export type TriggerKind = (typeof triggerKinds)[number];

export type FormTrigger = {
  on: TriggerKind;
  /** schedule */
  cron?: string;
  every?: string;
  timezone?: string;
  /** note: events, comma separated globs and tags, and optional criteria */
  events?: NoteEvent[];
  paths?: string;
  tags?: string;
  matches?: NoteCriteria;
  /** query: a metadata filter or SQL, how often it is checked and when it fires */
  queryType?: "metadata" | "bases" | "sql";
  filters?: MetadataFilters;
  sql?: string;
  mode?: "transition" | "nonempty" | "threshold";
  threshold?: number;
  /** plugin: a contributed trigger id and an optional condition over `event` */
  trigger?: string;
  where?: string;
  /**
   * The position of this trigger's entry in the saved `on` list. Edits are
   * written back to that entry, so its comments and unmodelled keys follow the
   * trigger through reordering. Absent for a trigger added in the form.
   */
  origin?: number;
  /** A saved entry the form cannot model; it is shown, moved and kept as is. */
  opaque?: string;
};

export type FormAction = {
  id: string;
  /** A shell command for `command` steps. */
  run: string;
  uses: StepKind;
  inputs: StepInputs;
  /** Whole seconds; written back as `Ns`. */
  timeout_seconds?: number;
};

export type FormDefinition = {
  name: string;
  enabled: boolean;
  /** Every `on` entry, in file order; there is always at least one. */
  triggers: FormTrigger[];
  /** Workflow-level conditions; every entry must hold. */
  when: string[];
  actions: FormAction[];
};

export const newAction = (
  uses: StepKind = "command",
  id = "step",
): FormAction => ({
  id,
  uses,
  run: uses === "command" ? "echo hello" : "",
  inputs: defaultInputs(uses),
  timeout_seconds: 300,
});

export const MAX_ACTIONS = 32;
export const MAX_TRIGGERS = 16;
const MAX_BYTES = 65536;

export function initialDefinition(): FormDefinition {
  return {
    name: "",
    enabled: true,
    triggers: [{ on: "manual" }],
    when: [],
    actions: [newAction()],
  };
}

export const triggerLabel = (t: FormTrigger) =>
  t.opaque !== undefined
    ? `Unsupported trigger ${t.opaque}`.trim()
    : t.on === "manual"
      ? "Run manually"
      : t.on === "schedule"
        ? `Schedule ${t.cron ?? t.every ?? ""}`.trim()
        : t.on === "note"
          ? `Note ${(t.events?.length ? t.events : ["modify"]).join(", ")}`
          : t.on === "plugin"
            ? `Plugin event ${t.trigger || "(choose one)"}`
            : t.queryType === "sql"
              ? "SQL query matches"
              : t.filters
                ? `Filter ${t.mode === "nonempty" ? "has matches" : t.mode === "threshold" ? `reaches ${t.threshold ?? 1}` : "gains a match"}`
                : "Query condition met";

export const actionLabel = (a: FormAction) =>
  stepSummary(a.uses, a.run, a.inputs);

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

function readCriteria(value: unknown): NoteCriteria | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  const filters = readFilters(v.filters);
  const sql = typeof v.sql === "string" ? v.sql : undefined;
  return filters || sql !== undefined
    ? { filters, sql, source: sql !== undefined ? "sql" : "filters" }
    : undefined;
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
        timezone: typeof b.timezone === "string" ? b.timezone : undefined,
      };
    if (kind === "note")
      return {
        on: "note",
        events: Array.isArray(b.events)
          ? noteEvents.filter((e) => (b.events as unknown[]).includes(e))
          : ["modify"],
        paths: Array.isArray(b.paths) ? b.paths.join(", ") : undefined,
        tags: Array.isArray(b.tags) ? b.tags.join(", ") : undefined,
        matches: readCriteria(b.matches),
      };
    if (kind === "query")
      return {
        on: "query",
        queryType:
          b.type === "sql" ? "sql" : b.type === "bases" ? "bases" : "metadata",
        filters: readFilters(b.filters),
        sql: typeof b.sql === "string" ? b.sql : undefined,
        mode: ["nonempty", "threshold"].includes(String(b.mode))
          ? (b.mode as FormTrigger["mode"])
          : "transition",
        threshold: typeof b.threshold === "number" ? b.threshold : undefined,
        every: typeof b.every === "string" ? b.every : undefined,
      };
    if (kind === "plugin")
      return {
        on: "plugin",
        trigger: typeof b.trigger === "string" ? b.trigger : "",
        where: typeof b.where === "string" ? b.where : undefined,
      };
    if (kind === "manual") return { on: "manual" };
  }
  throw Error(
    "Choose a supported trigger: manual, schedule, note, query or plugin",
  );
}

/**
 * An entry the form cannot model stays editable only as a whole: the first
 * trigger still has to be supported (a new workflow needs one), later ones are
 * carried untouched so a workflow with an extra custom trigger still opens.
 */
function readTrigger(
  entry: unknown,
  origin: number,
  draft: boolean,
): FormTrigger {
  try {
    return { ...triggerOf(entry), origin };
  } catch (error) {
    if (origin === 0 && !draft) throw error;
    const kind =
      entry && typeof entry === "object"
        ? (Object.keys(entry)[0] ?? "")
        : String(entry ?? "");
    return { on: "manual", origin, opaque: kind };
  }
}

/** Only strings are conditions; a lone string is a one entry list. */
function readWhen(value: unknown): string[] {
  if (typeof value === "string") return [value];
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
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
    // The step-level `plugin-action` map is canonical (LN-PLUG-182); the
    // older `uses: plugin-action` with `with` form is read as the same step.
    const stepLevel = isPluginActionMap(a?.["plugin-action"]);
    const uses = stepLevel ? "plugin-action" : stepKind(a?.uses);
    return {
      id,
      uses,
      run: typeof a?.run === "string" ? a.run : "",
      inputs: readInputs(uses, stepLevel ? a["plugin-action"] : a?.with),
      timeout_seconds: seconds(a?.timeout),
    };
  });
  return {
    name,
    enabled: value.enabled !== false,
    triggers: on.length
      ? on.map((entry, origin) => readTrigger(entry, origin, draft))
      : [{ on: "manual" }],
    when: readWhen(value.when),
    actions,
  };
}

const present = (v: unknown) =>
  v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0);

/** Sets known keys on `map`, deleting cleared ones and keeping every other key. */
function merge(map: YAMLMap, values: Record<string, unknown>) {
  for (const [key, value] of Object.entries(values)) {
    if (present(value)) map.set(key, value);
    else map.delete(key);
  }
}

function triggerBody(t: FormTrigger): [string, Record<string, unknown>] | null {
  if (t.on === "schedule")
    return ["schedule", { cron: t.cron, every: t.every, timezone: t.timezone }];
  if (t.on === "note") {
    const events = t.events?.length ? t.events : ["modify"];
    const m = t.matches;
    const matches = !m
      ? undefined
      : m.source === "sql"
        ? { sql: m.sql ?? "" }
        : m.filters
          ? { filters: m.filters }
          : undefined;
    return [
      "note",
      {
        events,
        paths: splitList(t.paths),
        tags: splitList(t.tags),
        matches,
      },
    ];
  }
  if (t.on === "plugin")
    return ["plugin", { trigger: t.trigger, where: t.where?.trim() }];
  if (t.on === "query") {
    const sql = t.queryType === "sql";
    return [
      "query",
      {
        type: t.queryType ?? "metadata",
        // Only the active source is written; the other stays out of the file.
        filters: sql ? undefined : t.filters,
        sql: sql ? t.sql : undefined,
        mode: t.mode && t.mode !== "transition" ? t.mode : undefined,
        threshold: t.mode === "threshold" ? t.threshold : undefined,
        every: t.every,
      },
    ];
  }
  return null;
}

/**
 * The node for one trigger. A trigger of the same kind as its saved entry is
 * merged into that entry, keeping comments and unmodelled keys; otherwise a
 * fresh entry replaces it.
 */
function triggerNode(
  doc: Document,
  t: FormTrigger,
  existing: unknown,
): unknown {
  if (t.opaque !== undefined) return existing ?? doc.createNode("manual");
  const body = triggerBody(t);
  if (!body)
    // A `manual` entry is already right in either of its saved forms.
    return isManualEntry(existing) ? existing : doc.createNode("manual");
  if (isMap(existing) && existing.items.length === 1) {
    const [kind, values] = body;
    const inner = existing.get(kind, true);
    if (isMap(inner)) {
      merge(inner, values);
      return existing;
    }
  }
  return doc.createNode({
    [body[0]]: Object.fromEntries(
      Object.entries(body[1]).filter(([, v]) => present(v)),
    ),
  });
}

function isManualEntry(node: unknown): boolean {
  try {
    return node !== undefined && triggerOf(toJS(node)).on === "manual";
  } catch {
    return false;
  }
}

function toJS(node: unknown): unknown {
  return typeof (node as { toJSON?: unknown })?.toJSON === "function"
    ? (node as { toJSON(): unknown }).toJSON()
    : node;
}

/**
 * Writes the triggers in order. Each one is written to the entry it was read
 * from, so reordering or removing a trigger carries its comments and unknown
 * keys with it; a single trigger keeps the shape it always had.
 */
function writeTriggers(doc: Document, triggers: readonly FormTrigger[]) {
  const on = doc.get("on", true);
  const items = isSeq(on) ? on.items : [];
  const claimed = new Set<number>();
  const nodes = (triggers.length ? triggers : [{ on: "manual" as const }]).map(
    (t) => {
      const free = t.origin !== undefined && !claimed.has(t.origin);
      if (free) claimed.add(t.origin!);
      return triggerNode(doc, t, free ? items[t.origin!] : undefined);
    },
  );
  if (isSeq(on)) {
    if (
      on.items.length !== nodes.length ||
      on.items.some((item, i) => item !== nodes[i])
    ) {
      // The parser attaches a comment above the first entry to the list; it
      // describes that entry, so it moves with it.
      const first = on.items[0];
      if (on.commentBefore && isNode(first) && !first.commentBefore) {
        first.commentBefore = on.commentBefore;
        on.commentBefore = undefined;
      }
      on.items = nodes as typeof on.items;
    }
    return;
  }
  const created = doc.createNode([]);
  created.items = nodes as typeof created.items;
  doc.set("on", created);
}

/** Writes `when` entries, reusing a saved entry whose text is unchanged. */
function writeWhen(doc: Document, entries: readonly string[]) {
  const list = entries.map((e) => e.trim()).filter(Boolean);
  const saved = doc.get("when", true);
  const current = readWhen((doc.toJS() as { when?: unknown } | null)?.when);
  if (JSON.stringify(current) === JSON.stringify(list)) return;
  if (!list.length) {
    doc.delete("when");
    return;
  }
  const old = isSeq(saved) ? saved.items : [];
  const seq = isSeq(saved) ? saved : doc.createNode([]);
  const taken = new Set<unknown>();
  seq.items = list.map((text) => {
    const same = old.find((n) => !taken.has(n) && toJS(n) === text);
    if (same) {
      taken.add(same);
      return same;
    }
    return doc.createNode(text);
  }) as typeof seq.items;
  if (!isSeq(saved)) doc.set("when", seq);
}

function isPluginActionMap(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * Writes a plugin action in the canonical step-level form. A step still in the
 * older `uses: plugin-action` form stays exactly as written while its inputs
 * are unchanged, and while its `with` holds keys the form does not own, so an
 * unrelated save never alters a step's approved text. Returns false when the
 * generic `uses`/`with` writer must handle it.
 */
function writePluginAction(
  doc: Document,
  node: YAMLMap,
  a: FormAction,
): boolean {
  if (node.get("uses") === "plugin-action") {
    const withMap = node.get("with", true);
    const raw = isMap(withMap)
      ? (withMap.toJSON() as Record<string, unknown>)
      : {};
    const owned = Object.keys(raw).every(
      (k) => k === "action" || k === "input",
    );
    if (!owned) return false;
    if (
      JSON.stringify(readInputs("plugin-action", raw)) ===
      JSON.stringify(a.inputs)
    )
      return true;
  }
  node.delete("run");
  node.delete("uses");
  node.delete("with");
  const prev = node.get("plugin-action", true);
  const target = isMap(prev) ? prev : (doc.createNode({}) as never as YAMLMap);
  merge(target, writeInputs("plugin-action", a.inputs));
  node.set("plugin-action", target);
  return true;
}

function writeAction(doc: Document, existing: unknown, a: FormAction): YAMLMap {
  const node = isMap(existing)
    ? existing
    : (doc.createNode({}) as never as YAMLMap);
  node.set("id", a.id);
  if (a.uses === "plugin-action" && writePluginAction(doc, node, a)) {
    if (a.timeout_seconds && a.timeout_seconds !== 300)
      node.set("timeout", `${a.timeout_seconds}s`);
    else node.delete("timeout");
    return node;
  }
  if (a.uses !== "plugin-action") node.delete("plugin-action");
  // A new step type must not inherit the previous type's `with` keys.
  if (node.get("uses") !== (a.uses === "command" ? undefined : a.uses))
    node.delete("with");
  if (a.uses === "command") {
    node.delete("uses");
    node.delete("with");
    node.set("run", a.run);
  } else {
    node.delete("run");
    node.set("uses", a.uses);
    const prev = node.get("with", true);
    const target = isMap(prev)
      ? prev
      : (doc.createNode({}) as never as YAMLMap);
    merge(target, writeInputs(a.uses, a.inputs));
    node.set("with", target);
  }
  if (a.timeout_seconds && a.timeout_seconds !== 300)
    node.set("timeout", `${a.timeout_seconds}s`);
  else node.delete("timeout");
  return node;
}

/** Writes the form model into `base`, keeping everything the form does not own. */
export function writeDefinition(def: FormDefinition, base = ""): string {
  // A new file starts from block-style keys so it stays readable.
  const doc = document(base.trim() ? base : "name: x\n");
  doc.set("name", def.name);
  if (def.enabled) doc.delete("enabled");
  else doc.set("enabled", false);
  writeTriggers(doc, def.triggers);
  writeWhen(doc, def.when);
  const actions = doc.get("actions");
  const items = isSeq(actions) ? actions.items : [];
  const next = def.actions.map((a, i) =>
    writeAction(
      doc,
      items.find((n) => isMap(n) && n.get("id") === a.id) ?? items[i],
      a,
    ),
  );
  doc.set("actions", doc.createNode(next));
  return doc.toString({ lineWidth: 0 });
}
