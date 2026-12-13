# Workflows

This standalone repository owns the Workflows plugin runtime ID, its view and the package-owned Workflows catalog. The workflow engine, definition schema and native port are owned elsewhere: the Rust engine in lapis-server and the host contract in Lapis Notes requirements LN-PLUG-151–164. This specification covers only what the plugin itself must do. See the [verification matrix](verification.md) for current evidence.

## LPW-REQ-001 — Plugin identity

Dependency version-only changes and recognized lockfile refreshes MAY omit
canonical specification edits for every author. The validator MUST inspect
content against every parent; new or removed dependencies, scripts, package
contracts and implementation changes retain their mapped specification gates.
Manifests and lockfiles own current dependency versions. Functional checks and
release qualification remain required.

**Requirement.** The package MUST expose a first-party external plugin with the stable `workflows` ID that is disabled by default.

### Acceptance details

- Importing the runtime exposes the plugin class, its ID and the view type.
- The manifest declares only host modules the runtime imports, and `scripts/check-runtime-imports.mjs` enforces that.
- The package consumes public Lapis packages through registry ranges and has no local links.

## LPW-REQ-002 — Command-classified view

**Requirement.** The plugin MUST register one movable view with `ViewAccess` command classification and an `open-workflows` command. The command MUST reveal an existing instance wherever it was moved, or create one. The plugin MUST NOT register duplicate palette entries.

### Acceptance details

- The command is classified through `ViewAccess` and not registered a second time.
- Opening again reveals the existing leaf instead of creating another.

## LPW-REQ-003 — Explicit host availability

**Requirement.** When the host admits no native workflows port, the view MUST state visibly that workflows are unavailable and why. It MUST NOT schedule, spawn or evaluate anything in the renderer. Navigation and layout MUST remain usable in that state.

### Acceptance details

- The unavailable state names the reason and the hosts that can run workflows.
- Section navigation still switches between Workflows and Runs.

## LPW-REQ-004 — Run vocabulary

**Requirement.** The plugin MUST present run states exactly as LN-PLUG-158 defines them: pending, running, cancel-requested, completed, failed, cancelled and skipped. Terminal states MUST be recognised as final. Trigger kinds MUST follow LN-PLUG-152.

### Acceptance details

- Every state in LN-PLUG-158 has a label and a terminal or active classification.
- Unsupported trigger kinds are shown as unsupported, never dropped.

## LPW-REQ-005 — App shell layout

**Requirement.** The view MUST use the Design Core App Shell body with the plugin-owned workflow layout: Workflows and History tabs, an overview card grid, and a history region with a workflow tree, resize handle and run list. It MUST NOT use a column canvas. The shell MUST fit its host and stay usable at narrow widths.

### Acceptance details

- The Workflows tab shows one card per definition and a create card; selecting anywhere on a card opens it, its switch, menu and approval chip keep their own action, and a card shows a pointer and a hover state.
- The History tab shows the workflow tree beside the run list with only the Trigger and Status filters, compact rows with a vault chip and date and clock-icon duration text centred on their icons, a run list that stays compact by sizing to its card rather than the viewport, keeping source and time on one line, and a full-body run detail, with tab controls where the Workflows tab's sit.

## LPW-REQ-006 — Definition editing

**Requirement.** Definitions MUST be edited through Form and YAML views of the plugin-owned editor dialog, with YAML in the Design Core code editor, over files in `.lapis/workflows/`. Form edits MUST be applied to the existing document so unmodelled fields survive. Writes MUST be conditional against the last read and report conflicts. Invalid YAML MUST stay editable without being saved, and supported fields outside the edited fragment MUST be preserved.

### Acceptance details

- Saving invalid YAML is refused with a visible error and keeps the user's text.
- Step timeouts use the Design Core quantity input, and the YAML view fills the editor body inside a small margin, framed with its border kept and no focus ring, and no centred reading column.
- Notices appear in the footer of the shell body and informational ones clear themselves.
- Fields the form does not model survive a round trip, and a step's command is edited in the Design Core code editor with shell highlighting.

## LPW-REQ-007 — Run and log presentation

**Requirement.** Runs MUST list with status, trigger, duration and attempt. Run detail MUST show ordered steps with incremental logs read from the evidence cursor, preserving ANSI colour and secret redaction supplied by the engine. The view MUST NOT refetch evidence it already holds.

### Acceptance details

- Appended evidence rows extend the visible log without duplicating earlier rows.
- Logs keep their order across polling and reconnects.
- Run detail stays pinned to the top corners of its pane so the Back and run action controls keep one position at every container width.
- The log console stays legible: status glyphs on coloured discs and the highlighted log settings item keep readable contrast, and every settings item has a leading icon.

## LPW-REQ-008 — Controls

**Requirement.** Users MUST be able to run now, cancel a running attempt, re-run, enable or disable a workflow and approve its exact commands. Control failures MUST remain visible and MUST NOT be retried automatically. Commands MUST NOT run before approval.

### Acceptance details

- Cancel is offered only for a running attempt; a finished run offers a split Re-run button, with Re-run all jobs and Re-run failed jobs, the latter only for a failed run.
- A run's vault shows as a chip with an icon, and a copy button for its unique id when it is known.
- Approval shows the exact command text as compact read-only syntax-highlighted YAML with no focus highlight, stays within the viewport with its footer visible, and is withdrawn when it changes.

## LPW-REQ-009 — App ownership

**Requirement.** The plugin MUST receive its App explicitly or derive it from its owning workspace leaf. Runtime and story code MUST NOT read or assign `globalThis.app`, and `pnpm check:app-ownership` MUST enforce that.

### Acceptance details

- The audit fails on `globalThis.app` in source and stories.
- Stories reach the App through the mounted root, not ambient state.

## LPW-REQ-010 — Package qualification

**Requirement.** The package MUST build a single ES module and stylesheet with only manifest-declared host imports. It MUST pass publint, and its Storybook interactions MUST pass accessibility checks. Visual baselines MUST stay pending human approval.

### Acceptance details

- `pnpm build` emits `dist/index.js` and `dist/styles.css` only.
- Storybook interaction tests pass axe with `a11y.test` set to `error`, and a Run History story seeds finished runs so the full History view is shown.

## LPW-REQ-011 — Workflows port boundary

**Requirement.** The UI MUST depend only on the `WorkflowsPort` contract, whose shapes mirror the native protocol. A host MUST supply the adapter through the plugin; an in-memory adapter MAY back previews and tests. The renderer MUST NOT parse, fingerprint or execute workflows outside such an adapter.

### Acceptance details

- Replacing the in-memory adapter with another port implementation requires no view change.
- The in-memory adapter enforces approval, fingerprint conflicts, concurrency and cursor semantics like the native service.
- A plugin with no port reports workflows unavailable.

## LPW-REQ-012 — Query triggers use metadata filters

**Requirement.** A query trigger MUST be edited as a metadata filter with the Design Core filter builder and saved as a Bases-compatible `filters` group. The editor MUST NOT depend on the Bases plugin, because the host evaluates the filter over its metadata index. Older `bases`, `type` and `view` queries MUST be kept as written until a filter replaces them.

### Acceptance details

- The filter round-trips between the builder and the saved YAML; a stored formula stays readable but cannot be added, and the editor says the host cannot evaluate it.
- Mode, threshold and check interval are editable beside the filter and omitted when default.
- The filter is editable with the Bases plugin disabled and the editor shows no Bases notice.

## LPW-REQ-013 — Native port adapter

**Requirement.** When the host has admitted a native workflows session, the plugin MUST use it as the workflows port. Definition sources MUST be read and written only inside `.lapis/workflows` as YAML. A host without a session MUST keep the Unavailable state.

### Acceptance details

- Commands pass through the admitted session without retry, and a reply of the wrong kind is rejected.
- Coded host errors surface as typed port errors the view can show.
- Re-running selected steps is rejected as unsupported because the engine runs whole workflows.

## LPW-REQ-014 — Panel placements

**Requirement.** The Workflows view MUST be demonstrated in the six supported movable-panel surfaces: Middle (Top Tabs), Stacked Tabs, Left Sidebar, Right Sidebar, Bottom Panel and Sidebar As a Group. Each placement MUST mount exactly one view in the smallest persisted workspace. Grouped placements MUST use the real group chrome.

### Acceptance details

- Each placement story asserts one view under its own leaf, the expected design-core host and surface, and workspace-view-host paint.
- Grouped stories assert the real group header is expanded.
- Each story carries its own public-import Show Code source and the `visual-pending` tag.

## LPW-REQ-015 — Registry screenshots

**Requirement.** The registry listing MUST use committed screenshots generated from package-owned stories of the full workspace shell.

### Acceptance details

- `registry.json` names a banner, an overview and gallery cards, each with alt text and a fixed `Plugins/Workflows/Registry Screenshots` story ID.
- Each story renders Workflows in the Lapis workspace shell over fictional workflows and run history.
- `pnpm registry:media:capture` writes preview, full, light and dark WebP files under `registry-assets/`, and `pnpm registry:media:check` fails when a committed file is stale.
- Capturing never reads or writes Visual Delta baselines.

## LPW-REQ-016 — Published Storybook

**Requirement.** The package Storybook MUST publish this specification beside the stories, and every push to `main` MUST deploy it to GitHub Pages.

### Acceptance details

- `Specification/Workflows` and `Specification/Verification` render the canonical Markdown sources.
- `Publish Storybook to GitHub Pages` builds the static Storybook and deploys `https://lapismd.github.io/lapis-plugin-workflows/`.
- The README links the published Storybook and shows the committed banner screenshot.

## LPW-REQ-017 — npm release

**Requirement.** After CI succeeds on `main`, the package MUST publish to the public npm registry through Changesets and GitHub Actions OIDC trusted publishing with provenance. Release package and runtime manifest version: `0.5.0`.

### Acceptance details

- Pending changesets open a “chore: version Workflows package” pull request that updates the package, manifest, changelog, README and this version declaration; otherwise the workflow publishes.
- The publish job runs only on `main` after `Validate` succeeds, never for pull requests, and uses the approval-gated `npm-production` environment with `id-token: write`; only after it succeeds, a separate read-only `notify-dependencies` job calls the pinned dependency-automation `notify.yml`, whose commit already lists this repository, without registry credentials.
- `Validate` uploads the tarball it prepares, and the publish job releases that tarball with provenance bound to `ci.yml` on `main`, never replacing an existing version with different bytes.
- The package installs into an empty consumer with its API peer through `pnpm smoke:packed`, and a clean consumer verifies the published version with signatures and publint.

## LPW-REQ-018 — Plugin registry release

**Requirement.** A published, stable Workflows release MUST be submitted to the Lapis plugin registry as a deterministic signed `.lapis-plugin` archive, only from the exact commit whose `Validate` check succeeded, and only after the same version is on npm.

### Acceptance details

- The submission runs trusted `main` workflow code and resolves the package-scoped tag `@lapis-notes/lapis-plugin-workflows@<version>` to a commit already merged into `main` whose latest `Validate` check from the `CI` workflow succeeded; prereleases, drafts and tags that differ from the package, manifest and `registry.json` versions are refused.
- The archive is staged from `dist` with `index.js` presented as the registry's `main.mjs`, the manifest entry path rewritten to match and nothing else changed, declaration files are left out and `pnpm registry:runtime:check` loads the archive signed with a disposable key.
- Signing and submission run only in the approval-gated `registry-production` environment with the pinned release key; a manual dry run verifies and prepares in `registry-verification` without signing, uploading or dispatching.
- The archive and its checksum are attached once and never replaced, and the `plugin_release` dispatch carries the coordinates read back from the published archive.

## LPW-REQ-019 — Note event triggers

**Requirement.** A note trigger MUST be edited as one or more of the created, modified, deleted and renamed events, with optional path globs and tags. At least one event MUST stay selected. Fields the form does not own inside the trigger MUST survive an edit.

### Acceptance details

- Events are switches, tags are chosen with an autocomplete fed by the vault's tags, and both round-trip through the YAML with the trigger summary listing the selected events.
- Unmodelled keys inside the note trigger, such as `debounce`, are kept when the form rewrites it.
- Switching the trigger kind starts a new trigger with that kind's defaults.

## LPW-REQ-020 — Criteria as filters or SQL

**Requirement.** A query trigger and a note trigger's per-note criteria MUST be editable as structured filters or as one read-only SQL query, switchable at any time. Only the active source MUST be saved, and the inactive one MUST stay in the form until the editor closes. Switching to SQL MUST start from the SQL for the current filter.

### Acceptance details

- Switching to SQL on an empty query shows SQL equivalent to the filter, and switching back keeps the filter.
- A Run preview button appears only when the port can preview, lists matching notes with a count, and shows a rejected query's reason as an alert.
- The in-memory preview rejects non-SELECT statements, several statements and tables outside the curated views, and labels its SQL results as sample data.

## LPW-REQ-021 — Step types

**Requirement.** A workflow step MUST be one of the types command, delay, webhook and set metadata. Each step type MUST have its own form, and changing a step's type MUST remove the previous type's keys without touching unrelated keys such as `env`. Unmodelled keys such as `concurrency` MUST survive form edits untouched.

### Acceptance details

- Keys the form does not model, such as `concurrency` and `env`, are kept when the form rewrites the definition.
- Delay, webhook and set-metadata inputs round-trip through `uses` and `with`, and unknown `with` keys survive.
- The webhook form explains the host allowlist, and header and property inputs use one `name: value` pair per line.
- The in-memory adapter parses typed steps and includes triggers, conditions and step bodies in the approval fingerprint.

## LPW-REQ-022 — Schedule editing

**Requirement.** A schedule trigger MUST be edited as an interval or as a cron expression with the Design Core Cron Editor. The editor MUST offer a friendly mode and a raw cron mode, show a summary and the next runs, and save the timezone with the cron expression.

### Acceptance details

- Interval and Cron are switchable, and the file holds only the chosen one.
- A common weekday expression such as `0 9 * * 1-5` opens in the friendly mode with its summary.
- An expression the friendly mode cannot show opens in raw mode with an explanation.

## LPW-REQ-023 — Native criteria preview

**Requirement.** The native adapter MUST implement the port's criteria preview through the host's `criteria_preview` command, sending filters or SQL as the criteria and returning the matching paths, total and truncation flag. A rejected query MUST surface as an `invalid` port error that keeps the server's reason.

### Acceptance details

- SQL wins over filters when both are present, and an empty query is rejected without a host call.
- The editor's Run preview uses the same port method for the in-memory and native adapters, and says when only the first paths are shown.
- The package depends on `@lapis-notes/api` `^0.13.0`, which types the command and the plugin trigger commands.

## LPW-REQ-024 — Plugin trigger and action definitions

**Requirement.** The definition form model MUST read and write `on: - plugin: { trigger, where? }` and the `plugin-action` step `{ action, input? }` of LN-PLUG-182. Edits MUST preserve every other key, including unknown `input` entries and other triggers.

### Acceptance details

- A plugin trigger's `trigger` and `where` round-trip, and clearing `where` removes the key.
- A `plugin-action` step keeps its `action` and typed `input` values, and changing its step type removes them; keys the form does not model survive an edit.
- The step-level `plugin-action` map is canonical: new or edited steps are written in it, and `uses: plugin-action` with `with` is read as the same step.
- A step in the older form is rewritten only when its action inputs change and its `with` holds nothing but `action` and `input`, so an unrelated save never alters its approved text.

## LPW-REQ-025 — Plugin trigger editing

**Requirement.** The trigger picker MUST offer a plugin event that selects one of the triggers the host registered. The editor MUST show the chosen trigger's title, description and payload fields, and a `where` condition over `event`, edited with the Design Core Condition List. A trigger the host does not list MUST appear as a definition problem.

### Acceptance details

- The select lists each registered trigger by title and shows its payload names and types.
- The `where` condition is a Condition List whose entries are saved as one expression, only when filled, and Reset removes the key.
- A saved trigger that is not listed stays selected and shows an alert saying it is unavailable.
- A host that cannot list plugin triggers raises no unavailable alert.

## LPW-REQ-026 — Plugin action step editing

**Requirement.** The step type picker MUST offer a plugin action chosen from the actions that enabled plugins declare in their manifests. The step form MUST edit each declared input by its type and mark required inputs. A saved action that no enabled plugin declares MUST appear as a definition problem.

### Acceptance details

- Actions come from valid `workflowActions` contributions of enabled plugins only.
- String, number and boolean inputs use a text field, a number field and a switch, and a required one is marked.
- A saved action that is not declared stays selected and shows an alert saying it is unavailable.

## LPW-REQ-027 — Plugin trigger port and preview

**Requirement.** The native adapter MUST list the host's registered plugin triggers through `plugin_triggers`, and MUST NOT register triggers itself, because the host registers enabled plugins' declarations (LN-PLUG-183). The in-memory adapter MUST simulate registered triggers so stories can exercise occurrences and definition problems.

### Acceptance details

- The adapter returns the listed declarations and rejects a reply of the wrong kind.
- The in-memory adapter marks a definition with an unknown plugin trigger or action as a problem that does not run.
- A simulated occurrence starts a run only for enabled, approved definitions whose `where` holds, and records the others as skipped.

## LPW-REQ-028 — Workflow conditions

**Requirement.** The trigger inspector MUST edit the workflow-level `when` list with the Design Core Condition List, offering All, Any and None groups, nested groups and Reset. Edits MUST be saved as the ordered list of expression strings and remove the key when no condition remains.

### Acceptance details

- Adding, removing and editing a condition changes only the `when` entries in the saved YAML.
- Switching a group between All, Any and None saves a single parenthesised expression.
- Entries the editor leaves alone are saved with their text and trailing comments unchanged.

## LPW-REQ-029 — Condition scope and raw conditions

**Requirement.** The host MUST supply the condition scope: `event.kind`, `event.path`, the `event.payload` fields of the selected plugin triggers, `run.started_at`, `run.local_date` and `vault`. A stored expression that cannot be shown as a group MUST appear as one raw condition and MUST NOT be dropped or rewritten.

### Acceptance details

- Completions under `event.payload` list the selected trigger's declared payload names.
- A `when` entry that mixes operators without parentheses is shown as a single raw condition and saved as written.
- The scope has no `steps` root, because no step has run when a trigger fires.

## LPW-REQ-030 — Multiple triggers

**Requirement.** The form model MUST read every `on` entry as a trigger list, and the inspector MUST show a repeatable list with add, remove and reorder. Each trigger MUST be edited in place by its saved position, keeping its comments and unmodelled keys through removal and reordering.

### Acceptance details

- Two triggers show as Trigger 1 and Trigger 2, and editing one leaves the other's saved text unchanged.
- A trigger added in the form is written as a new entry; the last remaining trigger cannot be removed.
- A saved entry of a kind the form does not model is listed as unsupported, moved with reordering and written back unchanged.

## LPW-REQ-031 — Single trigger shape

**Requirement.** A workflow with one trigger MUST be saved in the same shape as before multiple triggers: an unchanged definition MUST rewrite to identical text, so existing files and approval fingerprints do not change.

### Acceptance details

- Rewriting an unmodified one-trigger or two-trigger definition returns the saved text exactly.
- Editing a one-trigger workflow changes only the edited keys and keeps its comments.
