/**
 * What the editor knows about plugin contributions (LN-PLUG-174..183): the
 * triggers the host registered with the engine, and the actions enabled
 * plugins declare in their manifests. Both are data; no plugin code runs here.
 */
import { getContext, setContext } from "svelte";
import type { PluginTriggerDeclaration } from "@lapis-notes/api/native-workflows";

export type PluginInputType = "string" | "number" | "boolean";

export type PluginActionInput = {
  type: PluginInputType;
  required?: boolean;
  description?: string;
};

/** A workflow action an enabled plugin declares in `workflowActions`. */
export type PluginActionInfo = {
  plugin_id: string;
  id: string;
  title: string;
  description?: string;
  input: Record<string, PluginActionInput>;
};

export type PluginCapability = {
  /** Registered triggers; `null` when the host cannot list them. */
  triggers: PluginTriggerDeclaration[] | null;
  /** Declared actions; `null` when the host cannot read manifests. */
  actions: PluginActionInfo[] | null;
};

const KEY = Symbol("workflows.plugin-capability");
const NONE: PluginCapability = { triggers: null, actions: null };

export function providePluginCapability(read: () => PluginCapability) {
  setContext(KEY, read);
}

/** Call during component setup; read the getter inside `$derived`. */
export function pluginCapabilityReader(): () => PluginCapability {
  const read = getContext<(() => PluginCapability) | undefined>(KEY);
  return () => read?.() ?? NONE;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);

const TYPES: readonly string[] = ["string", "number", "boolean"];

/** The slice of the plugin manager the action reader needs. */
export type ExtensionSource = {
  enabled: boolean;
  pluginId: string;
  contributions: readonly {
    kind: string;
    state: string;
    contribution: unknown;
  }[];
};

/** Valid `workflowActions` of the enabled extensions, sorted by title. */
export function readPluginActions(
  extensions: readonly ExtensionSource[],
): PluginActionInfo[] {
  const out = new Map<string, PluginActionInfo>();
  for (const extension of extensions) {
    if (!extension.enabled) continue;
    for (const entry of extension.contributions) {
      if (entry.kind !== "workflowActions" || entry.state !== "valid") continue;
      const c = entry.contribution;
      if (!isRecord(c) || typeof c.id !== "string") continue;
      const input: Record<string, PluginActionInput> = {};
      for (const [name, raw] of Object.entries(
        isRecord(c.input) ? c.input : {},
      )) {
        if (!isRecord(raw) || !TYPES.includes(String(raw.type))) continue;
        input[name] = {
          type: raw.type as PluginInputType,
          required: raw.required === true ? true : undefined,
          description:
            typeof raw.description === "string" ? raw.description : undefined,
        };
      }
      // One extension can be listed twice; the first valid declaration wins.
      if (out.has(c.id)) continue;
      out.set(c.id, {
        plugin_id: extension.pluginId,
        id: c.id,
        title: typeof c.title === "string" ? c.title : c.id,
        description:
          typeof c.description === "string" ? c.description : undefined,
        input,
      });
    }
  }
  return [...out.values()].sort((a, b) => a.title.localeCompare(b.title));
}
