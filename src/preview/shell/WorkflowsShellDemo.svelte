<script lang="ts">
  import {
    WorkspaceShell,
    type WorkspaceShellProps,
  } from "@lapis-notes/workspace";
  import { onMount } from "svelte";
  import type { App } from "@lapis-notes/api";
  import "@lapis-notes/ui/theme.css";

  import { bootWorkflowsShell, type ShellOptions } from "./boot";

  let {
    displayMode = "desktop",
    options = {},
  }: {
    displayMode?: WorkspaceShellProps["displayMode"];
    options?: ShellOptions;
  } = $props();

  let app = $state<App | null>(null);
  let status = $state<"booting" | "ready" | "error">("booting");
  let errorMessage = $state("");
  let root = $state<HTMLDivElement>();

  $effect(() => {
    if (!root || !app) return;
    const ownedRoot = root as HTMLDivElement & { __lapisApp?: App };
    ownedRoot.__lapisApp = app;
    return () => {
      if (ownedRoot.__lapisApp === app) delete ownedRoot.__lapisApp;
    };
  });

  onMount(() => {
    let cancelled = false;
    const runtimePromise = bootWorkflowsShell(options);
    void runtimePromise
      .then((runtime) => {
        if (cancelled) return;
        app = runtime.app;
        status = "ready";
      })
      .catch((error) => {
        status = "error";
        errorMessage = error instanceof Error ? error.message : String(error);
      });

    return () => {
      cancelled = true;
      void runtimePromise.then((runtime) => runtime.dispose());
    };
  });
</script>

<div
  bind:this={root}
  class="workflows-shell-demo"
  class:workflows-shell-demo--mobile={displayMode === "mobile"}
  class:workflows-shell-demo--panel={Boolean(options.layout)}
  data-testid="workflows-shell-demo"
  data-display-mode={displayMode}
  data-status={status}
>
  <span
    class="workflows-shell-demo__status"
    data-testid="workflows-shell-status"
  >
    {status}
  </span>
  {#if status === "error"}
    <div class="workflows-shell-demo__error" role="alert">
      Unable to start the Workflows workspace: {errorMessage}
    </div>
  {:else if app}
    <WorkspaceShell {app} {displayMode} workspaceLabel="Workflows" />
  {/if}
</div>

<style>
  :global(html:has(body.sb-main-fullscreen .workflows-shell-demo)),
  :global(body.sb-main-fullscreen:has(.workflows-shell-demo)) {
    height: 100%;
    height: 100dvh;
    max-height: 100%;
    overflow: hidden;
  }

  :global(
    body.sb-main-fullscreen:has(#storybook-root .workflows-shell-demo)
      #storybook-root
  ),
  :global(
    body.sb-main-fullscreen #storybook-root:has(.workflows-shell-demo) > *
  ) {
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    max-width: 100%;
    max-height: 100%;
    min-height: 0;
    overflow: hidden;
    padding: 0 !important;
  }

  .workflows-shell-demo {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    max-height: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    color: var(--ui-workspace-foreground, var(--foreground));
    background: var(--ui-workspace-background, var(--background));
  }

  :global(.workspace-shell-docs-canvas) .workflows-shell-demo {
    height: 700px;
    max-height: 700px;
    min-height: 700px;
  }

  /* A movable-panel story owns its viewport so docked groups can size. */
  .workflows-shell-demo--panel {
    height: 100dvh;
    max-height: 100dvh;
  }

  :global(.workspace-shell-docs-canvas) .workflows-shell-demo--panel {
    height: 700px;
    max-height: 700px;
  }

  .workflows-shell-demo--mobile {
    width: min(26.875rem, 100%);
    margin-inline: auto;
    border-inline: 1px solid var(--ui-border, var(--border));
    box-shadow: 0 1.5rem 4rem
      color-mix(in srgb, var(--foreground) 14%, transparent);
  }

  .workflows-shell-demo
    > :global([data-ui-component="lapis-workspace-shell"]) {
    flex: 1 1 0;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
  }

  .workflows-shell-demo__status {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
  }

  .workflows-shell-demo__error {
    margin: 2rem;
    border: 1px solid var(--ui-border, currentColor);
    border-radius: 0.5rem;
    padding: 1rem;
  }
</style>
