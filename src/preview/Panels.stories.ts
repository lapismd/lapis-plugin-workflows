import type { Meta, StoryObj } from "@storybook/svelte-vite";
import type { App } from "@lapis-notes/api";
import { expect, waitFor, within } from "storybook/test";
import WorkflowsShellDemo from "./shell/WorkflowsShellDemo.svelte";
import {
  PANEL_LAYOUTS,
  PANEL_LEAF_ID,
  PANEL_PLACEMENTS,
  type PanelLayout,
} from "./shell/placements";

// Workflows is a command-opened movable panel, so each supported surface is
// mounted from the smallest persisted workspace with exactly one instance.
const meta = {
  title: "Plugins/Workflows/Panels/Workflows",
  component: WorkflowsShellDemo,
  tags: ["visual-pending", "test"],
  argTypes: { displayMode: { control: false }, options: { control: false } },
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
    docs: {
      canvas: { className: "workspace-shell-docs-canvas" },
      story: { height: "700px", inline: false },
    },
  },
} satisfies Meta<typeof WorkflowsShellDemo>;
export default meta;
type Story = StoryObj<typeof meta>;

const HOST: Record<PanelLayout, string> = {
  "middle-top-tabs": "workspace-tabs",
  "stacked-tabs": "workspace-stacked-tabs",
  "left-sidebar": "workspace-sidebar",
  "right-sidebar": "workspace-sidebar",
  "bottom-panel": "workspace-bottom-panel-group",
  "sidebar-group": "workspace-sidebar-group",
};
const SURFACE: Record<PanelLayout, string> = {
  "middle-top-tabs": "body",
  "stacked-tabs": "body",
  "left-sidebar": "left-sidebar",
  "right-sidebar": "right-sidebar",
  "bottom-panel": "bottom-panel",
  "sidebar-group": "right-sidebar",
};

function source(layout: PanelLayout): string {
  return `import { App, installApplicationCompatibility, MemoryAppDatabase, MemoryVaultAdapter } from "@lapis-notes/api";
import { WorkspaceShell } from "@lapis-notes/workspace";
import { WorkflowsPlugin, MemoryWorkflows } from "@lapis-notes/lapis-plugin-workflows";

// Placement: ${PANEL_PLACEMENTS[layout].name}. The persisted workspace opens the
// "workflows" view as leaf "${PANEL_LEAF_ID[layout]}"; every other dock is empty.
const app = new App({
  version: "1.0.0",
  configPath: ".lapis/app.json",
  adapter: new MemoryVaultAdapter({
    ".lapis/app.json": "{}",
    ".lapis/workspace.json": JSON.stringify(panelLayout("${layout}")),
    ".lapis/workflows/archive.yml": "name: Archive finished notes\\non: [manual]\\nactions:\\n  - id: archive\\n    run: ./scripts/archive.sh\\n",
  }),
  appDatabase: new MemoryAppDatabase("workflows-panel"),
  markdownRenderer: async () => {},
});
installApplicationCompatibility(app);
app.plugins.registerCorePlugins([
  { plugin: WorkflowsPlugin, required: false, enabledByDefault: true,
    distribution: "first-party-external" },
]);
await app.vault.load();
await app.configuration.load();
await app.plugins.loadPlugins({ communityPlugins: "disabled", optionalCorePlugins: "configured" });
const plugin = app.plugins.plugins.get("workflows");
if (plugin instanceof WorkflowsPlugin) plugin.setPort(new MemoryWorkflows({ files }));
await app.workspace.loadLayout();
// <WorkspaceShell {app} displayMode="desktop" workspaceLabel="Workflows" />`;
}

function placement(layout: PanelLayout, description: string): Story {
  return {
    args: { options: { layout, workflows: { stepDelayMs: 0 } } },
    parameters: {
      docs: {
        description: { story: description },
        source: { code: source(layout), language: "typescript", type: "code" },
      },
    },
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement);
      await waitFor(
        () =>
          expect(canvas.getByTestId("workflows-shell-demo")).toHaveAttribute(
            "data-status",
            "ready",
          ),
        { timeout: 20_000 },
      );
      await waitFor(
        () => {
          expect(
            canvasElement.querySelector('[data-app-shell-ready="true"]'),
          ).not.toBeNull();
          expect(canvas.getAllByTestId("workflows-shell")).toHaveLength(1);
        },
        { timeout: 20_000 },
      );
      // Let the shell settle so the host chain is final.
      await new Promise((resolve) => setTimeout(resolve, 150));
      const root = canvasElement.querySelector<
        HTMLElement & { __lapisApp?: App }
      >('[data-testid="workflows-shell-demo"]');
      const app = root?.__lapisApp;
      if (!app) throw Error("The panel story has no Lapis app.");
      // Exactly one view, opened under the placement's own leaf.
      const leaves = app.workspace.getLeavesOfType("workflows");
      expect(leaves).toHaveLength(1);
      expect(leaves[0]!.id).toBe(PANEL_LEAF_ID[layout]);
      // The expected design-core destination host, view host and paint.
      const panel = canvas.getByTestId("workflows-shell");
      const host = panel.closest(
        `[data-ui-component="${HOST[layout]}"]`,
      ) as HTMLElement | null;
      expect(host).not.toBeNull();
      const surface = panel.closest(
        "[data-workspace-surface]",
      ) as HTMLElement | null;
      expect(surface).toHaveAttribute(
        "data-workspace-surface",
        SURFACE[layout],
      );
      const viewHost = panel.closest(
        '[data-ui-component="workspace-view-host"]',
      ) as HTMLElement | null;
      expect(viewHost).not.toBeNull();
      const win = canvasElement.ownerDocument.defaultView!;
      const direct = layout === "left-sidebar" || layout === "right-sidebar";
      const paint = direct
        ? surface
        : canvasElement.querySelector('[data-workspace-surface="body"]');
      expect(win.getComputedStyle(viewHost!).backgroundColor).toBe(
        win.getComputedStyle(paint as Element).backgroundColor,
      );
      if (direct)
        expect(host).toHaveAttribute(
          "data-workspace-sidebar-side",
          layout === "left-sidebar" ? "left" : "right",
        );
      if (layout === "bottom-panel" || layout === "sidebar-group") {
        const header = host?.querySelector<HTMLElement>(
          'button[data-ui-part="panel-header"]',
        );
        expect(header).not.toBeNull();
        expect(header).toHaveAttribute("aria-expanded", "true");
      }
      // The defining interaction: the workflow list renders from the port.
      await expect(
        await canvas.findByText(
          "Archive finished notes",
          {},
          { timeout: 20_000 },
        ),
      ).toBeVisible();
      // Document-independent: no Markdown view is mounted.
      expect(app.workspace.getLeavesOfType("markdown")).toHaveLength(0);
    },
  };
}

const descriptions: Record<PanelLayout, string> = {
  "middle-top-tabs":
    "Workflows in a top-tab group beside the main workspace area.",
  "stacked-tabs": "Workflows as the active card of a stacked-tab group.",
  "left-sidebar": "Workflows docked in the left sidebar.",
  "right-sidebar": "Workflows docked in the right sidebar.",
  "bottom-panel":
    "Workflows inside the real bottom-panel group with its group chrome.",
  "sidebar-group":
    "Workflows inside the real sidebar group on the right sidebar.",
};

export const MiddleTopTabs: Story = {
  name: "Middle (Top Tabs)",
  ...placement("middle-top-tabs", descriptions["middle-top-tabs"]),
};
export const StackedTabs: Story = {
  name: "Stacked Tabs",
  ...placement("stacked-tabs", descriptions["stacked-tabs"]),
};
export const LeftSidebar: Story = {
  name: "Left Sidebar",
  ...placement("left-sidebar", descriptions["left-sidebar"]),
};
export const RightSidebar: Story = {
  name: "Right Sidebar",
  ...placement("right-sidebar", descriptions["right-sidebar"]),
};
export const BottomPanel: Story = {
  name: "Bottom Panel",
  ...placement("bottom-panel", descriptions["bottom-panel"]),
};
export const SidebarGroup: Story = {
  name: "Sidebar As a Group",
  ...placement("sidebar-group", descriptions["sidebar-group"]),
};

void PANEL_LAYOUTS;
