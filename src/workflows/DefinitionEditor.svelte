<script lang="ts">
  // Adapted from jj-store's WorkflowEditor: the same dialog frame, name,
  // actions menu, Form canvas with inspector, YAML canvas and footer. The
  // repository picker, runner labels and agent executors do not apply to a
  // vault, and notifications are shown inline.
  import { onMount } from "svelte";
  import * as Dialog from "@lapismd/design-core/shadcn/dialog";
  import { DialogFrame } from "@lapismd/design-core/forms/dialog";
  import * as Tabs from "@lapismd/design-core/shadcn/tabs";
  import { Button } from "@lapismd/design-core/shadcn/button";
  import WorkflowYaml from "../jj/ui/store-workflows/WorkflowYaml.svelte";
  import WorkflowEditorMenu from "../jj/ui/store-workflows/WorkflowEditorMenu.svelte";
  import WorkflowName from "../jj/ui/store-workflows/WorkflowName.svelte";
  import WorkflowForm from "../jj/ui/store-workflows/WorkflowForm.svelte";
  import "../jj/ui/store-workflows/workflow-editor.css";
  import {
    initialDefinition,
    readDefinition,
    writeDefinition,
    type FormDefinition,
  } from "./lapis-definition";
  import type { WorkflowsPort } from "./port";
  import {
    providePluginCapability,
    type PluginActionInfo,
  } from "./plugin-capability";
  import type { PluginTriggerDeclaration } from "@lapis-notes/api/native-workflows";

  let {
    port,
    path,
    onClose,
    onRun,
    pluginActions,
  }: {
    port: WorkflowsPort;
    /** Definition to edit; null starts a new workflow file. */
    path: string | null;
    onClose(): void;
    /** Starts a run of the saved definition. */
    onRun?(path: string): void;
    /** Actions enabled plugins declare; read live. Absent when unknown. */
    pluginActions?: () => PluginActionInfo[];
  } = $props();

  // Null until the host lists its registered triggers, and for a host that
  // cannot: the form then cannot tell an unknown trigger from a known one.
  let pluginTriggers = $state<PluginTriggerDeclaration[] | null>(null);
  providePluginCapability(() => ({
    triggers: pluginTriggers,
    actions: pluginActions?.() ?? null,
  }));

  let target = $state("");
  let original = $state("");
  let definition = $state<FormDefinition>(initialDefinition());
  let yaml = $state("");
  let mode = $state("form");
  let unapplied = $state(false);
  let inspector = $state(true);
  let creating = $state(false);
  let ready = $state(false);
  let saving = $state(false);
  let error = $state("");
  const id = $props.id();

  onMount(async () => {
    void port
      .pluginTriggers?.()
      .then((triggers) => (pluginTriggers = triggers))
      .catch(() => (pluginTriggers = null));
    try {
      if (path) {
        target = path;
        original = yaml = await port.readSource(path);
        try {
          definition = readDefinition(yaml, true);
        } catch (cause) {
          // An invalid file opens as YAML so it can be repaired.
          mode = "yaml";
          unapplied = true;
          error = message(cause);
        }
      } else {
        const taken = new Set((await port.list()).map((w) => w.path));
        let n = 1;
        while (taken.has(`.lapis/workflows/workflow-${n}.yml`)) n++;
        target = `.lapis/workflows/workflow-${n}.yml`;
        creating = true;
        definition = { ...initialDefinition(), name: `Workflow ${n}` };
        yaml = writeDefinition(definition);
      }
      ready = true;
    } catch (cause) {
      error = message(cause);
    }
  });

  const message = (cause: unknown) =>
    cause instanceof Error ? cause.message : "Invalid workflow";

  /** Turns the open definition into an unsaved copy in a new file. */
  async function duplicate() {
    try {
      const taken = new Set((await port.list()).map((w) => w.path));
      let n = 1;
      while (taken.has(`.lapis/workflows/workflow-${n}.yml`)) n++;
      target = `.lapis/workflows/workflow-${n}.yml`;
      if (mode === "yaml") definition = readDefinition(yaml, true);
      definition = {
        ...$state.snapshot(definition),
        name: `${definition.name || "Workflow"} copy`,
        enabled: false,
      };
      original = "";
      yaml = writeDefinition(definition, yaml);
      creating = true;
    } catch (cause) {
      error = message(cause);
    }
  }

  function switchMode(value: string) {
    error = "";
    if (value === "form" && mode === "yaml") {
      try {
        definition = readDefinition(yaml, true);
        unapplied = false;
      } catch (cause) {
        unapplied = true;
        error = `${message(cause)}. Form shows the last valid draft; your YAML text is retained.`;
      }
    } else if (value === "yaml" && !unapplied) {
      try {
        yaml = writeDefinition(definition, yaml);
      } catch (cause) {
        error = message(cause);
      }
    }
    mode = value;
  }

  async function save() {
    saving = true;
    error = "";
    try {
      const text =
        mode === "yaml" ? yaml : writeDefinition(definition, yaml || original);
      readDefinition(text);
      await port.writeSource(target, text);
      onClose();
    } catch (cause) {
      error = message(cause);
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
    title={creating ? "Create workflow" : "Edit workflow"}
    description={target || "Edit the workflow definition."}
    descriptionHidden
    busy={saving}
    style="width:min(72rem,calc(100vw - 2rem));height:88vh;max-height:88vh;"
  >
    {#snippet headerActions()}
      <WorkflowName
        bind:value={definition.name}
        disabled={saving || !ready || mode === "yaml"}
      />
      <WorkflowEditorMenu
        enabled={definition.enabled}
        disabled={saving || !ready}
        toggleDisabled={mode === "yaml"}
        onEnabled={(value) => (definition.enabled = value)}
        onEdit={() => {
          switchMode("form");
          inspector = true;
        }}
        onTrigger={path && onRun ? () => onRun(path) : undefined}
        onDuplicate={() => void duplicate()}
      />
    {/snippet}
    {#if error}<p class="workflow-editor-error" role="alert">{error}</p>{/if}
    {#if mode === "form"}<WorkflowForm
        bind:definition
        bind:inspector
        disabled={saving || !ready}
      />{:else}<div class="workflow-editor workflow-editor--yaml">
        <div class="workflow-canvas">
          <div class="workflow-yaml">
            <WorkflowYaml bind:value={yaml} disabled={saving || !ready} />
          </div>
        </div>
      </div>{/if}
    {#snippet footer()}<div class="workflow-editor-footer">
        <Tabs.Root value={mode} onValueChange={switchMode}
          ><Tabs.List aria-label="Workflow editor mode"
            ><Tabs.Trigger value="form">Form</Tabs.Trigger><Tabs.Trigger
              value="yaml">YAML</Tabs.Trigger
            ></Tabs.List
          ></Tabs.Root
        >
        <div>
          <Button variant="outline" disabled={saving} onclick={onClose}
            >Cancel</Button
          ><Button disabled={!ready || saving} onclick={save}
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
</style>
