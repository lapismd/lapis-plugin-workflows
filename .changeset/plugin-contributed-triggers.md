---
"@lapis-notes/lapis-plugin-workflows": minor
---

Edit plugin-contributed workflow triggers and actions. The trigger picker gains "A plugin event", which selects one of the triggers the host registered with the engine (listed through the `plugin_triggers` command), shows its description and payload fields and takes a `where` condition over `event`. The step type picker gains "Plugin action", chosen from the `workflowActions` that enabled plugins declare in their manifests, with typed input fields. `on: - plugin: { trigger, where }` and `plugin-action` steps round-trip with every other key preserved, and a trigger or action no enabled plugin declares is shown as a definition problem. Requires `@lapis-notes/api` 0.13.
