<script lang="ts">
  import { AppShell, AppShellController } from "@lapismd/design-core/shell";
  import * as Empty from "@lapismd/design-core/shadcn/empty";
  import WorkflowIcon from "@lucide/svelte/icons/workflow";
  import { untrack } from "svelte";
  import DefinitionEditor from "./DefinitionEditor.svelte";
  import { UNAVAILABLE_ON_HOST } from "./model";
  import type { QueryCapability } from "./metadata-filters";
  import type { WorkflowsPort } from "./port";
  import type { PluginActionInfo } from "./plugin-capability";
  import { provideQueryCapability } from "./query-capability";
  import WorkflowsPage from "./WorkflowsPage.svelte";

  let {
    port,
    query = { properties: [] },
    pluginActions,
  }: {
    /** Actions enabled plugins declare in their manifests, read when needed. */
    pluginActions?: () => PluginActionInfo[];
    /** Vault properties offered to the filter editors; a function is read live. */
    query?: QueryCapability | (() => QueryCapability);
    /** The host's workflows port; absent means the host runs no workflows. */
    port: WorkflowsPort | null;
  } = $props();

  provideQueryCapability(() => {
    const current = typeof query === "function" ? query() : query;
    return {
      ...current,
      preview: current.preview ?? port?.preview?.bind(port),
    };
  });
  // A view is mounted for one port; the plugin remounts on a port change.
  const bound = untrack(() => port);
  // undefined = list, null = new definition, string = existing definition.
  let editing = $state<string | null | undefined>(undefined);

  // Same shell as jj-store: one body, no sidebars or column canvas.
  const shell = new AppShellController({ leftWidth: 0, rightWidth: 0 });
  shell.left.setClosed(true);
  shell.right.setClosed(true);
</script>

<div class="workflows" data-testid="workflows-shell">
  <AppShell.Root
    controller={shell}
    displayMode="auto"
    mobileBreakpoint={820}
    desktopMinMainWidth={300}
    class="workflows-shell"
  >
    <AppShell.Main>
      <AppShell.Body element="section" layout="regions">
        {#if !bound}
          <div class="unavailable" role="status">
            <Empty.Root>
              <Empty.Header>
                <Empty.Media variant="icon"
                  ><WorkflowIcon aria-hidden="true" /></Empty.Media
                >
                <Empty.Title>Workflows are unavailable</Empty.Title>
                <Empty.Description
                  >{UNAVAILABLE_ON_HOST.reason}</Empty.Description
                >
              </Empty.Header>
            </Empty.Root>
          </div>
        {:else}
          <WorkflowsPage port={bound} onEdit={(path) => (editing = path)} />
          {#if editing !== undefined}
            <DefinitionEditor
              port={bound}
              path={editing}
              {pluginActions}
              onClose={() => (editing = undefined)}
            />
          {/if}
        {/if}
      </AppShell.Body>
    </AppShell.Main>
  </AppShell.Root>
</div>

<style>
  .workflows {
    height: 100%;
    min-height: 0;
  }
  /* The shell must fit its host, or its rounded bottom edge is clipped. */
  .workflows :global(.workflows-shell) {
    height: 100%;
    min-height: 0;
    max-height: 100%;
  }
  .unavailable {
    margin: 2rem auto;
    max-width: 28rem;
    padding: 0 1rem;
  }
</style>
