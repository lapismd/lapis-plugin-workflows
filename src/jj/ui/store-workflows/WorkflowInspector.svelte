<script lang="ts">
  import StoreSettingsIcon from "../store-settings/StoreSettingsIcon.svelte";
  import GitBranch from "@lucide/svelte/icons/git-branch";
  import Clock from "@lucide/svelte/icons/clock";
  import FileText from "@lucide/svelte/icons/file-text";
  import Search from "@lucide/svelte/icons/search";
  import TextCursor from "@lucide/svelte/icons/text-cursor-input";
  import Terminal from "@lucide/svelte/icons/terminal";
  import { QuantityInput, secondsUnits } from "@lapismd/design-core/forms";
  import Timer from "@lucide/svelte/icons/timer";
  import Trash from "@lucide/svelte/icons/trash-2";
  import X from "@lucide/svelte/icons/x";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import { Textarea } from "@lapismd/design-core/shadcn/textarea";
  import * as Field from "@lapismd/design-core/shadcn/field";
  import WorkflowTriggerPicker from "./WorkflowTriggerPicker.svelte";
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
        {#if definition.trigger.on === "schedule"}
          <Field.Field
            orientation="horizontal"
            class="store-settings__option-row"
            ><Field.Content
              ><Field.Label for={`${id}-every`}
                ><StoreSettingsIcon Icon={Clock} />Every</Field.Label
              ><Field.Description
                >For example 15m or 1h. Leave empty to use a cron expression.</Field.Description
              ></Field.Content
            ><Input
              id={`${id}-every`}
              bind:value={definition.trigger.every}
              placeholder="1h"
              {disabled}
            /></Field.Field
          >
          <Field.Field
            orientation="horizontal"
            class="store-settings__option-row"
            ><Field.Content
              ><Field.Label for={`${id}-cron`}
                ><StoreSettingsIcon Icon={Clock} />Cron</Field.Label
              ></Field.Content
            ><Input
              id={`${id}-cron`}
              bind:value={definition.trigger.cron}
              placeholder="0 9 * * 1-5"
              {disabled}
            /></Field.Field
          >
        {:else if definition.trigger.on === "note"}
          <Field.Field
            orientation="horizontal"
            class="store-settings__option-row"
            ><Field.Content
              ><Field.Label for={`${id}-paths`}
                ><StoreSettingsIcon Icon={FileText} />Paths</Field.Label
              ><Field.Description
                >Comma separated globs, for example Daily/**</Field.Description
              ></Field.Content
            ><Input
              id={`${id}-paths`}
              bind:value={definition.trigger.paths}
              placeholder="**/*.md"
              {disabled}
            /></Field.Field
          >
        {:else if definition.trigger.on === "query"}
          <Field.Field
            orientation="horizontal"
            class="store-settings__option-row"
            ><Field.Content
              ><Field.Label for={`${id}-query-type`}
                ><StoreSettingsIcon Icon={Search} />Query type</Field.Label
              ></Field.Content
            ><Input
              id={`${id}-query-type`}
              bind:value={definition.trigger.type}
              placeholder="tasks"
              {disabled}
            /></Field.Field
          >
          <Field.Field
            orientation="horizontal"
            class="store-settings__option-row"
            ><Field.Content
              ><Field.Label for={`${id}-query-view`}
                ><StoreSettingsIcon Icon={Search} />View</Field.Label
              ></Field.Content
            ><Input
              id={`${id}-query-view`}
              bind:value={definition.trigger.view}
              placeholder="overdue"
              {disabled}
            /></Field.Field
          >
        {/if}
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
        <Field.Field
          orientation="horizontal"
          class="store-settings__option-row workflow-inspector-row--wide"
          ><Field.Content
            ><Field.Label for={`${id}-run`}
              ><StoreSettingsIcon Icon={Terminal} />Command</Field.Label
            ><Field.Description
              >Runs in the vault root. Approve it before it runs.</Field.Description
            ></Field.Content
          ><Textarea
            id={`${id}-run`}
            bind:value={action.run}
            rows={4}
            {disabled}
          /></Field.Field
        >
        <Field.Field orientation="horizontal" class="store-settings__option-row"
          ><Field.Content
            ><Field.Label for={`${id}-timeout`}
              ><StoreSettingsIcon Icon={Timer} />Timeout</Field.Label
            ><Field.Description>Maximum time for this action.</Field.Description
            ></Field.Content
          ><QuantityInput
            id={`${id}-timeout`}
            label="Timeout"
            value={String(action.timeout_seconds ?? 300)}
            units={secondsUnits}
            min={1}
            max={86400}
            defaultValue={300}
            slider
            sliderMax={3600}
            density="compact"
            layout="control"
            {disabled}
            onValueChange={(value) => (action.timeout_seconds = Number(value))}
          /></Field.Field
        >
      {/if}
    </Field.Group>
  </div>
</aside>
