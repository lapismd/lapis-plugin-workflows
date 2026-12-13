<script lang="ts">
  import WorkflowSelect from "./WorkflowSelect.svelte";
  import Play from "@lucide/svelte/icons/play";
  import Clock from "@lucide/svelte/icons/clock";
  import FileText from "@lucide/svelte/icons/file-text";
  import Search from "@lucide/svelte/icons/search";
  import Plug from "@lucide/svelte/icons/plug";
  import { pluginCapabilityReader } from "../plugin-capability";
  import type { FormTrigger, TriggerKind } from "../lapis-definition";
  let {
    id,
    label = "When",
    trigger = $bindable(),
    disabled = false,
  }: {
    id: string;
    label?: string;
    trigger: FormTrigger;
    disabled?: boolean;
  } = $props();
  const read = pluginCapabilityReader();
</script>

<WorkflowSelect
  {id}
  {label}
  value={trigger.on}
  {disabled}
  options={[
    { value: "manual", label: "Run manually", Icon: Play },
    { value: "schedule", label: "On a schedule", Icon: Clock },
    { value: "note", label: "A note changes", Icon: FileText },
    { value: "query", label: "Query condition met", Icon: Search },
    { value: "plugin", label: "A plugin event", Icon: Plug },
  ]}
  onChange={(on) => {
    // The new trigger takes over the saved entry, so a same-kind pick keeps
    // that entry's comments and unmodelled keys.
    const origin = trigger.origin;
    const next: FormTrigger =
      on === "schedule"
        ? { on, every: "1h" }
        : on === "note"
          ? { on, events: ["create"] }
          : on === "query"
            ? { on, queryType: "metadata", mode: "transition", every: "5m" }
            : on === "plugin"
              ? { on, trigger: read().triggers?.[0]?.id ?? "" }
              : { on: on as TriggerKind };
    // Replace the fields in place so the trigger keeps its identity in the list.
    for (const key of Object.keys(trigger) as (keyof FormTrigger)[])
      delete trigger[key];
    Object.assign(trigger, next, origin === undefined ? {} : { origin });
  }}
/>
