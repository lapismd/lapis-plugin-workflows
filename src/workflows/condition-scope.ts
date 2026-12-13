/**
 * The names a workflow condition can read. Design Core's condition editor is
 * domain free, so the host describes its scope here: the `event` of the
 * trigger, the `run` clock and the `vault`. Payload fields come from the
 * declarations plugins register, never from the editor.
 */
import type { ConditionScopeNode } from "@lapismd/design-core/forms/condition-editor";
import type { FormTrigger } from "./lapis-definition";

/** Identifier roots available before a run has any steps. */
export const CONDITION_ROOTS = ["event", "vault", "run"] as const;

type Payload = Record<string, { type: string; description?: string }>;

/** The declarations the editor knows, by trigger id. */
export type PayloadSource = (id: string) => Payload | undefined;

const valueType = (type: string): ConditionScopeNode["type"] =>
  type === "string" || type === "number" || type === "boolean"
    ? type
    : undefined;

/** The payload fields of the plugin triggers among `triggers`, merged by name. */
export function payloadFields(
  triggers: readonly FormTrigger[],
  payloadOf: PayloadSource,
): ConditionScopeNode[] {
  const fields = new Map<string, ConditionScopeNode>();
  for (const trigger of triggers) {
    if (trigger.on !== "plugin" || !trigger.trigger) continue;
    for (const [name, field] of Object.entries(
      payloadOf(trigger.trigger) ?? {},
    )) {
      if (fields.has(name)) continue;
      const type = valueType(field.type);
      fields.set(name, {
        name,
        ...(type ? { type } : {}),
        ...(field.description ? { description: field.description } : {}),
      });
    }
  }
  return [...fields.values()];
}

/** Scope for conditions over the event of `triggers` and the run itself. */
export function conditionScope(
  triggers: readonly FormTrigger[],
  payloadOf: PayloadSource,
): ConditionScopeNode[] {
  const payload = payloadFields(triggers, payloadOf);
  return [
    {
      name: "event",
      type: "object",
      description: "The occurrence that started the run.",
      children: [
        { name: "kind", type: "string", description: "The kind of event." },
        { name: "path", type: "string", description: "The note's path." },
        {
          name: "payload",
          type: "object",
          description: "Fields the triggering plugin declares.",
          ...(payload.length ? { children: payload } : {}),
        },
      ],
    },
    {
      name: "run",
      type: "object",
      description: "The run being started.",
      children: [
        {
          name: "started_at",
          type: "string",
          description: "When the run started.",
        },
        {
          name: "local_date",
          type: "string",
          description: "The vault's local date when the run started.",
        },
      ],
    },
    {
      name: "vault",
      type: "object",
      description: "The vault the workflow belongs to.",
    },
  ];
}

/** Joins the editor's entries into the single expression a `where` holds. */
export function foldCondition(entries: readonly string[]): string | undefined {
  const list = entries.map((e) => e.trim()).filter(Boolean);
  if (list.length < 2) return list[0];
  return list.map((e) => `(${e})`).join(" && ");
}
