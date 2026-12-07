import { View, type WorkspaceLeaf } from "@lapis-notes/api";
import { mount, unmount } from "svelte";
import type { QueryCapability, QueryProperty } from "../workflows/bases-filters";
import type { WorkflowsPort } from "../workflows/port";
import WorkflowsShell from "../workflows/WorkflowsShell.svelte";

export const WORKFLOWS_VIEW_TYPE = "workflows";
const BASES_PLUGIN_ID = "bases";
const PROPERTY_TYPES: readonly QueryProperty["type"][] = [
  "text",
  "multitext",
  "number",
  "checkbox",
  "date",
  "datetime",
];

export class WorkflowsView extends View {
  private component: Record<string, unknown> | null = null;

  constructor(
    leaf: WorkspaceLeaf,
    private readonly port: () => WorkflowsPort | null,
  ) {
    super(leaf);
  }

  getViewType() {
    return WORKFLOWS_VIEW_TYPE;
  }
  getDisplayText() {
    return "Workflows";
  }
  getIcon() {
    return "workflow";
  }
  protected onOpen(): Promise<void> {
    return Promise.resolve();
  }
  protected onClose(): Promise<void> {
    return Promise.resolve();
  }

  /** Bases filters need the Bases plugin; without it query triggers are off. */
  private queryCapability(): QueryCapability | null {
    if (!this.app.plugins.isPluginEnabled(BASES_PLUGIN_ID)) return null;
    const properties = Object.values(this.app.metadataTypeManager.properties)
      .map((property): QueryProperty => ({
        id: property.name,
        label: property.name,
        type: PROPERTY_TYPES.includes(property.type as QueryProperty["type"])
          ? (property.type as QueryProperty["type"])
          : "text",
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
    return { properties };
  }

  onload(): void {
    Object.assign(this.containerEl.style, {
      width: "100%",
      height: "100%",
      minHeight: "0",
      overflow: "hidden",
    });
    this.component = mount(WorkflowsShell, {
      target: this.containerEl,
      props: { port: this.port(), query: this.queryCapability() },
    }) as Record<string, unknown>;
  }

  onunload(): void {
    if (this.component) void unmount(this.component);
    this.component = null;
  }
}
