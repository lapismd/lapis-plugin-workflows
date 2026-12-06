import { View, type WorkspaceLeaf } from "@lapis-notes/api";
import { mount, unmount } from "svelte";
import type { WorkflowsAvailability } from "../workflows/model";
import WorkflowsShell from "../workflows/WorkflowsShell.svelte";

export const WORKFLOWS_VIEW_TYPE = "workflows";

export class WorkflowsView extends View {
  private component: Record<string, unknown> | null = null;

  constructor(
    leaf: WorkspaceLeaf,
    private readonly availability: () => WorkflowsAvailability,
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

  onload(): void {
    Object.assign(this.containerEl.style, {
      width: "100%",
      height: "100%",
      minHeight: "0",
      overflow: "hidden",
    });
    this.component = mount(WorkflowsShell, {
      target: this.containerEl,
      props: { availability: this.availability() },
    }) as Record<string, unknown>;
  }

  onunload(): void {
    if (this.component) void unmount(this.component);
    this.component = null;
  }
}
