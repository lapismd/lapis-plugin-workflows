<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import { X } from "@lucide/svelte";
  import type { WorkflowsController } from "./controller.svelte";

  let { controller }: { controller: WorkflowsController } = $props();
  const editing = $derived(controller.editing);
  const dirty = $derived(editing ? editing.text !== editing.original : false);
</script>

{#if editing}
  <section class="editor" aria-label={`Edit ${editing.name}`}>
    <header>
      <h2>{editing.name}</h2>
      <code>{editing.path}</code>
      <Button
        size="sm"
        variant="ghost"
        aria-label="Close editor"
        onclick={() => controller.closeEditor()}
      >
        <X aria-hidden="true" />
      </Button>
    </header>
    <label class="field">
      <span class="label">YAML definition</span>
      <textarea
        spellcheck="false"
        value={editing.text}
        oninput={(e) => {
          if (controller.editing)
            controller.editing.text = e.currentTarget.value;
        }}
      ></textarea>
    </label>
    <p class="note">
      Changing a command withdraws its approval; approve it again from the list
      before it runs.
    </p>
    <footer>
      <Button
        size="sm"
        disabled={!dirty || editing.saving}
        onclick={() => controller.save()}
      >
        {editing.saving ? "Saving…" : "Save"}
      </Button>
      <Button size="sm" variant="outline" onclick={() => controller.closeEditor()}>
        Cancel
      </Button>
    </footer>
  </section>
{/if}

<style>
  .editor {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto auto;
    gap: 0.5rem;
    padding: 1rem;
    height: 100%;
    min-height: 0;
    box-sizing: border-box;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  h2 {
    margin: 0;
    font-size: 0.9375rem;
  }
  header code {
    flex: 1;
    font-size: 0.75rem;
    opacity: 0.7;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .field {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 0.25rem;
    min-height: 0;
  }
  .label {
    font-size: 0.75rem;
    opacity: 0.8;
  }
  textarea {
    resize: none;
    min-height: 12rem;
    padding: 0.625rem;
    border: 1px solid var(--ui-border, var(--border, currentColor));
    border-radius: var(--radius, 0.375rem);
    background: transparent;
    color: inherit;
    font-family: var(--font-mono, ui-monospace, monospace);
    font-size: 0.8125rem;
    line-height: 1.5;
    tab-size: 2;
  }
  textarea:focus-visible {
    outline: 2px solid var(--ui-ring, var(--ring, currentColor));
    outline-offset: 1px;
  }
  .note {
    margin: 0;
    font-size: 0.75rem;
    opacity: 0.7;
  }
  footer {
    display: flex;
    gap: 0.5rem;
  }
</style>
