<script lang="ts">
  // Adapted from jj-store: the plugin shows its own inline notice because the
  // host owns notifications. The same props keep the copied views unchanged.
  let {
    title,
    message,
    severity,
    pending = false,
    action,
  }: {
    noticeKey?: string;
    title: string;
    message: string | null | undefined;
    severity?: string;
    lifetime?: string;
    pending?: boolean;
    action?: { id: string; label: string; run: () => void | Promise<unknown> };
    scope?: string;
  } = $props();
  // Informational notices clear themselves; errors stay until dismissed.
  let dismissed = $state(false);
  $effect(() => {
    void message;
    dismissed = false;
    if (severity !== "info" || !message) return;
    const timer = setTimeout(() => (dismissed = true), 5000);
    return () => clearTimeout(timer);
  });
</script>

{#if message && !pending && !dismissed}
  <div
    class="workflow-notice"
    data-severity={severity ?? "error"}
    role={severity === "info" ? "status" : "alert"}
  >
    <strong>{title}</strong>
    <span>{message}</span>
    {#if action}<button type="button" onclick={() => void action.run()}
        >{action.label}</button
      >{/if}
  </div>
{/if}

<style>
  .workflow-notice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
    padding: 0.375rem 1rem;
    border: 0;
    color: var(--ui-destructive-foreground, #b91c1c);
    font-size: 0.8125rem;
  }
  .workflow-notice[data-severity="info"] {
    color: inherit;
  }
  button {
    margin-left: auto;
    border: 1px solid var(--border, currentColor);
    border-radius: var(--radius, 0.375rem);
    background: transparent;
    color: inherit;
    font: inherit;
    padding: 0.125rem 0.5rem;
    cursor: pointer;
  }
</style>
