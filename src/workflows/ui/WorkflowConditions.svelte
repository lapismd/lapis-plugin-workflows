<script lang="ts">
  // Conditions are edited with Design Core's Condition List (All / Any / None
  // groups). The host owns the scope: which names exist for this trigger.
  import {
    ConditionList,
    type ConditionScopeNode,
  } from "@lapismd/design-core/forms/condition-editor";
  import { CONDITION_ROOTS } from "../condition-scope";
  import "./workflow-triggers.css";

  let {
    id,
    label,
    title,
    description,
    rowLabel,
    emptyText,
    scope,
    value,
    onChange,
    disabled = false,
  }: {
    id: string;
    /** Accessible name of the whole list. */
    label: string;
    title: string;
    description?: string;
    rowLabel: string;
    emptyText: string;
    scope: readonly ConditionScopeNode[];
    value: string[];
    onChange(next: string[]): void;
    disabled?: boolean;
  } = $props();
</script>

<div class="workflow-conditions">
  {#if description}<p class="workflow-conditions__description">
      {description}
    </p>{/if}
  <ConditionList
    {id}
    ariaLabel={label}
    {title}
    {rowLabel}
    {emptyText}
    {scope}
    roots={CONDITION_ROOTS}
    {value}
    onchange={onChange}
    {disabled}
  />
</div>
