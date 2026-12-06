<script lang="ts">
  import type { RunStatus } from "./model";

  let { status }: { status: RunStatus } = $props();
  const labels: Record<RunStatus, string> = {
    pending: "Pending",
    running: "Running",
    cancel_requested: "Cancelling",
    completed: "Completed",
    failed: "Failed",
    cancelled: "Cancelled",
    skipped: "Skipped",
  };
</script>

<span class="status" data-status={status} data-testid="run-status">
  <span class="dot" aria-hidden="true"></span>{labels[status]}
</span>

<style>
  .status {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.75rem;
    white-space: nowrap;
  }
  .dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: currentColor;
    opacity: 0.45;
  }
  [data-status="running"] .dot,
  [data-status="cancel_requested"] .dot {
    background: var(--ui-info, #2563eb);
    opacity: 1;
    animation: pulse 1.2s ease-in-out infinite;
  }
  [data-status="completed"] .dot {
    background: var(--ui-success, #16a34a);
    opacity: 1;
  }
  [data-status="failed"] .dot {
    background: var(--ui-destructive, var(--destructive, #dc2626));
    opacity: 1;
  }
  @keyframes pulse {
    50% {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .dot {
      animation: none !important;
    }
  }
</style>
