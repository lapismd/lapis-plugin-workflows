# Verification

Each row records current evidence. Planned rows depend on the native engine and port owned by lapis-server and Lapis Notes.

| Requirement | Status      | Evidence                                                                                                                                                |
| ----------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LPW-REQ-001 | Partial     | `src/lib/index.ts`, `src/workflows/model.test.ts`; package build, publint and a clean consumer install are still needed                                 |
| LPW-REQ-002 | Partial     | `src/lib/workflows-plugin.ts` and the `Plugins/Workflows/Shell` Unavailable story; moved-instance reveal and the six placement stories are still needed |
| LPW-REQ-003 | Partial     | `Plugins/Workflows/Shell` Unavailable story; renderer no-op assertion is still needed                                                                   |
| LPW-REQ-004 | Implemented | `src/workflows/model.test.ts`                                                                                                                           |
| LPW-REQ-005 | Partial     | `src/workflows/WorkflowsShell.svelte` and the Unavailable story; narrow-width and activity sidebar stories are still needed                             |
| LPW-REQ-006 | Planned     | Awaiting the native workflows port and definition schema (LN-PLUG-150, LN-PLUG-160)                                                                     |
| LPW-REQ-007 | Planned     | Awaiting the evidence cursor in the native protocol (LN-PLUG-157)                                                                                       |
| LPW-REQ-008 | Planned     | Awaiting the native workflows port (LN-PLUG-159, LN-PLUG-160)                                                                                           |
| LPW-REQ-009 | Implemented | `scripts/check-app-ownership.mjs` runs in `pnpm check` and `pnpm spec:check`                                                                            |
| LPW-REQ-010 | Partial     | CI runs build, publint and Storybook; baselines remain visual-pending                                                                                   |
