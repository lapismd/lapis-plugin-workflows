<script lang="ts">
  import { AppShell, AppShellController } from "@lapismd/design-core/shell";
  import { Workflow, History } from "@lucide/svelte";
  import { onDestroy, untrack } from "svelte";
  import { WorkflowsController, type Section } from "./controller.svelte";
  import DefinitionEditor from "./DefinitionEditor.svelte";
  import { UNAVAILABLE_ON_HOST } from "./model";
  import type { WorkflowsPort } from "./port";
  import RunDetail from "./RunDetail.svelte";
  import RunsList from "./RunsList.svelte";
  import WorkflowList from "./WorkflowList.svelte";

  let {
    port,
  }: {
    /** The host's workflows port; absent means the host runs no workflows. */
    port: WorkflowsPort | null;
  } = $props();

  // A view is mounted for one port; the plugin remounts on a port change.
  const controller = untrack(() =>
    port ? new WorkflowsController(port) : null,
  );
  void controller?.start();
  onDestroy(() => controller?.dispose());

  const shell = new AppShellController({ leftWidth: 216, rightWidth: 256 });
  shell.right.setClosed(true);

  const section = $derived<Section>(controller?.section ?? "workflows");
  const sections: { id: Section; label: string; icon: typeof Workflow }[] = [
    { id: "workflows", label: "Workflows", icon: Workflow },
    { id: "runs", label: "Runs", icon: History },
  ];
  const title = $derived(
    controller?.editing ? "Edit workflow" : section === "runs" ? "Runs" : "Workflows",
  );
</script>

<div class="workflows" data-testid="workflows-shell">
  <AppShell.Root
    controller={shell}
    displayMode="auto"
    mobileBreakpoint={820}
    desktopMinMainWidth={300}
    class="workflows-shell"
  >
    <AppShell.Sidebar
      side="left"
      label="Workflow navigation"
      mobileLabel="Navigation"
      resizeLabel="Resize workflow navigation"
    >
      <AppShell.Sidebar.Header>
        <strong>Workflows</strong>
      </AppShell.Sidebar.Header>
      <AppShell.Sidebar.Body>
        <nav aria-label="Workflow sections">
          {#each sections as item (item.id)}
            {@const Icon = item.icon}
            <button
              type="button"
              class="nav-item"
              aria-current={section === item.id ? "page" : undefined}
              onclick={() => controller?.show(item.id)}
            >
              <Icon aria-hidden="true" />
              {item.label}
            </button>
          {/each}
        </nav>
      </AppShell.Sidebar.Body>
    </AppShell.Sidebar>
    <AppShell.Main>
      <AppShell.Toolbar>
        <AppShell.Sidebar.Toggle side="left" sidebarName="navigation" />
        <h1 class="title">{title}</h1>
      </AppShell.Toolbar>
      <AppShell.Body element="section" layout="regions">
        {#if controller}
          {#if controller.error}
            <p class="error" role="alert">{controller.error}</p>
          {/if}
          {#if controller.editing}
            <DefinitionEditor {controller} />
          {:else if section === "runs"}
            <div class="runs" class:with-detail={controller.selectedRun}>
              <div class="runs-list"><RunsList {controller} /></div>
              {#if controller.selectedRun}
                <div class="runs-detail"><RunDetail {controller} /></div>
              {/if}
            </div>
          {:else}
            <WorkflowList {controller} />
          {/if}
        {:else}
          <div class="unavailable" role="status">
            <strong>Workflows are unavailable</strong>
            <p>{UNAVAILABLE_ON_HOST.reason}</p>
          </div>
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
  .title {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 600;
  }
  nav {
    display: grid;
    gap: 0.125rem;
    padding: 0.5rem;
  }
  .nav-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.375rem 0.5rem;
    border: 0;
    border-radius: var(--radius, 0.375rem);
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }
  .nav-item:hover,
  .nav-item[aria-current="page"] {
    background: color-mix(in srgb, currentColor 8%, transparent);
  }
  .nav-item :global(svg) {
    width: 1rem;
    height: 1rem;
  }
  .error {
    flex: none;
    margin: 0.75rem 1rem 0;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--ui-destructive-foreground, #b91c1c);
    border-radius: var(--radius, 0.375rem);
    font-size: 0.8125rem;
  }
  .runs {
    flex: 1 1 0;
    width: 100%;
    min-width: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    height: 100%;
    min-height: 0;
    container-type: inline-size;
  }
  .runs.with-detail {
    grid-template-columns: minmax(14rem, 22rem) minmax(0, 1fr);
  }
  .runs-list,
  .runs-detail {
    min-width: 0;
    min-height: 0;
    overflow: auto;
  }
  .runs-detail {
    border-left: 1px solid var(--ui-border, var(--border, currentColor));
  }
  @container (max-width: 640px) {
    .runs.with-detail {
      grid-template-columns: minmax(0, 1fr);
    }
    .runs.with-detail .runs-list {
      display: none;
    }
    .runs-detail {
      border-left: 0;
    }
  }
  .unavailable {
    margin: 2rem auto;
    max-width: 28rem;
    padding: 0 1rem;
    text-align: center;
  }
  .unavailable p {
    margin: 0.5rem 0 0;
    opacity: 0.75;
  }
</style>
