# Verification

Each row records current evidence. Planned rows depend on the native engine and port owned by lapis-server and Lapis Notes.

| Requirement | Status      | Evidence                                                                                                                                                                                                      |
| ----------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LPW-REQ-001 | Partial     | `src/lib/index.ts`, `src/workflows/model.test.ts`; package build, publint and a clean consumer install are still needed                                                                                       |
| LPW-REQ-002 | Partial     | `src/lib/workflows-plugin.ts` and the `Plugins/Workflows/Shell` Unavailable story; moved-instance reveal and the six placement stories are still needed                                                       |
| LPW-REQ-003 | Implemented | `Plugins/Workflows/Shell` Unavailable story; no port means no controller is created                                                                                                                           |
| LPW-REQ-004 | Implemented | `src/workflows/model.test.ts`                                                                                                                                                                                 |
| LPW-REQ-005 | Partial     | `WorkflowsShell.svelte`, copied jj-store views under `src/jj`, `Definitions` story; narrow-width stories are still needed                                                                                     |
| LPW-REQ-006 | Partial     | `Create workflow` and `Edit keeps invalid YAML unsaved` stories, `lapis-definition.test.ts`: Form and YAML views, unmodelled fields survive; conditional writes and conflict reporting are still needed       |
| LPW-REQ-007 | Partial     | `port-transport.test.ts`, `Approve run and watch logs` story: cursor-paged evidence, ordered steps, no refetch; ANSI colour and the attempt, trigger and duration columns come from the copied jj-store views |
| LPW-REQ-008 | Partial     | `Approve run and watch logs`, `Unapproved run is skipped` and `Cancel running run` stories; exact command text in the approval dialog, enable/disable and re-run are covered by the copied views              |
| LPW-REQ-009 | Implemented | `scripts/check-app-ownership.mjs` runs in `pnpm check` and `pnpm spec:check`                                                                                                                                  |
| LPW-REQ-010 | Partial     | CI runs build, publint and Storybook; baselines remain visual-pending                                                                                                                                         |
| LPW-REQ-011 | Implemented | `src/workflows/port.ts`, `memory-workflows.ts`, `controller.test.ts`: adapter semantics; plugin `setPort` and the Unavailable story                                                                           |
