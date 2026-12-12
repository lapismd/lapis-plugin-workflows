<script lang="ts">
  // A trigger a plugin contributes (LN-PLUG-174): chosen from the declarations
  // the host registered with the engine, plus an optional condition on `event`.
  import * as Field from "@lapismd/design-core/shadcn/field";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import Plug from "@lucide/svelte/icons/plug";
  import Filter from "@lucide/svelte/icons/list-filter";
  import StoreSettingsIcon from "../store-settings/StoreSettingsIcon.svelte";
  import WorkflowSelect from "./WorkflowSelect.svelte";
  import { pluginCapabilityReader } from "../../../workflows/plugin-capability";
  import type { FormTrigger } from "../../../workflows/lapis-definition";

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
</script>

<Field.Field orientation="horizontal" class="store-settings__option-row"
  ><Field.Content
    ><Field.Label for={`${id}-plugin-trigger`}
      ><StoreSettingsIcon Icon={Plug} />Plugin event</Field.Label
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
<Field.Field orientation="horizontal" class="store-settings__option-row"
  ><Field.Content
    ><Field.Label for={`${id}-plugin-where`}
      ><StoreSettingsIcon Icon={Filter} />Only when</Field.Label
    ><Field.Description
      >A condition over <code>event</code>. Leave empty to run for every
      occurrence.</Field.Description
    ></Field.Content
  ><Input
    id={`${id}-plugin-where`}
    bind:value={trigger.where}
    placeholder="event.payload.authorId != 'me'"
    {disabled}
  /></Field.Field
>
