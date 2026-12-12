<script lang="ts">
  import { tick } from "svelte";
  import { Icon } from "@lapis-notes/api/icon";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import * as Popover from "@lapismd/design-core/shadcn/popover";
  import * as Command from "@lapismd/design-core/shadcn/command";
  import ChevronsUpDown from "@lucide/svelte/icons/chevrons-up-down";
  import Check from "@lucide/svelte/icons/check";
  import Plus from "@lucide/svelte/icons/plus";
  import type { QueryProperty } from "../../../workflows/metadata-filters";

  // The vault property picker, styled like the Bases property picker. The icon
  // and type come from the vault's metadata; a new name can be typed in.
  let {
    id,
    label = "Property",
    placeholder = "Property",
    properties,
    value = "",
    allowCustom = true,
    disabled = false,
    onChange,
  }: {
    id?: string;
    label?: string;
    placeholder?: string;
    /** The vault properties, or a getter re-read each time the list opens. */
    properties: readonly QueryProperty[] | (() => readonly QueryProperty[]);
    value?: string;
    allowCustom?: boolean;
    disabled?: boolean;
    onChange(value: string): void;
  } = $props();

  let open = $state(false);
  let search = $state("");
  let trigger = $state<HTMLButtonElement>(null!);
  const listId = $props.id();
  // Vault metadata is not reactive, so a getter is read again on every open.
  const items = $derived.by(() => {
    void open;
    return typeof properties === "function" ? properties() : properties;
  });
  const selected = $derived(items.find((p) => p.id === value));
  const typed = $derived(search.trim());
  const canUseTyped = $derived(
    allowCustom && typed !== "" && !items.some((p) => p.id === typed),
  );

  async function choose(next: string) {
    onChange(next);
    open = false;
    search = "";
    await tick();
    trigger?.focus();
  }
</script>

<Popover.Root bind:open>
  <Popover.Trigger>
    {#snippet child({ props })}
      <Button
        {...props}
        bind:ref={trigger}
        {id}
        variant="outline"
        role="combobox"
        aria-label={label}
        aria-expanded={open}
        {disabled}
        class="workflow-property-picker"
      >
        <Icon name={selected?.icon ?? "lucide-file"} />
        <span>{value || placeholder}</span>
        <ChevronsUpDown />
      </Button>
    {/snippet}
  </Popover.Trigger>
  <Popover.Content class="workflow-property-picker__menu" align="start">
    <Command.Root label={`Find ${label.toLowerCase()}`}>
      <Command.Input
        aria-label={`Find ${label.toLowerCase()}`}
        aria-controls={listId}
        placeholder="Find property"
        bind:value={search}
      />
      <Command.List id={listId}>
        <Command.Empty>No properties found.</Command.Empty>
        <Command.Group>
          {#if canUseTyped}
            <Command.Item value={`use ${typed}`} onSelect={() => choose(typed)}>
              <Plus />
              <span>Use “{typed}”</span>
            </Command.Item>
          {/if}
          {#each items as property (property.id)}
            <Command.Item
              class="workflow-property-picker__option"
              value={`${property.label} ${property.id}`}
              onSelect={() => choose(property.id)}
            >
              <span
                class="workflow-property-picker__check"
                class:is-selected={value === property.id}><Check /></span
              >
              <Icon name={property.icon ?? "lucide-info"} />
              <span>{property.label}</span>
            </Command.Item>
          {/each}
        </Command.Group>
      </Command.List>
    </Command.Root>
  </Popover.Content>
</Popover.Root>
