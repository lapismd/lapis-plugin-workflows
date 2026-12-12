<script lang="ts">
  // A step that runs an operation a plugin declares in its manifest
  // (LN-PLUG-181). Inputs follow the declared names and types.
  import * as Field from "@lapismd/design-core/shadcn/field";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import Plug from "@lucide/svelte/icons/plug";
  import StoreSettingsIcon from "../store-settings/StoreSettingsIcon.svelte";
  import WorkflowSelect from "./WorkflowSelect.svelte";
  import WorkflowToggle from "./WorkflowToggle.svelte";
  import {
    pluginCapabilityReader,
    type PluginActionInput,
  } from "../../../workflows/plugin-capability";
  import type { FormAction } from "../../../workflows/lapis-definition";

  let {
    id,
    action = $bindable(),
    disabled = false,
  }: { id: string; action: FormAction; disabled?: boolean } = $props();

  const read = pluginCapabilityReader();
  const known = $derived(read().actions);
  const chosen = $derived(known?.find((a) => a.id === action.inputs.action));
  const unavailable = $derived(
    known !== null && !!action.inputs.action && !chosen,
  );
  const options = $derived([
    ...(known ?? []).map((a) => ({ value: a.id, label: a.title })),
    ...(unavailable
      ? [
          {
            value: action.inputs.action!,
            label: `${action.inputs.action} (unavailable)`,
          },
        ]
      : []),
  ]);
  const fields = $derived(Object.entries(chosen?.input ?? {}));

  function choose(next: string) {
    action.inputs.action = next;
    // Another action declares other inputs; the old values no longer apply.
    action.inputs.input = {};
  }
  function set(name: string, value: unknown) {
    const input = { ...(action.inputs.input ?? {}) };
    if (value === undefined || value === "") delete input[name];
    else input[name] = value;
    action.inputs.input = input;
  }
  /** A number field also accepts a `${{ … }}` template, kept as text. */
  function numeric(text: string): unknown {
    const trimmed = text.trim();
    return trimmed !== "" && Number.isFinite(Number(trimmed))
      ? Number(trimmed)
      : text;
  }
  const text = (value: unknown) => (value === undefined ? "" : String(value));
  const label = (name: string, spec: PluginActionInput) =>
    spec.required ? `${name} (required)` : name;
</script>

<Field.Field orientation="horizontal" class="store-settings__option-row"
  ><Field.Content
    ><Field.Label for={`${id}-plugin-action`}
      ><StoreSettingsIcon Icon={Plug} />Plugin action</Field.Label
    ><Field.Description
      >{chosen?.description ??
        "An operation a plugin declares in its manifest."}</Field.Description
    ></Field.Content
  >{#if known === null}<Input
      id={`${id}-plugin-action`}
      aria-label="Plugin action"
      value={action.inputs.action ?? ""}
      oninput={(event) => (action.inputs.action = event.currentTarget.value)}
      {disabled}
    />{:else}<WorkflowSelect
      id={`${id}-plugin-action`}
      label="Plugin action"
      value={action.inputs.action ?? ""}
      {options}
      {disabled}
      onChange={choose}
    />{/if}</Field.Field
>
{#if unavailable}
  <p class="workflow-problem" role="alert">
    The plugin action “{action.inputs.action}” is not available. Its plugin may
    be disabled or removed, and this workflow will not run until it is.
  </p>
{:else if known !== null && known.length === 0 && !action.inputs.action}
  <p class="workflow-hint" role="status">
    No plugin actions are declared. Enable a plugin that declares workflow
    actions.
  </p>
{/if}
{#each fields as [name, spec] (`${action.inputs.action}:${name}`)}
  {#if spec.type === "boolean"}
    <WorkflowToggle
      id={`${id}-input-${name}`}
      label={label(name, spec)}
      description={spec.description}
      checked={action.inputs.input?.[name] === true}
      {disabled}
      onChange={(checked) => set(name, checked ? true : undefined)}
    />
  {:else}
    <Field.Field orientation="horizontal" class="store-settings__option-row"
      ><Field.Content
        ><Field.Label for={`${id}-input-${name}`}
          ><StoreSettingsIcon Icon={Plug} />{label(name, spec)}</Field.Label
        >{#if spec.description}<Field.Description
            >{spec.description}</Field.Description
          >{/if}</Field.Content
      ><Input
        id={`${id}-input-${name}`}
        aria-label={label(name, spec)}
        aria-required={spec.required ? "true" : undefined}
        inputmode={spec.type === "number" ? "decimal" : undefined}
        value={text(action.inputs.input?.[name])}
        oninput={(event) =>
          set(
            name,
            spec.type === "number"
              ? numeric(event.currentTarget.value)
              : event.currentTarget.value,
          )}
        {disabled}
      /></Field.Field
    >
  {/if}
{/each}
