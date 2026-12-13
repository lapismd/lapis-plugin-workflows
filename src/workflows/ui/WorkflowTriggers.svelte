<script lang="ts">
  // The triggers of a workflow, in file order. Each one is edited in place by
  // index; a lone trigger shows no list chrome.
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as Field from "@lapismd/design-core/shadcn/field";
  import ArrowDown from "@lucide/svelte/icons/arrow-down";
  import ArrowUp from "@lucide/svelte/icons/arrow-up";
  import GitBranch from "@lucide/svelte/icons/git-branch";
  import Plus from "@lucide/svelte/icons/plus";
  import Trash from "@lucide/svelte/icons/trash-2";
  import WorkflowSettingsIcon from "./WorkflowSettingsIcon.svelte";
  import WorkflowTriggerPicker from "./WorkflowTriggerPicker.svelte";
  import WorkflowTriggerFields from "./WorkflowTriggerFields.svelte";
  import {
    MAX_TRIGGERS,
    triggerLabel,
    type FormTrigger,
  } from "../lapis-definition";
  import "./workflow-triggers.css";

  let {
    id,
    triggers = $bindable(),
    disabled = false,
  }: { id: string; triggers: FormTrigger[]; disabled?: boolean } = $props();

  const multiple = $derived(triggers.length > 1);

  function add() {
    triggers.push({ on: "manual" });
  }
  function remove(index: number) {
    if (triggers.length > 1) triggers.splice(index, 1);
  }
  function move(index: number, by: -1 | 1) {
    const target = index + by;
    if (target < 0 || target >= triggers.length) return;
    [triggers[index], triggers[target]] = [triggers[target]!, triggers[index]!];
  }
</script>

<div class="workflow-triggers">
  <!-- Keyed by the trigger itself so fields holding local state follow it. -->
  {#each triggers as trigger, index (trigger)}
    <section
      class="workflow-trigger"
      data-multiple={multiple}
      aria-label={multiple ? `Trigger ${index + 1}` : undefined}
    >
      {#if multiple}
        <div class="workflow-trigger__header">
          <h4>Trigger {index + 1}</h4>
          <div class="workflow-trigger__controls">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Move trigger ${index + 1} up`}
              disabled={disabled || index === 0}
              onclick={() => move(index, -1)}
              ><ArrowUp aria-hidden="true" /></Button
            >
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Move trigger ${index + 1} down`}
              disabled={disabled || index === triggers.length - 1}
              onclick={() => move(index, 1)}
              ><ArrowDown aria-hidden="true" /></Button
            >
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Remove trigger ${index + 1}`}
              disabled={disabled}
              onclick={() => remove(index)}><Trash aria-hidden="true" /></Button
            >
          </div>
        </div>
      {/if}
      {#if trigger.opaque !== undefined}
        <p class="workflow-trigger__opaque">
          {triggerLabel(trigger)}. The form keeps it as written; edit it in YAML.
        </p>
      {:else}
        <Field.Field orientation="horizontal" class="workflow-settings__option-row"
          ><Field.Content
            ><Field.Label for={`${id}-trigger-${index}`}
              ><WorkflowSettingsIcon Icon={GitBranch} />When</Field.Label
            ></Field.Content
          ><WorkflowTriggerPicker
            id={`${id}-trigger-${index}`}
            label={multiple ? `When (trigger ${index + 1})` : "When"}
            bind:trigger={triggers[index]!}
            {disabled}
          /></Field.Field
        >
        <WorkflowTriggerFields
          id={`${id}-t${index}`}
          bind:trigger={triggers[index]!}
          {disabled}
        />
      {/if}
    </section>
  {/each}
  <Button
    variant="ghost"
    size="sm"
    class="workflow-triggers__add"
    disabled={disabled || triggers.length >= MAX_TRIGGERS}
    onclick={add}><Plus aria-hidden="true" />Add trigger</Button
  >
</div>
