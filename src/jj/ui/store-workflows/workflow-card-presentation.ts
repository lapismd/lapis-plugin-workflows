import type { WorkflowDefinition } from "../../controller/workflow-types.js";
import Play from "@lucide/svelte/icons/play";
import Clock from "@lucide/svelte/icons/clock";
import FileText from "@lucide/svelte/icons/file-text";
import Search from "@lucide/svelte/icons/search";
import Plug from "@lucide/svelte/icons/plug";

/** Lapis triggers (LN-PLUG-152) in the jj-store card tile treatment. */
export const workflowTriggerIcons = {
  manual: Play,
  schedule: Clock,
  note: FileText,
  query: Search,
  plugin: Plug,
};

const when = {
  manual: "When run manually",
  schedule: "On a schedule",
  note: "When a note changes",
  query: "When a query condition is met",
  plugin: "When a plugin event occurs",
};

/** Display the recorded trigger and step count; never infer execution. */
export function workflowCardSummary(definition: WorkflowDefinition): string {
  const actions = definition.actions.length;
  const steps = `${actions} ${actions === 1 ? "step" : "steps"}`;
  return `${when[definition.trigger.on]}, run ${steps}`;
}
