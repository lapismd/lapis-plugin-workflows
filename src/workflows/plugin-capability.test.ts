import { describe, expect, it } from "vitest";
import { readPluginActions, type ExtensionSource } from "./plugin-capability";

const entry = (
  kind: string,
  state: string,
  contribution: unknown,
): ExtensionSource["contributions"][number] => ({ kind, state, contribution });

describe("readPluginActions", () => {
  it("reads valid actions of enabled extensions only, sorted by title", () => {
    const extensions: ExtensionSource[] = [
      {
        pluginId: "lapis-comments",
        enabled: true,
        contributions: [
          entry("workflowActions", "valid", {
            id: "comments.reply",
            operation: "reply",
            title: "Reply to comment",
            description: "Adds a reply",
            input: {
              text: { type: "string", required: true, description: "Body" },
              count: { type: "number" },
              bad: { type: "date" },
            },
          }),
          entry("workflowActions", "invalid", {
            id: "comments.broken",
            title: "Broken",
          }),
          entry("commands", "valid", { id: "other" }),
        ],
      },
      {
        pluginId: "other",
        enabled: true,
        contributions: [
          entry("workflowActions", "valid", {
            id: "other.archive",
            title: "Archive",
          }),
        ],
      },
      {
        pluginId: "off",
        enabled: false,
        contributions: [
          entry("workflowActions", "valid", { id: "off.act", title: "Off" }),
        ],
      },
    ];
    const actions = readPluginActions(extensions);
    expect(actions.map((a) => a.id)).toEqual([
      "other.archive",
      "comments.reply",
    ]);
    expect(actions[1]).toMatchObject({
      plugin_id: "lapis-comments",
      title: "Reply to comment",
      input: {
        text: { type: "string", required: true, description: "Body" },
        count: { type: "number" },
      },
    });
    expect(Object.keys(actions[1]!.input)).toEqual(["text", "count"]);
  });
});
