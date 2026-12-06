<script lang="ts">
  import { CodeEditor } from "@lapismd/design-core/forms";
  import { yaml } from "@codemirror/lang-yaml";
  import { EditorState } from "@codemirror/state";
  import { EditorView } from "@codemirror/view";
  let {
    value = $bindable(""),
    disabled = false,
  }: { value?: string; disabled?: boolean } = $props();
  // Adapted from jj-store: the language is fixed to YAML, so the repository
  // language registry is not needed.
</script>

<CodeEditor
  bind:value
  language="yaml"
  extensions={[
    yaml(),
    EditorState.readOnly.of(disabled),
    EditorView.editable.of(!disabled),
  ]}
  ariaLabel="Workflow YAML"
  minHeight="28rem"
  syntaxDiagnostics={false}
/>
