# Workflows for Lapis

`@lapis-notes/lapis-plugin-workflows` is the first-party external Workflows plugin for [Lapis](https://github.com/lapismd/lapis-notes). It will show and edit declarative workflows stored as YAML in `.lapis/workflows/`, and the runs and logs of their executions.

The runtime plugin ID is `workflows`. The workflow engine and native port are not available yet, so the view currently reports workflows as unavailable on every host. See the [specification](spec/src/index.md) and Lapis Notes LN-PLUG-150–162.

## Development

```bash
pnpm install
pnpm storybook   # http://localhost:7048
pnpm check && pnpm test && pnpm build
```
