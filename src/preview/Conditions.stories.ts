import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, screen, userEvent, within } from "storybook/test";
import WorkflowsShellDemo from "./shell/WorkflowsShellDemo.svelte";
import { CONDITIONAL_WORKFLOW, previewNoteFiles } from "./fixtures";
import {
  close,
  edit,
  ready,
  select,
  typeCondition,
  yamlText,
} from "./workflow-editor-play";

// Conditions in the workflow editor (LPW-REQ-025, LPW-REQ-028, LPW-REQ-029):
// a plugin trigger's `where` and the workflow-level `when` list, edited with
// Design Core's Condition List against the in-memory workflows adapter.
const meta = {
  title: "Plugins/Workflows/Conditions",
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
    ".lapis/workflows/conditional.yml": CONDITIONAL_WORKFLOW,
  },
  workflows: { stepDelayMs: 60 },
};

const NAME = "Conditional replies";

/** Show Code: the workflow file the story seeds into the vault. */
const source = (note: string) => ({
  docs: {
    source: {
      type: "code" as const,
      language: "yaml",
      code: `# .lapis/workflows/conditional.yml — ${note}\n${CONDITIONAL_WORKFLOW}`,
    },
  },
});

async function openTrigger(canvasElement: HTMLElement) {
  const canvas = await ready(canvasElement);
  const dialog = await edit(canvas, NAME);
  const inspector = await select(dialog, /Trigger/);
  return {
    inspector,
    where: within(await inspector.findByRole("group", { name: "Only when" })),
    when: within(
      await inspector.findByRole("group", { name: "Workflow conditions" }),
    ),
  };
}

export const EditWhereCondition: Story = {
  args: { options },
  parameters: source("edit a plugin trigger's where condition"),
  play: async ({ canvasElement }) => {
    const { where } = await openTrigger(canvasElement);
    // The saved group is shown as two rows under All.
    await expect(
      where.getByRole("combobox", { name: "Condition group match" }),
    ).toHaveTextContent("All of the following are true");
    await expect(
      where.getByRole("searchbox", { name: "Event condition 2" }),
    ).toHaveTextContent("event.payload.threadId != ''");
    await typeCondition(
      where.getByRole("searchbox", { name: "Event condition 2" }),
      "event.payload.threadId == 't-1'",
    );
    const yaml = await yamlText();
    await expect(yaml).toHaveTextContent(
      /where: \(event\.payload\.authorId != 'me'\) && \(event\.payload\.threadId == 't-1'\)/,
    );
    await close();
  },
};

export const AddConditionGroup: Story = {
  args: { options },
  parameters: source("add a nested group to where"),
  play: async ({ canvasElement }) => {
    const { where } = await openTrigger(canvasElement);
    await userEvent.click(where.getByRole("button", { name: "Add group" }));
    const nested = within(
      await where.findByRole("group", { name: "Condition group" }),
    );
    await typeCondition(
      await nested.findByRole("searchbox", { name: "Event condition 3" }),
      "exists(event.payload.commentId)",
    );
    await userEvent.click(
      nested.getByRole("button", { name: "Add condition to group" }),
    );
    await typeCondition(
      await nested.findByRole("searchbox", { name: "Event condition 4" }),
      "event.payload.notePath != ''",
    );
    // The nested group is folded into the single `where` expression.
    const yaml = await yamlText();
    await expect(yaml).toHaveTextContent(
      /\(exists\(event\.payload\.commentId\)\) && \(event\.payload\.notePath != ''\)/,
    );
    await expect(yaml).toHaveTextContent(/debounce: 2s/);
    await close();
  },
};

export const SwitchMatchMode: Story = {
  args: { options },
  parameters: source("switch where between All, Any and None"),
  play: async ({ canvasElement }) => {
    const { where } = await openTrigger(canvasElement);
    const match = where.getByRole("combobox", {
      name: "Condition group match",
    });
    await userEvent.click(match);
    await userEvent.click(
      await screen.findByRole("option", {
        name: "Any of the following are true",
      }),
    );
    await expect(match).toHaveTextContent("Any of the following are true");
    await userEvent.click(match);
    await userEvent.click(
      await screen.findByRole("option", {
        name: "None of the following are true",
      }),
    );
    await expect(match).toHaveTextContent("None of the following are true");
    const yaml = await yamlText();
    await expect(yaml).toHaveTextContent(
      /where: "!\(\(event\.payload\.authorId != 'me'\) \|\| \(event\.payload\.threadId != ''\)\)"/,
    );
    await close();
  },
};

export const ResetWhereCondition: Story = {
  args: { options },
  parameters: source("reset a where condition"),
  play: async ({ canvasElement }) => {
    const { where } = await openTrigger(canvasElement);
    await userEvent.click(where.getByRole("button", { name: "Reset" }));
    await expect(
      await where.findByText(/No condition\. The workflow runs for every/),
    ).toBeVisible();
    const yaml = await yamlText();
    // `where` is removed; the trigger's other keys stay.
    await expect(yaml).not.toHaveTextContent(/where:/);
    await expect(yaml).toHaveTextContent(/trigger: comments\.added/);
    await expect(yaml).toHaveTextContent(/debounce: 2s/);
    await close();
  },
};

export const WorkflowWhenAddAndRemove: Story = {
  args: { options },
  parameters: source("add and remove workflow-level when conditions"),
  play: async ({ canvasElement }) => {
    const { when } = await openTrigger(canvasElement);
    await expect(
      when.getByRole("searchbox", { name: "Workflow condition 1" }),
    ).toHaveTextContent("run.local_date != '2026-12-25'");
    await userEvent.click(when.getByRole("button", { name: "Add condition" }));
    await typeCondition(
      await when.findByRole("searchbox", { name: "Workflow condition 3" }),
      "run.local_date != '2026-01-01'",
    );
    await userEvent.click(
      when.getByRole("button", { name: "Remove Workflow condition 1" }),
    );
    const yaml = await yamlText();
    await expect(yaml).not.toHaveTextContent(/2026-12-25/);
    await expect(yaml).toHaveTextContent(/run\.local_date != '2026-01-01'/);
    // The entry the editor left alone is saved exactly as written.
    await expect(yaml).toHaveTextContent(
      /event\.payload\.authorId == 'ada' && event\.payload\.threadId != 'x'/,
    );
    await close();
  },
};

export const RawCustomConditionKept: Story = {
  args: { options },
  parameters: source("a stored expression the tree cannot split stays raw"),
  play: async ({ canvasElement }) => {
    const { when } = await openTrigger(canvasElement);
    // Not parenthesised, so it is one raw custom condition, not a group.
    const raw = when.getByRole("searchbox", { name: "Workflow condition 2" });
    await expect(raw).toHaveTextContent(
      "event.payload.authorId == 'ada' && event.payload.threadId != 'x'",
    );
    await userEvent.click(
      when.getByRole("button", { name: "Remove Workflow condition 1" }),
    );
    const yaml = await yamlText();
    await expect(yaml).toHaveTextContent(
      /event\.payload\.authorId == 'ada' && event\.payload\.threadId != 'x'/,
    );
    await close();
  },
};

export const RoundTripKeepsUnknownKeys: Story = {
  args: { options },
  parameters: source(
    "form edits keep comments and keys the form does not model",
  ),
  play: async ({ canvasElement }) => {
    const { where } = await openTrigger(canvasElement);
    await typeCondition(
      where.getByRole("searchbox", { name: "Event condition 1" }),
      "event.payload.authorId != 'bot'",
    );
    const yaml = await yamlText();
    await expect(yaml).toHaveTextContent(/event\.payload\.authorId != 'bot'/);
    await expect(yaml).toHaveTextContent(/# Replies only on working days\./);
    await expect(yaml).toHaveTextContent(/# React to new comments\./);
    await expect(yaml).toHaveTextContent(/debounce: 2s/);
    await expect(yaml).toHaveTextContent(/# skip Christmas/);
    await expect(yaml).toHaveTextContent(/concurrency:/);
    await expect(yaml).toHaveTextContent(/group: replies/);
    await close();
  },
};

export const ScopeSuggestions: Story = {
  args: { options },
  parameters: source("completions come from the selected trigger's payload"),
  play: async ({ canvasElement }) => {
    const { where } = await openTrigger(canvasElement);
    await typeCondition(
      where.getByRole("searchbox", { name: "Event condition 1" }),
      "event.payload.",
    );
    const list = await screen.findByRole("listbox");
    for (const name of ["notePath", "threadId", "commentId", "authorId"])
      await expect(
        within(list).getByText(name, { exact: false }),
      ).toBeVisible();
    await close();
  },
};
