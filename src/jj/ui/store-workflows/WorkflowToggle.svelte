<script lang="ts">
  import { Switch } from "@lapismd/design-core/shadcn/switch";
  let {
    id,
    label,
    description,
    checked,
    disabled = false,
    onChange,
  }: {
    id: string;
    label: string;
    description?: string;
    checked: boolean;
    disabled?: boolean;
    onChange(checked: boolean): void;
  } = $props();
</script>

<!-- One row: the switch, then its label, with the hint under the label. -->
<div class="workflow-toggle">
  <Switch
    {id}
    aria-label={label}
    aria-describedby={description ? `${id}-hint` : undefined}
    {checked}
    {disabled}
    onCheckedChange={onChange}
  />
  <label for={id}>{label}</label>
  {#if description}<p id={`${id}-hint`}>{description}</p>{/if}
</div>
