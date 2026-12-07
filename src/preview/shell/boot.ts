import {
  App,
  installApplicationCompatibility,
  MemoryAppDatabase,
  MemoryVaultAdapter,
  Plugin,
} from "@lapis-notes/api";
import { MemoryWorkflows, WorkflowsPlugin } from "../../lib";
import type { MemoryWorkflowsOptions } from "../../lib";
import { previewFiles } from "../fixtures";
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

/** Stands in for the Bases plugin so query triggers see it enabled. */
class BasesStub extends Plugin {
  constructor(app: App) {
    super(app, {
      id: "bases",
      name: "Bases",
      version: "0.0.0",
      minAppVersion: "0.0.1",
      description: "Story stand-in for the Bases plugin.",
      author: "Lapis Notes",
    });
  }
  onload(): void {}
}

export type ShellOptions = {
  /** Mount the view in one movable-panel surface instead of the main area. */
  layout?: PanelLayout;
  /** Enable a stand-in Bases plugin so query triggers can edit filters. */
  bases?: boolean;
  /** Extra files merged over the review vault. */
  files?: Record<string, string>;
  /** Start with the plugin disabled so a story can enable it. */
  enabled?: boolean;
  /**
   * Wire an in-memory workflows adapter over the vault's definition files.
   * Omit it to preview a host with no workflows port.
   */
  workflows?: Omit<MemoryWorkflowsOptions, "files"> | true;
};

/** Boots a real App over an in-memory vault with the Workflows plugin. */
export async function bootWorkflowsShell(options: ShellOptions = {}) {
  const {
    files = {},
    enabled = true,
    workflows,
    bases = false,
    layout,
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
    ...(bases
      ? [
          {
            plugin: BasesStub,
            required: false,
            enabledByDefault: true,
            distribution: "first-party-external" as const,
          },
        ]
      : []),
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
        ...(workflows === true ? {} : workflows),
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
