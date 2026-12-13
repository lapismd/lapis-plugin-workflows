<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import Plus from "@lucide/svelte/icons/plus";
  import ArrowDown from "@lucide/svelte/icons/arrow-down";
  import "./workflow-sequence.css";
  import WorkflowInspector from "./WorkflowInspector.svelte";
  import WorkflowStep from "./WorkflowStep.svelte";
  import type { FormDefinition as WorkflowDefinition } from "../lapis-definition";
  import {
    triggerLabel,
    actionLabel,
    MAX_ACTIONS,
    newAction,
  } from "../lapis-definition";
  let {
    definition = $bindable(),
    inspector = $bindable(true),
    disabled = false,
  }: {
    definition: WorkflowDefinition;
    inspector?: boolean;
    disabled?: boolean;
  } = $props();
  const id = $props.id();
  let selection = $state(-1);
  function select(index: number) {
    selection = index;
    inspector = true;
  }
  function add(index: number) {
    definition.actions.splice(
      index,
      0,
      newAction("command", `step-${crypto.randomUUID().slice(0, 4)}`),
    );
    select(index);
  }
  function move(index: number, direction: -1 | 1) {
    const next = index + direction;
    [definition.actions[index], definition.actions[next]] = [
      definition.actions[next]!,
      definition.actions[index]!,
    ];
    if (selection === index) selection = next;
    else if (selection === next) selection = index;
  }
  function remove(index: number) {
    definition.actions.splice(index, 1);
    if (selection === index) {
      selection = -1;
    } else if (selection > index) selection--;
  }
</script>

<div class="workflow-editor" data-inspector-open={inspector}>
  <div class="workflow-canvas">
    <div class="workflow-sequence" aria-label="Workflow sequence">
      <WorkflowStep
        label={definition.triggers.length > 1 ? "Triggers" : "Trigger"}
        description={definition.triggers.length > 1
          ? `${definition.triggers.length} triggers: ${definition.triggers.map(triggerLabel).join("; ")}`
          : triggerLabel(definition.triggers[0]!)}
        selected={selection === -1}
        expanded={inspector && selection === -1}
        inspectorId={id}
        onSelect={() => select(-1)}
      />
      {#each definition.actions as item, index (item.id)}
        <Button
          variant="ghost"
          size="icon"
          class="workflow-connector"
          aria-label={`Insert action before ${item.id}`}
          title="Add action"
          disabled={disabled || definition.actions.length >= MAX_ACTIONS}
          onclick={() => add(index)}
        >
          <ArrowDown class="workflow-connector__arrow" aria-hidden="true" />
          <Plus class="workflow-connector__plus" aria-hidden="true" />
        </Button>
        <WorkflowStep
          label={item.id}
          description={actionLabel(item)}
          {index}
          selected={selection === index}
          expanded={inspector && selection === index}
          inspectorId={id}
          {disabled}
          canMoveUp={index > 0}
          canMoveDown={index < definition.actions.length - 1}
          canRemove
          onSelect={() => select(index)}
          onRemove={() => remove(index)}
          onMoveUp={() => move(index, -1)}
          onMoveDown={() => move(index, 1)}
        />
      {/each}
      <Button
        variant="ghost"
        size="icon"
        class="workflow-connector workflow-connector--add"
        aria-label="Add action"
        title="Add action"
        disabled={disabled || definition.actions.length >= MAX_ACTIONS}
        onclick={() => add(definition.actions.length)}
      >
        <ArrowDown class="workflow-connector__arrow" aria-hidden="true" />
        <Plus class="workflow-connector__plus" aria-hidden="true" />
      </Button>
    </div>
  </div>
  <WorkflowInspector
    hidden={!inspector}
    {id}
    bind:definition
    {selection}
    {disabled}
    canRemove
    onRemove={() => remove(selection)}
    onClose={() => (inspector = false)}
  />
</div>
