# Changelog

## 0.5.0

### Minor Changes

- f577dbb: Write plugin actions as the canonical step-level `plugin-action` map and keep
  reading `uses: plugin-action`; an older step is rewritten only when its action
  inputs change.

## 0.4.0

### Minor Changes

- 04fe722: Edit plugin-contributed workflow triggers and actions. The trigger picker gains "A plugin event", which selects one of the triggers the host registered with the engine (listed through the `plugin_triggers` command), shows its description and payload fields and takes a `where` condition over `event`. The step type picker gains "Plugin action", chosen from the `workflowActions` that enabled plugins declare in their manifests, with typed input fields. `on: - plugin: { trigger, where }` and `plugin-action` steps round-trip with every other key preserved, and a trigger or action no enabled plugin declares is shown as a definition problem. Requires `@lapis-notes/api` 0.13.

## 0.3.0

### Minor Changes

- 398b0de: Preview note criteria on the native engine: the Run preview in the workflow editor now asks lapis-server for the matching notes through the `criteria_preview` command, shows when only the first paths are listed, and keeps a rejected query's reason in the alert. Requires `@lapis-notes/api` 0.12.

## 0.2.0

### Minor Changes

- 75e20b8: Extend the workflow editor: note created, modified, deleted and renamed triggers with path, tag and per-note criteria, query and criteria editable as structured filters or read-only SQL with a Run preview, delay, webhook and set-metadata steps, and a friendlier cron editor with a raw mode. Metadata filters no longer require the Bases plugin. The native engine does not run these triggers and steps yet.

### Patch Changes

- 0d9d1c8: Polish the run detail: pin it to the top corners of its pane so the Back and run action controls keep one position at every container width, make the log settings menu dark with readable hover contrast and a leading icon on each item, and keep the failed and completed status glyphs readable on their coloured discs.

## 0.1.2

### Patch Changes

- d040786: Replace the registry logo with the linked gear, list and check workflow diagram, in the same transparent light and dark format as the other first-party plugins, and align the registry accent colour with it.

## 0.1.1

### Patch Changes

- 029e9b4: Submit published Workflows releases to the Lapis plugin registry as signed installable archives.

## 0.1.0

- Initial Workflows plugin: declarative vault workflows with triggers, executors, runs and logs.
