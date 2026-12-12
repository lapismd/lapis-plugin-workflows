import { View, type WorkspaceLeaf } from "@lapis-notes/api";
import { mount, unmount } from "svelte";
import type {
  QueryCapability,
  QueryProperty,
} from "../workflows/metadata-filters";
import { readPluginActions } from "../workflows/plugin-capability";
import type { WorkflowsPort } from "../workflows/port";
import WorkflowsShell from "../workflows/WorkflowsShell.svelte";

export const WORKFLOWS_VIEW_TYPE = "workflows";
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

  /** Tags used in the vault, without the leading hash, for suggestions. */
  private vaultTags(): string[] {
    const tags = new Set<string>();
    for (const file of this.app.vault.getMarkdownFiles()) {
      const cache = this.app.metadataCache.getFileCache(file);
      for (const t of cache?.tags ?? []) tags.add(t.tag.replace(/^#/, ""));
      const fm = cache?.frontmatter?.tags;
      for (const t of Array.isArray(fm)
        ? fm
        : typeof fm === "string"
          ? [fm]
          : [])
        tags.add(String(t).replace(/^#/, ""));
      if (tags.size >= 500) break;
    }
    return [...tags].sort((a, b) => a.localeCompare(b));
  }

  /** The indexed vault properties; the host evaluates filters, not Bases. */
  private queryCapability(): QueryCapability {
    const properties = Object.values(this.app.metadataTypeManager.properties)
      .map((property): QueryProperty => ({
        id: property.name,
        label: property.name,
        type: PROPERTY_TYPES.includes(property.type as QueryProperty["type"])
          ? (property.type as QueryProperty["type"])
          : "text",
        icon: this.app.metadataTypeManager.registeredTypeWidgets?.[
          property.type ?? ""
        ]?.icon,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
    return { properties, tags: this.vaultTags() };
  }

  /** Valid workflow actions declared by enabled plugins' manifests. */
  private pluginActions() {
    const { lapisExtensions, systemExtensions } = this.app.plugins;
    return readPluginActions([...lapisExtensions, ...systemExtensions]);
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
      props: {
        port: this.port(),
        query: () => this.queryCapability(),
        pluginActions: () => this.pluginActions(),
      },
    }) as Record<string, unknown>;
  }

  onunload(): void {
    if (this.component) void unmount(this.component);
    this.component = null;
  }
}
