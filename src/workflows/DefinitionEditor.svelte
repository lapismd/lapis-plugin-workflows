<script lang="ts">
  // Adapted from jj-store's WorkflowEditor: the same dialog frame, canvas and
  // footer around the design-core code editor. The Form tab is not carried
  // over because its trigger and action pickers model jj-store's agent and
  // conversation schema; Lapis definitions are edited as YAML.
  import { onMount } from "svelte";
  import * as Dialog from "@lapismd/design-core/shadcn/dialog";
  import { DialogFrame } from "@lapismd/design-core/forms/dialog";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import WorkflowYaml from "../jj/ui/store-workflows/WorkflowYaml.svelte";
  import "../jj/ui/store-workflows/workflow-editor.css";
  import type { WorkflowsPort } from "./port";

  let {
    port,
    path,
    onClose,
  }: {
    port: WorkflowsPort;
    /** Definition to edit; null starts a new workflow file. */
    path: string | null;
    onClose(): void;
  } = $props();

  let target = $state("");
  let original = $state("");
  let text = $state("");
  let ready = $state(false);
  let saving = $state(false);
  let error = $state("");
  const dirty = $derived(text !== original);

  onMount(async () => {
    try {
      if (path) {
        target = path;
        original = text = await port.readSource(path);
      } else {
        const taken = new Set((await port.list()).map((w) => w.path));
        let n = 1;
        while (taken.has(`.lapis/workflows/workflow-${n}.yml`)) n++;
        target = `.lapis/workflows/workflow-${n}.yml`;
        text = `name: Workflow ${n}\non: [manual]\nactions:\n  - id: step\n    run: echo hello\n`;
      }
      ready = true;
    } catch (cause) {
      error =
        cause instanceof Error ? cause.message : "Could not read the workflow";
    }
  });

  async function save() {
    saving = true;
    error = "";
    try {
      await port.writeSource(target, text);
      onClose();
    } catch (cause) {
      error =
        cause instanceof Error ? cause.message : "Could not save the workflow";
      saving = false;
    }
  }
</script>

<Dialog.Root
  open
  onOpenChange={(open) => {
    if (!open && !saving) onClose();
  }}
>
  <DialogFrame
    size="wide"
    surface="inset"
    class="workflow-editor-dialog"
    bodyPadding="none"
    title={path ? "Edit workflow" : "Create workflow"}
    description={target || "Edit the workflow definition."}
    busy={saving}
    style="width:min(72rem,calc(100vw - 2rem));height:88vh;max-height:88vh;"
  >
    <div class="workflow-editor workflow-editor--yaml">
      <div class="workflow-canvas">
        {#if error}<p class="workflow-editor-error" role="alert">{error}</p>{/if}
        <div class="workflow-yaml">
          <WorkflowYaml bind:value={text} disabled={!ready || saving} />
        </div>
      </div>
    </div>
    {#snippet footer()}<div class="workflow-editor-footer">
        <p class="workflow-editor-note">
          Changing a command withdraws its approval.
        </p>
        <div>
          <Button variant="outline" disabled={saving} onclick={onClose}
            >Cancel</Button
          ><Button disabled={!ready || !dirty || saving} onclick={save}
            >{saving ? "Saving…" : "Save workflow"}</Button
          >
        </div>
      </div>{/snippet}
  </DialogFrame>
</Dialog.Root>

<style>
  .workflow-editor-error {
    margin: 0;
    padding: 0.5rem 1.5rem 0;
    font-size: 0.8125rem;
    color: var(--ui-destructive-foreground, #b91c1c);
  }
  .workflow-editor-note {
    margin: 0;
    font-size: 0.75rem;
    opacity: 0.7;
  }
</style>
