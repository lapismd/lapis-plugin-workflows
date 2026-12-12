<script lang="ts">
  import { Input } from "@lapismd/design-core/shadcn/input";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import WorkflowPropertyPicker from "./WorkflowPropertyPicker.svelte";
  import type { QueryProperty } from "../../../workflows/metadata-filters";
  import Plus from "@lucide/svelte/icons/plus";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import { formatLines, parseLines } from "../../../workflows/lapis-steps";

  // The value is stored as `name: value` lines; rows with no name are kept
  // locally while editing and left out of the stored text.
  let {
    value = $bindable(""),
    keyLabel = "Name",
    valueLabel = "Value",
    addLabel = "Add",
    properties,
    disabled = false,
  }: {
    value?: string;
    keyLabel?: string;
    valueLabel?: string;
    addLabel?: string;
    /** Vault properties; the name becomes an input with a property dropdown. */
    properties?: readonly QueryProperty[] | (() => readonly QueryProperty[]);
    disabled?: boolean;
  } = $props();

  let rows = $state<{ key: string; value: string }[]>(
    Object.entries(parseLines(value)).map(([key, v]) => ({ key, value: v })),
  );

  function commit() {
    const out: Record<string, string> = {};
    for (const r of rows) if (r.key.trim()) out[r.key.trim()] = r.value;
    value = formatLines(out);
  }
</script>

<div class="workflow-kv" role="group">
  {#each rows as row, i (i)}
    <div class="workflow-kv__row">
      {#if properties}
        <WorkflowPropertyPicker
          label={keyLabel}
          placeholder={keyLabel}
          {properties}
          value={row.key}
          onChange={(next) => {
            row.key = next;
            commit();
          }}
          {disabled}
        />
      {:else}
        <Input
          aria-label={keyLabel}
          placeholder={keyLabel}
          bind:value={row.key}
          oninput={commit}
          {disabled}
        />
      {/if}
      <Input
        aria-label={valueLabel}
        placeholder={valueLabel}
        bind:value={row.value}
        oninput={commit}
        {disabled}
      />
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Remove ${keyLabel.toLowerCase()} ${row.key}`.trim()}
        {disabled}
        onclick={() => {
          rows.splice(i, 1);
          commit();
        }}><Trash2 /></Button
      >
    </div>
  {/each}
  <Button
    variant="outline"
    size="sm"
    class="workflow-kv__add"
    {disabled}
    onclick={() => rows.push({ key: "", value: "" })}
    ><Plus />{addLabel}</Button
  >
</div>
