---
"@lapis-notes/lapis-plugin-workflows": minor
---

Write plugin actions as the canonical step-level `plugin-action` map and keep
reading `uses: plugin-action`; an older step is rewritten only when its action
inputs change.
