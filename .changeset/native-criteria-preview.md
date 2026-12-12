---
"@lapis-notes/lapis-plugin-workflows": minor
---

Preview note criteria on the native engine: the Run preview in the workflow editor now asks lapis-server for the matching notes through the `criteria_preview` command, shows when only the first paths are listed, and keeps a rejected query's reason in the alert. Requires `@lapis-notes/api` 0.12.
