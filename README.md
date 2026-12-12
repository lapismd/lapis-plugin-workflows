# Workflows for Lapis

[![CI](https://github.com/lapismd/lapis-plugin-workflows/actions/workflows/ci.yml/badge.svg)](https://github.com/lapismd/lapis-plugin-workflows/actions/workflows/ci.yml)
[![Storybook Pages](https://github.com/lapismd/lapis-plugin-workflows/actions/workflows/publish-storybook-pages.yml/badge.svg)](https://github.com/lapismd/lapis-plugin-workflows/actions/workflows/publish-storybook-pages.yml)
[![npm version](https://img.shields.io/npm/v/@lapis-notes/lapis-plugin-workflows.svg)](https://www.npmjs.com/package/@lapis-notes/lapis-plugin-workflows)
[![Storybook](https://img.shields.io/badge/storybook-live-ff4785?logo=storybook&logoColor=white)](https://lapismd.github.io/lapis-plugin-workflows/)

`@lapis-notes/lapis-plugin-workflows` is the first-party external Workflows plugin for [Lapis](https://github.com/lapismd/lapis-notes). It shows and edits declarative workflows stored as YAML in `.lapis/workflows/`, asks you to approve the commands they run, and follows each run's steps and logs.

The runtime plugin ID is `workflows`. Package version: `@lapis-notes/lapis-plugin-workflows@0.3.0`.

[![Workflows in the Lapis workspace](registry-assets/banner.preview.webp)](registry-assets/banner.full.webp)

<details>
<summary>More screenshots</summary>

[![Workflow definitions](registry-assets/gallery/definitions.preview.webp)](registry-assets/gallery/definitions.full.webp)

[![Run history](registry-assets/gallery/history.preview.webp)](registry-assets/gallery/history.full.webp)

[![Run details](registry-assets/gallery/logs.preview.webp)](registry-assets/gallery/logs.full.webp)

[![Workflow editor](registry-assets/gallery/editor.preview.webp)](registry-assets/gallery/editor.full.webp)

</details>

## Features

- **Workflow cards** for every definition in `.lapis/workflows/`, showing the trigger, the steps and whether the commands still need approval. An invalid file stays listed with the problem to fix.
- **Command approval** that shows the exact source before a workflow may run. Changing a definition requires approval again.
- **Run history** with status, trigger, duration and vault, filtered by trigger or status.
- **Run details** with each step's streamed logs, cancel, and re-run of all or failed jobs.
- **Editor** with a form for triggers and steps beside the YAML source. Triggers cover manual runs, schedules with a friendly cron editor, note created, modified, deleted and renamed events with optional per-note criteria, and metadata queries written as structured filters or read-only SQL. Steps can run a command, wait, call a webhook or set note metadata. Filters do not need the Bases plugin. Invalid YAML stays editable but is never saved.
- **Movable view** that works in the main area, a sidebar, a group or the bottom panel.

## Using Workflows

Run **Open workflows** from the command palette, or use the Workflows ribbon icon. Choose **Create workflow**, or open a card's menu to edit, run, approve, enable or view the history of a workflow.

```yaml
name: Notify on overdue tasks
enabled: true
on:
  - query:
      type: metadata
      filters:
        and:
          - { column: file, op: hasTag, value: [task] }
          - { column: due, op: <, value: today() }
      every: 5m
actions:
  - id: notify
    run: ./scripts/notify.sh "overdue task"
    timeout: 60s
```

Workflows run on the host, never in the browser. A host admits the native workflows port from `@lapis-notes/api`; Lapis Server does so when started with `LAPIS_SERVER_WORKFLOWS=1`. On a host without the port, the view reports workflows as unavailable. See the [specification](spec/src/index.md) and Lapis Notes LN-PLUG-151–164.

## Try it in Storybook

The package Storybook runs a real Lapis workspace that loads this plugin over an in-memory vault and workflows adapter. Open the [published Storybook](https://lapismd.github.io/lapis-plugin-workflows/), which also contains the specification, or run it locally.

```sh
pnpm install --frozen-lockfile
pnpm storybook
```

Then open one of the stories at <http://localhost:7048>:

- [Workflow definitions](http://localhost:7048/?path=/story/plugins-workflows-shell--definitions)
- [Run history](http://localhost:7048/?path=/story/plugins-workflows-shell--run-history)
- [Approve, run and watch logs](http://localhost:7048/?path=/story/plugins-workflows-shell--approve-run-and-watch-logs)
- [Query trigger as filters or SQL](http://localhost:7048/?path=/story/plugins-workflows-editor--query-filter-or-sql)
- [Note events and criteria](http://localhost:7048/?path=/story/plugins-workflows-editor--note-events-and-criteria)
- [Cron schedule editor](http://localhost:7048/?path=/story/plugins-workflows-editor--cron-schedule-editor)
- [Step types](http://localhost:7048/?path=/story/plugins-workflows-editor--step-types)
- [Unavailable host](http://localhost:7048/?path=/story/plugins-workflows-shell--unavailable)

Every successful CI run uploads the static Storybook as an artifact.

## Development

Use Node 24 and pnpm 10.34.5. Published LapisMD dependencies resolve through npm semver ranges, so package manifests stay portable and contain no machine-specific paths.

```sh
pnpm install --frozen-lockfile
pnpm spec:check
pnpm check
pnpm test
pnpm build
pnpm publint
pnpm exec playwright install chromium
pnpm test:storybook
pnpm build-storybook
```

Specification checks use mdBook. Requirements live under [`spec/src`](spec/src/index.md), and [the verification table](spec/src/verification.md) records the evidence for each one. Registry listing images come from package-owned stories through `pnpm registry:media:capture`, and `pnpm registry:media:check` fails when a committed image is stale.

## CI

CI runs the Tasks lanes in parallel: Governance, Quality, Unit tests, Static Storybook, and Storybook interactions (1/3), (2/3) and (3/3). Dependency audits run after those lanes. Validate fails unless every lane succeeds, then builds, lints and packs the npm artifact. `Publish Storybook to GitHub Pages` builds with `pnpm build-storybook` on every push to `main` and deploys `https://lapismd.github.io/lapis-plugin-workflows/`.
