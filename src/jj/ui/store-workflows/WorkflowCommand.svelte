<script lang="ts">
  import { CodeEditor } from "@lapismd/design-core/forms";
  import { StreamLanguage } from "@codemirror/language";
  import { shell } from "@codemirror/legacy-modes/mode/shell";
  import { EditorState } from "@codemirror/state";
  import { EditorView } from "@codemirror/view";
  let {
    id,
    value = $bindable(""),
    disabled = false,
  }: { id: string; value?: string; disabled?: boolean } = $props();
  // Command text is shell: the same design-core editor as the YAML view with
  // the shell grammar, sized for a few lines.
</script>

<div class="workflow-command" {id}>
  <CodeEditor
    bind:value
    language="bash"
    extensions={[
      StreamLanguage.define(shell),
      EditorState.readOnly.of(disabled),
      EditorView.editable.of(!disabled),
    ]}
    ariaLabel="Command"
    placeholder="echo hello"
    minHeight="6rem"
    syntaxDiagnostics={false}
  />
</div>
