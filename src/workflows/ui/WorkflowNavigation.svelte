<script lang="ts">
  import WorkflowViewTabs from "./WorkflowViewTabs.svelte";
  import WorkflowToolbarSearch from "./WorkflowToolbarSearch.svelte";
  import type { WorkflowSelection } from "./controller/workflows-route-codec.js";
  let {
    selection,
    onChange,
  }: {
    selection: WorkflowSelection;
    onChange(fields: WorkflowSelection): void;
  } = $props();
  let open = $state(false);
  const tab = $derived(selection.tab ?? "workflows");
</script>

<div class="workflow-page__tabs workflow-navigation">
  <WorkflowViewTabs
    value={tab}
    sections={[
      { value: "workflows", label: "Workflows" },
      { value: "history", label: "History" },
    ]}
    label="Workflow views"
    hideTabs={open}
    onSelect={(tab) =>
      onChange({
        tab: tab as WorkflowSelection["tab"],
        state: undefined,
        trigger: undefined,
        author: undefined,
        workflow: undefined,
        home: undefined,
        run: undefined,
        at: undefined,
        attempt: undefined,
      })}
  >
    {#snippet leading()}<WorkflowToolbarSearch
        label={`Search ${tab}`}
        scope={`workflows:${tab}`}
        query={selection.q ?? ""}
        bind:open
        onQuery={(q) => onChange({ q: q || undefined })}
      />{/snippet}
  </WorkflowViewTabs>
</div>
