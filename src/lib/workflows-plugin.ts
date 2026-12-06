import { Plugin, type App, type PluginManifest } from "@lapis-notes/api";
import { nativeWorkflowsOf } from "@lapis-notes/api/native-workflows";
import { NativeWorkflowsPort } from "../workflows/native-workflows-port";
import {
  UNAVAILABLE_ON_HOST,
  type WorkflowsAvailability,
} from "../workflows/model";
import type { WorkflowsPort } from "../workflows/port";
import { WORKFLOWS_VIEW_TYPE, WorkflowsView } from "./workflows-view";

export const WORKFLOWS_PLUGIN_ID = "workflows";

const MANIFEST: PluginManifest = {
  id: WORKFLOWS_PLUGIN_ID,
  name: "Workflows",
  version: "0.1.0",
  minAppVersion: "0.0.1",
  description:
    "Declarative vault workflows: triggers, executors, runs and logs.",
  author: "Lapis Notes",
};

export class WorkflowsPlugin extends Plugin {
  constructor(app: App, manifest: PluginManifest = MANIFEST) {
    super(app, manifest);
  }

  private port: WorkflowsPort | null = null;

  /**
   * Host wiring supplies the workflows port: an in-memory adapter in previews,
   * the native adapter once a host admits one. Without a port the view reports
   * workflows unavailable. Views opened afterwards use the new port.
   */
  setPort(port: WorkflowsPort | null): void {
    this.port = port;
  }

  availability(): WorkflowsAvailability {
    return this.port ? { available: true } : UNAVAILABLE_ON_HOST;
  }

  onload(): void {
    // A host that admitted a native session supplies the port; previews and
    // standalone Web have none and keep an explicitly set or absent port.
    const native = nativeWorkflowsOf(this.app);
    if (native && !this.port)
      this.port = new NativeWorkflowsPort(native, this.app.vault.adapter);
    this.registerView(
      WORKFLOWS_VIEW_TYPE,
      (leaf) => new WorkflowsView(leaf, () => this.port),
      {
        kind: "command",
        command: {
          id: "open-workflows",
          name: "Open workflows",
          callback: () => void this.openWorkflows(),
        },
      },
    );
    this.addRibbonIcon(
      "workflow",
      "Open Workflows",
      () => void this.openWorkflows(),
    );
  }

  /** Reveals an existing instance wherever it was moved, else opens one. */
  async openWorkflows(): Promise<void> {
    const leaf =
      this.app.workspace.getLeavesOfType(WORKFLOWS_VIEW_TYPE)[0] ??
      this.app.workspace.getLeaf();
    if (leaf.view.getViewType() !== WORKFLOWS_VIEW_TYPE)
      await leaf.setViewState({ type: WORKFLOWS_VIEW_TYPE, active: true });
    this.app.workspace.activeLeaf = leaf;
    await this.app.workspace.revealLeaf(leaf);
  }
}

export default WorkflowsPlugin;
