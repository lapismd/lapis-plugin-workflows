<script lang="ts">
  import { CodeEditor } from "@lapismd/design-core/forms";
  import { EditorState } from "@codemirror/state";
  import { EditorView } from "@codemirror/view";
  let {
    id,
    value = $bindable(""),
    label = "SQL query",
    language = "sql",
    placeholder = "SELECT path FROM notes",
    minHeight = "7rem",
    disabled = false,
  }: {
    id: string;
    value?: string;
    label?: string;
    language?: string;
    placeholder?: string;
    minHeight?: string;
    disabled?: boolean;
  } = $props();
</script>

<div class="workflow-command" {id}>
  <CodeEditor
    bind:value
    {language}
    extensions={[
      EditorState.readOnly.of(disabled),
      EditorView.editable.of(!disabled),
    ]}
    ariaLabel={label}
    {placeholder}
    {minHeight}
    syntaxDiagnostics={false}
  />
</div>
