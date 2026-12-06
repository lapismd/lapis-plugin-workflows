<script lang="ts">
  import { AppShell, AppShellController } from "@lapismd/design-core/shell";
  import { Workflow, History } from "@lucide/svelte";
  import type { WorkflowsAvailability } from "./model";

  let {
    availability,
  }: {
    availability: WorkflowsAvailability;
  } = $props();

  const shell = new AppShellController({ leftWidth: 216, rightWidth: 256 });
  shell.right.setClosed(true);

  type Section = "workflows" | "runs";
  let section = $state<Section>("workflows");
  const sections: { id: Section; label: string; icon: typeof Workflow }[] = [
    { id: "workflows", label: "Workflows", icon: Workflow },
    { id: "runs", label: "Runs", icon: History },
  ];
  const title = $derived(section === "runs" ? "Runs" : "Workflows");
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
              onclick={() => (section = item.id)}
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
        {#if availability.available}
          <p class="empty">No workflows yet.</p>
        {:else}
          <div class="unavailable" role="status">
            <strong>Workflows are unavailable</strong>
            <p>{availability.reason}</p>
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
  .empty,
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
