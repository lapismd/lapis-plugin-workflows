<script lang="ts">
  import WorkflowSelect from "./WorkflowSelect.svelte";
  import Play from "@lucide/svelte/icons/play";
  import Clock from "@lucide/svelte/icons/clock";
  import FileText from "@lucide/svelte/icons/file-text";
  import Search from "@lucide/svelte/icons/search";
  import Plug from "@lucide/svelte/icons/plug";
  import { pluginCapabilityReader } from "../../../workflows/plugin-capability";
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
  const read = pluginCapabilityReader();
</script>

<WorkflowSelect
  id={`${id}-trigger`}
  label="When"
  value={definition.trigger.on}
  {disabled}
  options={[
    { value: "manual", label: "Run manually", Icon: Play },
    { value: "schedule", label: "On a schedule", Icon: Clock },
    { value: "note", label: "A note changes", Icon: FileText },
    { value: "query", label: "Query condition met", Icon: Search },
    { value: "plugin", label: "A plugin event", Icon: Plug },
  ]}
  onChange={(on) => {
    definition.trigger =
      on === "schedule"
        ? { on, every: "1h" }
        : on === "note"
          ? { on, events: ["create"] }
          : on === "query"
            ? { on, queryType: "metadata", mode: "transition", every: "5m" }
            : on === "plugin"
              ? { on, trigger: read().triggers?.[0]?.id ?? "" }
              : { on: on as TriggerKind };
  }}
/>
