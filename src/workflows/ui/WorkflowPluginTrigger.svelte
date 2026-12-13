<script lang="ts">
  // A trigger a plugin contributes (LN-PLUG-174): chosen from the declarations
  // the host registered with the engine, plus an optional condition on `event`.
  import * as Field from "@lapismd/design-core/shadcn/field";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import Plug from "@lucide/svelte/icons/plug";
  import WorkflowSettingsIcon from "./WorkflowSettingsIcon.svelte";
  import WorkflowSelect from "./WorkflowSelect.svelte";
  import WorkflowConditions from "./WorkflowConditions.svelte";
  import { pluginCapabilityReader } from "../plugin-capability";
  import { conditionScope, foldCondition } from "../condition-scope";
  import { untrack } from "svelte";
  import type { FormTrigger } from "../lapis-definition";

  let {
    id,
    trigger = $bindable(),
    disabled = false,
  }: { id: string; trigger: FormTrigger; disabled?: boolean } = $props();

  const read = pluginCapabilityReader();
  const known = $derived(read().triggers);
  const chosen = $derived(known?.find((t) => t.id === trigger.trigger));
  // A saved id the host does not list stays selected so it can be seen and fixed.
  const unavailable = $derived(
    known !== null && !!trigger.trigger && !chosen,
  );
  const options = $derived([
    ...(known ?? []).map((t) => ({ value: t.id, label: t.title })),
    ...(unavailable
      ? [{ value: trigger.trigger!, label: `${trigger.trigger} (unavailable)` }]
      : []),
  ]);
  const payload = $derived(Object.entries(chosen?.payload ?? {}));
  const scope = $derived(
    conditionScope([trigger], (name) => known?.find((t) => t.id === name)?.payload),
  );
  // `where` is one expression; the list edits it as entries joined by `&&`. The
  // entries are kept here so editing a row never rebuilds the list under it.
  let entries = $state<string[]>(trigger.where ? [trigger.where] : []);
  $effect(() => {
    const saved = trigger.where?.trim() || undefined;
    untrack(() => {
      if (foldCondition(entries) !== saved) entries = saved ? [saved] : [];
    });
  });
  function setWhere(next: string[]) {
    entries = next;
    trigger.where = foldCondition(next);
  }
</script>

<Field.Field orientation="horizontal" class="workflow-settings__option-row"
  ><Field.Content
    ><Field.Label for={`${id}-plugin-trigger`}
      ><WorkflowSettingsIcon Icon={Plug} />Plugin event</Field.Label
    ><Field.Description
      >{chosen?.description ?? "An event a plugin declares."}</Field.Description
    ></Field.Content
  >{#if known === null}<Input
      id={`${id}-plugin-trigger`}
      aria-label="Plugin event"
      bind:value={trigger.trigger}
      placeholder="comments.added"
      {disabled}
    />{:else}<WorkflowSelect
      id={`${id}-plugin-trigger`}
      label="Plugin event"
      value={trigger.trigger ?? ""}
      {options}
      {disabled}
      onChange={(next) => (trigger.trigger = next)}
    />{/if}</Field.Field
>
{#if unavailable}
  <p class="workflow-problem" role="alert">
    The plugin event “{trigger.trigger}” is not available. Its plugin may be
    disabled or removed, and this workflow will not run until it is.
  </p>
{:else if known !== null && known.length === 0 && !trigger.trigger}
  <p class="workflow-hint" role="status">
    No plugin events are registered. Enable a plugin that declares workflow
    triggers.
  </p>
{/if}
{#if payload.length}
  <div class="workflow-payload" role="group" aria-label="Event payload">
    <span class="workflow-payload__title">Event payload</span>
    <ul>
      {#each payload as [name, field] (name)}<li>
          <code>event.payload.{name}</code><span>{field.type}</span>
        </li>{/each}
    </ul>
  </div>
{/if}
<WorkflowConditions
  id={`${id}-plugin-where`}
  label="Only when"
  title="Only when"
  description="A condition over event. Leave empty to run for every occurrence."
  rowLabel="Event condition"
  emptyText="No condition. The workflow runs for every occurrence."
  {scope}
  value={entries}
  onChange={setWhere}
  {disabled}
/>
