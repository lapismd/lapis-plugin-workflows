import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, screen, userEvent, within } from "storybook/test";
import WorkflowsShellDemo from "./shell/WorkflowsShellDemo.svelte";
import { TWO_TRIGGERS_WORKFLOW, previewNoteFiles } from "./fixtures";
import { close, edit, ready, select, yamlText } from "./workflow-editor-play";

// A workflow with several triggers (LPW-REQ-030, LPW-REQ-031): each is edited
// in place by index, and removing or reordering carries its comments and keys.
const meta = {
  title: "Plugins/Workflows/Triggers",
  component: WorkflowsShellDemo,
  tags: ["visual-pending", "test"],
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta<typeof WorkflowsShellDemo>;
export default meta;
type Story = StoryObj<typeof meta>;

const options = {
  comments: true,
  files: {
    ...previewNoteFiles(),
    ".lapis/workflows/digest-or-reply.yml": TWO_TRIGGERS_WORKFLOW,
  },
  workflows: { stepDelayMs: 60 },
};

const NAME = "Digest or reply";

/** Show Code: the workflow file the story seeds into the vault. */
const source = (note: string) => ({
  docs: {
    source: {
      type: "code" as const,
      language: "yaml",
      code: `# .lapis/workflows/digest-or-reply.yml — ${note}\n${TWO_TRIGGERS_WORKFLOW}`,
    },
  },
});

async function openTriggers(canvasElement: HTMLElement) {
  const canvas = await ready(canvasElement);
  const dialog = await edit(canvas, NAME);
  const inspector = await select(dialog, /Triggers/);
  return { dialog, inspector };
}

const trigger = (inspector: ReturnType<typeof within>, n: number) =>
  inspector.getByRole("region", { name: `Trigger ${n}` });

export const TwoTriggers: Story = {
  args: { options },
  parameters: source("two triggers edited in place"),
  play: async ({ canvasElement }) => {
    const { dialog, inspector } = await openTriggers(canvasElement);
    await expect(
      within(dialog).getByRole("button", { name: /Triggers/ }),
    ).toHaveTextContent(/2 triggers/);
    await expect(
      within(trigger(inspector, 1)).getByRole("combobox", {
        name: "Plugin event",
      }),
    ).toHaveTextContent("Comment added");
    // The second trigger's interval is edited without touching the first.
    const second = within(trigger(inspector, 2));
    await expect(
      second.getByRole("combobox", { name: "When (trigger 2)" }),
    ).toHaveTextContent("On a schedule");
    await userEvent.click(second.getByRole("tab", { name: "Interval" }));
    const every = await second.findByRole("textbox", { name: "Every" });
    await userEvent.clear(every);
    await userEvent.type(every, "2h");
    const yaml = await yamlText();
    await expect(yaml).toHaveTextContent(/every: 2h/);
    await expect(yaml).toHaveTextContent(/# A new comment\./);
    await expect(yaml).toHaveTextContent(/# Every morning\./);
    await expect(yaml).toHaveTextContent(/debounce: 2s/);
    await expect(yaml).toHaveTextContent(/where: event\.payload\.authorId/);
    await close();
  },
};

export const AddTrigger: Story = {
  args: { options },
  parameters: source("add a third trigger"),
  play: async ({ canvasElement }) => {
    const { inspector } = await openTriggers(canvasElement);
    await userEvent.click(
      inspector.getByRole("button", { name: "Add trigger" }),
    );
    const third = within(
      await inspector.findByRole("region", { name: "Trigger 3" }),
    );
    await userEvent.click(
      third.getByRole("combobox", { name: "When (trigger 3)" }),
    );
    await userEvent.click(
      await screen.findByRole("option", { name: "A note changes" }),
    );
    const yaml = await yamlText();
    await expect(yaml).toHaveTextContent(/note:/);
    await expect(yaml).toHaveTextContent(/jitter: 5s/);
    await close();
  },
};

export const RemoveTrigger: Story = {
  args: { options },
  parameters: source("remove the first trigger"),
  play: async ({ canvasElement }) => {
    const { dialog, inspector } = await openTriggers(canvasElement);
    await userEvent.click(
      inspector.getByRole("button", { name: "Remove trigger 1" }),
    );
    // One trigger left: the list chrome goes away and removal is unavailable.
    await expect(
      inspector.queryByRole("region", { name: "Trigger 1" }),
    ).toBeNull();
    await expect(
      inspector.queryByRole("button", { name: /Remove trigger/ }),
    ).toBeNull();
    await expect(
      inspector.getByRole("combobox", { name: "When" }),
    ).toHaveTextContent("On a schedule");
    await expect(
      within(dialog).getByRole("button", { name: /Trigger/ }),
    ).not.toHaveTextContent(/2 triggers/);
    const yaml = await yamlText();
    await expect(yaml).not.toHaveTextContent(/comments\.added/);
    await expect(yaml).not.toHaveTextContent(/# A new comment/);
    await expect(yaml).toHaveTextContent(/# Every morning\./);
    await expect(yaml).toHaveTextContent(/jitter: 5s/);
    await close();
  },
};

export const ReorderTriggers: Story = {
  args: { options },
  parameters: source("move the schedule above the plugin event"),
  play: async ({ canvasElement }) => {
    const { inspector } = await openTriggers(canvasElement);
    await userEvent.click(
      inspector.getByRole("button", { name: "Move trigger 2 up" }),
    );
    await expect(
      within(trigger(inspector, 1)).getByRole("combobox", {
        name: "When (trigger 1)",
      }),
    ).toHaveTextContent("On a schedule");
    await expect(
      inspector.getByRole("button", { name: "Move trigger 1 up" }),
    ).toBeDisabled();
    const yaml = await yamlText();
    const text = yaml.textContent ?? "";
    await expect(text.indexOf("cron:")).toBeLessThan(
      text.indexOf("comments.added"),
    );
    // Each trigger keeps its own comment and unmodelled key.
    await expect(text).toMatch(/# Every morning\.\s*- schedule:/);
    await expect(text).toMatch(/# A new comment\.\s*- plugin:/);
    await expect(yaml).toHaveTextContent(/jitter: 5s/);
    await expect(yaml).toHaveTextContent(/debounce: 2s/);
    await close();
  },
};
