<script lang="ts">
  import WorkflowSelect from "./WorkflowSelect.svelte";
  import Play from "@lucide/svelte/icons/play";
  import Clock from "@lucide/svelte/icons/clock";
  import FileText from "@lucide/svelte/icons/file-text";
  import Search from "@lucide/svelte/icons/search";
  import type {
    FormDefinition,
    TriggerKind,
  } from "../../../workflows/lapis-definition";
  let {
    id,
    definition = $bindable(),
    disabled = false,
  }: {
    id: string;
    definition: FormDefinition;
    disabled?: boolean;
  } = $props();
</script>

<WorkflowSelect
  id={`${id}-trigger`}
  label="When"
  value={definition.trigger.on}
  {disabled}
  options={[
    { value: "manual", label: "Run manually", Icon: Play },
    { value: "schedule", label: "On a schedule", Icon: Clock },
    { value: "note", label: "Note changed", Icon: FileText },
    { value: "query", label: "Query condition met", Icon: Search },
  ]}
  onChange={(on) => {
    definition.trigger =
      on === "schedule"
        ? { on, every: "1h" }
        : on === "query"
          ? { on, type: "tasks", view: "overdue" }
          : { on: on as TriggerKind };
  }}
/>
