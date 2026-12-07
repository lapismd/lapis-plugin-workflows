<script lang="ts">
  import { Badge } from "@lapismd/design-core/shadcn/badge";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import Check from "@lucide/svelte/icons/check";
  import Copy from "@lucide/svelte/icons/copy";
  import FolderGit from "@lucide/svelte/icons/folder-git-2";

  // A vault shown as a chip with its icon. When the vault's unique id is
  // known, a small button beside it copies the id.
  let {
    name,
    uid,
  }: {
    name: string;
    uid?: string;
  } = $props();
  let copied = $state(false);
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
    } catch {
      return;
    }
    copied = true;
    clearTimeout(timer);
    timer = setTimeout(() => (copied = false), 1500);
  }
</script>

<span class="workflow-vault-chip">
  <Badge variant="secondary" class="workflow-vault-chip__badge" title={uid}
    ><FolderGit aria-hidden="true" />{name}</Badge
  >
  {#if uid}<Button
      variant="ghost"
      size="icon-xs"
      class="workflow-vault-chip__copy"
      aria-label={copied ? "Vault ID copied" : `Copy vault ID for ${name}`}
      title={copied ? "Copied" : `Copy ${uid}`}
      onclick={copy}
      >{#if copied}<Check aria-hidden="true" />{:else}<Copy
          aria-hidden="true"
        />{/if}</Button
    >{/if}
</span>

<style>
  .workflow-vault-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    max-width: 100%;
    min-width: 0;
  }
  .workflow-vault-chip :global(.workflow-vault-chip__badge) {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    width: fit-content;
    max-width: 100%;
    background: color-mix(in srgb, var(--primary) 12%, var(--background));
    color: var(--foreground);
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .workflow-vault-chip :global(.workflow-vault-chip__copy) {
    color: var(--muted-foreground);
  }
</style>
