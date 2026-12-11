<script lang="ts">
  import StoreSettingsIcon from "../store-settings/StoreSettingsIcon.svelte";
  import GitBranch from "@lucide/svelte/icons/git-branch";
  import TextCursor from "@lucide/svelte/icons/text-cursor-input";
  import Trash from "@lucide/svelte/icons/trash-2";
  import X from "@lucide/svelte/icons/x";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import * as Field from "@lapismd/design-core/shadcn/field";
  import WorkflowTriggerPicker from "./WorkflowTriggerPicker.svelte";
  import WorkflowTriggerFields from "./WorkflowTriggerFields.svelte";
  import WorkflowStepFields from "./WorkflowStepFields.svelte";
  import type { FormDefinition } from "../../../workflows/lapis-definition";
  import "../store-settings/StoreSettings.css";
  // Adapted from jj-store: Lapis workflows have a vault, not repositories or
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
  const action = $derived(
    selection >= 0 ? definition.actions[selection] : undefined,
  );
</script>

<aside {hidden} {id} class="workflow-inspector" aria-label="Workflow inspector">
  <header class="workflow-inspector__header">
    <h3>{action ? `Step ${selection + 1}` : "Trigger"}</h3>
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
    <Field.Group class="store-settings__editable-rows">
      {#if !action}
        <Field.Field orientation="horizontal" class="store-settings__option-row"
          ><Field.Content
            ><Field.Label for={`${id}-trigger`}
              ><StoreSettingsIcon Icon={GitBranch} />When</Field.Label
            ></Field.Content
          ><WorkflowTriggerPicker
            {id}
            bind:definition
            {disabled}
          /></Field.Field
        >
        <WorkflowTriggerFields
          {id}
          bind:trigger={definition.trigger}
          {disabled}
        />
      {:else}
        <Field.Field orientation="horizontal" class="store-settings__option-row"
          ><Field.Content
            ><Field.Label for={`${id}-action`}
              ><StoreSettingsIcon Icon={TextCursor} />Action name</Field.Label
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
