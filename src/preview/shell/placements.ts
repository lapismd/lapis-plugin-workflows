// The six supported movable-panel surfaces, each the smallest persisted
// workspace shell that mounts exactly one Workflows view.
export type PanelLayout =
  | "middle-top-tabs"
  | "stacked-tabs"
  | "left-sidebar"
  | "right-sidebar"
  | "bottom-panel"
  | "sidebar-group";

export const PANEL_LAYOUTS: PanelLayout[] = [
  "middle-top-tabs",
  "stacked-tabs",
  "left-sidebar",
  "right-sidebar",
  "bottom-panel",
  "sidebar-group",
];

export const PANEL_PLACEMENTS: Record<PanelLayout, { name: string }> = {
  "middle-top-tabs": { name: "Middle (Top Tabs)" },
  "stacked-tabs": { name: "Stacked Tabs" },
  "left-sidebar": { name: "Left Sidebar" },
  "right-sidebar": { name: "Right Sidebar" },
  "bottom-panel": { name: "Bottom Panel" },
  "sidebar-group": { name: "Sidebar As a Group" },
};

/** The leaf id the panel is mounted under, per placement. */
export const PANEL_LEAF_ID: Record<PanelLayout, string> = {
  "middle-top-tabs": "panel-middle",
  "stacked-tabs": "panel-stacked",
  "left-sidebar": "panel-left",
  "right-sidebar": "panel-right",
  "bottom-panel": "panel-bottom",
  "sidebar-group": "panel-grouped",
};

const leaf = (id: string, title: string, icon: string, type: string) => ({
  id,
  type: "leaf",
  state: { type, state: {}, icon, title },
});
type Leaf = ReturnType<typeof leaf>;

const group = (id: string, children: Leaf[]) => ({
  id,
  type: "sidebar-group",
  name: "Automation",
  icon: "workflow",
  children,
  collapsed: Object.fromEntries(children.map((c) => [c.id, false])),
  panelSizes: Object.fromEntries(children.map((c) => [c.id, 100])),
});
type Item = Leaf | ReturnType<typeof group>;

const tabs = (
  id: string,
  children: Item[],
  options: { stacked?: boolean; currentTab?: number } = {},
) => ({
  id,
  type: "tabs",
  stacked: options.stacked ?? false,
  currentTab: options.currentTab ?? 0,
  children,
});

const split = (
  id: string,
  direction: "horizontal" | "vertical",
  children: ReturnType<typeof tabs>[],
  options: { width?: string; sizes?: number[] } = {},
) => ({
  id,
  type: "split",
  direction,
  sizes:
    options.sizes ?? children.map(() => 100 / Math.max(children.length, 1)),
  children,
  ...(options.width ? { width: options.width } : {}),
});

const emptyDock = (id: string) => split(id, "vertical", [], { width: "0px" });
const emptyBottom = () => ({ ...tabs("bottom-panel", []), height: "0px" });

const workflows = (id: string) =>
  leaf(id, "Workflows", "workflow", "workflows");
const context = () =>
  tabs("main-context-tabs", [
    leaf("panel-context", "Workspace", "layout-template", "empty"),
  ]);

/** Persisted workspace for one placement; every other dock stays empty. */
export function panelLayout(layout: PanelLayout): Record<string, unknown> {
  const base = {
    left: emptyDock("left"),
    right: emptyDock("right"),
    bottom: emptyBottom(),
    floating: [],
    active: "panel-context",
  };
  const main = (children: ReturnType<typeof tabs>[], sizes?: number[]) =>
    split("main", children.length > 1 ? "vertical" : "horizontal", children, {
      sizes,
    });
  switch (layout) {
    case "middle-top-tabs":
      return {
        ...base,
        main: main(
          [context(), tabs("main-panel-tabs", [workflows("panel-middle")])],
          [35, 65],
        ),
      };
    case "stacked-tabs":
      return {
        ...base,
        main: main(
          [
            context(),
            tabs(
              "main-stacked-tabs",
              [
                leaf(
                  "stacked-workspace",
                  "Workspace",
                  "layout-template",
                  "empty",
                ),
                workflows("panel-stacked"),
                leaf("stacked-reference", "Reference", "book-open", "empty"),
              ],
              { stacked: true, currentTab: 1 },
            ),
          ],
          [35, 65],
        ),
      };
    case "left-sidebar":
      return {
        ...base,
        main: main([context()]),
        left: split(
          "left",
          "vertical",
          [tabs("left-panel-tabs", [workflows("panel-left")])],
          { width: "30rem" },
        ),
      };
    case "right-sidebar":
      return {
        ...base,
        main: main([context()]),
        right: split(
          "right",
          "vertical",
          [tabs("right-panel-tabs", [workflows("panel-right")])],
          { width: "30rem" },
        ),
      };
    case "bottom-panel":
      return {
        ...base,
        main: main([context()]),
        bottom: {
          ...tabs("bottom-panel", [
            group("workflows-bottom-group", [workflows("panel-bottom")]),
          ]),
          height: "26rem",
        },
      };
    case "sidebar-group":
      return {
        ...base,
        main: main([context()]),
        right: split(
          "right",
          "vertical",
          [
            tabs("right-panel-tabs", [
              group("workflows-sidebar-group", [workflows("panel-grouped")]),
            ]),
          ],
          { width: "30rem" },
        ),
      };
  }
}
