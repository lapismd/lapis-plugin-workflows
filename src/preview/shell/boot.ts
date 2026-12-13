import {
  App,
  installApplicationCompatibility,
  MemoryAppDatabase,
  MemoryVaultAdapter,
  Plugin,
} from "@lapis-notes/api";
import { MemoryWorkflows, WorkflowsPlugin } from "../../lib/index";
import type { MemoryWorkflowsOptions } from "../../lib/index";
import {
  COMMENTS_ACTIONS,
  COMMENTS_DECLARATIONS,
  COMMENTS_KNOWN_ACTIONS,
  COMMENTS_PLUGIN_ID,
  COMMENTS_TRIGGERS,
  PREVIEW_NOTES,
  previewFiles,
} from "../fixtures";
import { panelLayout, type PanelLayout } from "./placements";

const leaf = (
  id: string,
  title: string,
  icon: string,
  type: string,
  state: Record<string, unknown> = {},
) => ({ id, type: "leaf", state: { type, state, icon, title } });

const emptyTabs = (id: string, width: string) => ({
  id: id + "-split",
  type: "split",
  direction: "vertical",
  sizes: [100],
  width,
  children: [{ id, type: "tabs", stacked: false, currentTab: 0, children: [] }],
});

/** Workflows in the main area with the side and bottom panels closed. */
function workspaceLayout() {
  return {
    main: {
      id: "workflows-tabs-split",
      type: "split",
      direction: "vertical",
      sizes: [100],
      children: [
        {
          id: "workflows-tabs",
          type: "tabs",
          stacked: false,
          currentTab: 0,
          children: [
            leaf("workflows-home", "Workflows", "workflow", "workflows"),
          ],
        },
      ],
    },
    left: { ...emptyTabs("left-tabs", "0px"), id: "left" },
    right: { ...emptyTabs("right-tabs", "0px"), id: "right" },
    bottom: {
      id: "bottom",
      type: "tabs",
      currentTab: 0,
      children: [],
      height: "0px",
    },
    floating: [],
    active: "workflows-home",
  };
}

export type ShellOptions = {
  /** Mount the view in one movable-panel surface instead of the main area. */
  layout?: PanelLayout;
  /** Extra files merged over the review vault. */
  files?: Record<string, string>;
  /** Start with the plugin disabled so a story can enable it. */
  enabled?: boolean;
  /**
   * Wire an in-memory workflows adapter over the vault's definition files.
   * Omit it to preview a host with no workflows port.
   */
  workflows?: Omit<MemoryWorkflowsOptions, "files"> | true;
  /**
   * Enable a fictional comments plugin whose manifest declares workflow
   * triggers and actions, and register those triggers with the in-memory
   * engine as a host does.
   */
  comments?: boolean;
};

/** Boots a real App over an in-memory vault with the Workflows plugin. */
export async function bootWorkflowsShell(options: ShellOptions = {}) {
  const {
    files = {},
    enabled = true,
    workflows,
    layout,
    comments = false,
  } = options;
  const id = "workflows-shell-" + crypto.randomUUID();
  const app = new App({
    version: "0.0.1-story",
    configPath: ".lapis/app.json",
    adapter: new MemoryVaultAdapter(
      {
        ".lapis/app.json": JSON.stringify({
          "appearence.interface.showTabTitleBar": true,
        }),
        ".lapis/workspace.json": JSON.stringify(
          layout ? panelLayout(layout) : workspaceLayout(),
        ),
        ...previewFiles(),
        ...files,
      },
      { name: "Studio", vaultId: id, clock: 1_700_000_000_000 },
    ),
    appDatabase: new MemoryAppDatabase(id),
    workspaceShell: { application: { name: "Lapis Notes" } },
    markdownRenderer: async () => {},
  });
  const releaseCompatibility = installApplicationCompatibility(app);
  app.plugins.registerCorePlugins([
    {
      plugin: WorkflowsPlugin,
      required: false,
      enabledByDefault: enabled,
      distribution: "first-party-external",
    },
  ]);
  if (comments)
    app.plugins.registerSystemExtensions([
      {
        manifest: {
          id: COMMENTS_PLUGIN_ID,
          name: "Comments",
          version: "0.1.0",
          lapis: {
            manifestVersion: 1,
            contributes: {
              operations: COMMENTS_ACTIONS.map((a) => ({
                id: a.operation,
                version: 1,
              })),
              workflowTriggers: COMMENTS_TRIGGERS,
              workflowActions: COMMENTS_ACTIONS,
            },
          },
        },
        enabledByDefault: true,
      },
    ]);
  await app.vault.load();
  await app.configuration.load();
  await app.plugins.loadPlugins({
    communityPlugins: "disabled",
    optionalCorePlugins: "configured",
  });
  let adapter: MemoryWorkflows | null = null;
  if (workflows) {
    const plugin = app.plugins.plugins.get("workflows");
    if (plugin instanceof WorkflowsPlugin) {
      const definitions = Object.fromEntries(
        Object.entries({ ...previewFiles(), ...files }).filter(([path]) =>
          path.startsWith(".lapis/workflows/"),
        ),
      );
      adapter = new MemoryWorkflows({
        ...(comments
          ? {
              pluginTriggers: COMMENTS_DECLARATIONS,
              pluginActions: COMMENTS_KNOWN_ACTIONS,
            }
          : {}),
        ...(workflows === true ? {} : workflows),
        notes: PREVIEW_NOTES,
        files: definitions,
      });
      plugin.setPort(adapter);
    }
  }
  const stopWatchingMetadata = app.metadataTypeManager.trackChanges();
  await app.metadataCache.load();
  await app.workspace.loadLayout();
  return {
    app,
    workflows: adapter,
    dispose: async () => {
      adapter?.dispose();
      stopWatchingMetadata();
      for (const plugin of [...app.plugins.corePlugins].reverse())
        await plugin.disable().catch(() => undefined);
      await app.workspace.disposeWorkspaceHost();
      await app.appDatabase.close();
      releaseCompatibility();
    },
  };
}
