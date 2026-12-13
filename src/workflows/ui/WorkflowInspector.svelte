<script lang="ts">
  import WorkflowSettingsIcon from "./WorkflowSettingsIcon.svelte";
  import TextCursor from "@lucide/svelte/icons/text-cursor-input";
  import Trash from "@lucide/svelte/icons/trash-2";
  import X from "@lucide/svelte/icons/x";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import * as Field from "@lapismd/design-core/shadcn/field";
  import WorkflowTriggers from "./WorkflowTriggers.svelte";
  import WorkflowConditions from "./WorkflowConditions.svelte";
  import { conditionScope } from "../condition-scope";
  import { pluginCapabilityReader } from "../plugin-capability";
  import WorkflowStepFields from "./WorkflowStepFields.svelte";
  import type { FormDefinition } from "../lapis-definition";
  import "./workflow-settings.css";
  // Lapis workflows have a vault, not repositories or
  // runner labels, and their steps run a command rather than an executor.
  let {
    id,
    definition = $bindable(),
    selection,
    hidden = false,
    disabled = false,
    onClose,
    canRemove = false,
    onRemove,
  }: {
    id: string;
    definition: FormDefinition;
    selection: number;
    hidden?: boolean;
    disabled?: boolean;
    onClose(): void;
    canRemove?: boolean;
    onRemove(): void;
  } = $props();
  const read = pluginCapabilityReader();
  const scope = $derived(
    conditionScope(
      definition.triggers,
      (name) => read().triggers?.find((t) => t.id === name)?.payload,
    ),
  );
  const action = $derived(
    selection >= 0 ? definition.actions[selection] : undefined,
  );
</script>

<aside {hidden} {id} class="workflow-inspector" aria-label="Workflow inspector">
  <header class="workflow-inspector__header">
    <h3>{action
        ? `Step ${selection + 1}`
        : definition.triggers.length > 1
          ? "Triggers"
          : "Trigger"}</h3>
    <div class="workflow-inspector__controls">
      {#if action}
        <Button
          variant="ghost"
          size="icon-sm"
          class="workflow-step__control workflow-step__control--delete"
          aria-label="Delete selected action"
          title="Delete action"
          disabled={disabled || !canRemove}
          onclick={onRemove}><Trash aria-hidden="true" /></Button
        >
      {/if}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Close inspector"
        title="Hide inspector"
        onclick={onClose}><X aria-hidden="true" /></Button
      >
    </div>
  </header>
  <div class="workflow-inspector__form">
    <!-- Remount per selection so fields holding local state start from the chosen item. -->
    {#key action ? `step:${action.id}` : "trigger"}
    <Field.Group class="workflow-settings__editable-rows">
      {#if !action}
        <WorkflowTriggers {id} bind:triggers={definition.triggers} {disabled} />
        <WorkflowConditions
          id={`${id}-when`}
          label="Workflow conditions"
          title="Only run when"
          description="Every condition must hold for a run to start, whichever trigger fired."
          rowLabel="Workflow condition"
          emptyText="No conditions. The workflow always runs."
          {scope}
          value={definition.when}
          onChange={(next) => (definition.when = next)}
          {disabled}
        />
      {:else}
        <Field.Field orientation="horizontal" class="workflow-settings__option-row"
          ><Field.Content
            ><Field.Label for={`${id}-action`}
              ><WorkflowSettingsIcon Icon={TextCursor} />Action name</Field.Label
            ></Field.Content
          ><Input
            id={`${id}-action`}
            bind:value={action.id}
            {disabled}
          /></Field.Field
        >
        <WorkflowStepFields
          {id}
          bind:action={definition.actions[selection]!}
          {disabled}
        />
      {/if}
    </Field.Group>
    {/key}
  </div>
</aside>
