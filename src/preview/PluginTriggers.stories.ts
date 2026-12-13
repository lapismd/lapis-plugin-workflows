import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import WorkflowsShellDemo from "./shell/WorkflowsShellDemo.svelte";
import {
  REPLY_TO_COMMENTS_WORKFLOW,
  STALE_PLUGIN_WORKFLOW,
  WEEKDAY_WORKFLOW,
  previewNoteFiles,
} from "./fixtures";

// Triggers and actions plugins contribute through their manifests (LN-PLUG-174):
// a fictional comments plugin is enabled and the in-memory engine lists the
// triggers the host registered for it.
const meta = {
  title: "Plugins/Workflows/Plugin Triggers",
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
    ".lapis/workflows/reply.yml": REPLY_TO_COMMENTS_WORKFLOW,
    ".lapis/workflows/stale.yml": STALE_PLUGIN_WORKFLOW,
    ".lapis/workflows/weekday.yml": WEEKDAY_WORKFLOW,
  },
  workflows: { stepDelayMs: 60 },
};

async function ready(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await waitFor(
    () =>
      expect(canvas.getByTestId("workflows-shell-demo")).toHaveAttribute(
        "data-status",
        "ready",
      ),
    { timeout: 20_000 },
  );
  await waitFor(() =>
    expect(document.body.style.pointerEvents).not.toBe("none"),
  );
  return canvas;
}

async function edit(canvas: ReturnType<typeof within>, name: string) {
  await userEvent.click(
    await canvas.findByRole("button", { name: `Actions for ${name}` }),
  );
  const menu = await screen.findByRole("menu");
  await userEvent.click(
    await within(menu).findByRole("menuitem", { name: "Edit workflow" }),
  );
  return screen.findByRole("dialog");
}

async function select(dialog: HTMLElement, step: RegExp) {
  await userEvent.click(
    await within(dialog).findByRole("button", { name: step }),
  );
  return within(
    await screen.findByRole("complementary", { name: "Workflow inspector" }),
  );
}

async function close() {
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

export const PluginEventTrigger: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const dialog = await edit(canvas, "Reply to new comments");
    const inspector = await select(dialog, /Trigger/);
    // The saved trigger is chosen by title, with its description and payload.
    const event = await inspector.findByRole("combobox", {
      name: "Plugin event",
    });
    await expect(event).toHaveTextContent("Comment added");
    await expect(
      inspector.getByText("A comment is added to a note's thread."),
    ).toBeVisible();
    const payload = inspector.getByRole("group", { name: "Event payload" });
    for (const name of ["notePath", "threadId", "commentId", "authorId"])
      await expect(
        within(payload).getByText(`event.payload.${name}`),
      ).toBeVisible();
    await expect(
      inspector.getByRole("searchbox", { name: "Event condition 1" }),
    ).toHaveTextContent("event.payload.authorId != 'me'");
    await expect(inspector.queryByRole("alert")).toBeNull();
    // Choosing another registered trigger swaps the payload.
    await userEvent.click(event);
    await userEvent.click(
      await screen.findByRole("option", { name: "Thread resolved" }),
    );
    await expect(
      within(
        inspector.getByRole("group", { name: "Event payload" }),
      ).queryByText("event.payload.authorId"),
    ).toBeNull();
    await userEvent.click(await screen.findByRole("tab", { name: "YAML" }));
    const yaml = await screen.findByRole("textbox", { name: "Workflow YAML" });
    await expect(yaml).toHaveTextContent(/trigger: comments\.resolved/);
    await expect(yaml).toHaveTextContent(/where: event\.payload\.authorId/);
    await close();
  },
};

export const PickPluginEvent: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const dialog = await edit(canvas, "Weekday digest");
    const inspector = await select(dialog, /Trigger/);
    await userEvent.click(inspector.getByRole("combobox", { name: "When" }));
    await userEvent.click(
      await screen.findByRole("option", { name: "A plugin event" }),
    );
    await expect(
      await inspector.findByRole("combobox", { name: "Plugin event" }),
    ).toHaveTextContent("Comment added");
    await userEvent.click(
      within(inspector.getByRole("group", { name: "Only when" })).getByRole(
        "button",
        { name: "Add condition" },
      ),
    );
    await userEvent.type(
      await inspector.findByRole("searchbox", { name: "Event condition 1" }),
      "event.payload.authorId == 'ada'",
    );
    await userEvent.click(await screen.findByRole("tab", { name: "YAML" }));
    const yaml = await screen.findByRole("textbox", { name: "Workflow YAML" });
    await expect(yaml).toHaveTextContent(/plugin:/);
    await expect(yaml).toHaveTextContent(/trigger: comments\.added/);
    await expect(yaml).toHaveTextContent(
      /where: event\.payload\.authorId == 'ada'/,
    );
    await expect(yaml).not.toHaveTextContent(/cron:/);
    await close();
  },
};

export const PluginActionStep: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const dialog = await edit(canvas, "Reply to new comments");
    const inspector = await select(dialog, /^reply/);
    await expect(
      inspector.getByRole("combobox", { name: "Step type" }),
    ).toHaveTextContent("Plugin action");
    const action = inspector.getByRole("combobox", { name: "Plugin action" });
    await expect(action).toHaveTextContent("Reply to a comment");
    // Declared inputs are typed fields; required ones are marked.
    await expect(
      inspector.getByRole("textbox", { name: "threadId (required)" }),
    ).toHaveValue("${{ event.payload.threadId }}");
    await expect(
      inspector.getByRole("textbox", { name: "text (required)" }),
    ).toHaveValue("Thanks, looking now.");
    // Another action declares number and boolean inputs.
    await userEvent.click(action);
    await userEvent.click(
      await screen.findByRole("option", { name: "Snooze a thread" }),
    );
    await userEvent.type(
      await inspector.findByRole("textbox", { name: "threadId (required)" }),
      "t-1",
    );
    await userEvent.type(inspector.getByRole("textbox", { name: "days" }), "3");
    await userEvent.click(inspector.getByRole("switch", { name: "notify" }));
    await userEvent.click(await screen.findByRole("tab", { name: "YAML" }));
    const yaml = await screen.findByRole("textbox", { name: "Workflow YAML" });
    await expect(yaml).toHaveTextContent(/action: comments\.snooze/);
    await expect(yaml).toHaveTextContent(/days: 3/);
    await expect(yaml).toHaveTextContent(/notify: true/);
    await expect(yaml).not.toHaveTextContent(/Thanks, looking now/);
    await close();
  },
};

export const ChangeToPluginActionStep: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const dialog = await edit(canvas, "Weekday digest");
    const inspector = await select(dialog, /^digest/);
    await userEvent.click(
      inspector.getByRole("combobox", { name: "Step type" }),
    );
    await userEvent.click(
      await screen.findByRole("option", { name: "Plugin action" }),
    );
    await expect(
      await inspector.findByRole("combobox", { name: "Plugin action" }),
    ).toHaveTextContent("Reply to a comment");
    await userEvent.click(await screen.findByRole("tab", { name: "YAML" }));
    const yaml = await screen.findByRole("textbox", { name: "Workflow YAML" });
    // The canonical step-level form, not `uses: plugin-action`.
    await expect(yaml).toHaveTextContent(/plugin-action:/);
    await expect(yaml).toHaveTextContent(/action: comments\.reply/);
    await expect(yaml).not.toHaveTextContent(/uses: plugin-action/);
    await expect(yaml).not.toHaveTextContent(/run: \.\/scripts\/digest\.sh/);
    await close();
  },
};

export const UnavailablePluginTrigger: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    // The engine refuses a definition naming a trigger nobody declares.
    const card = await canvas.findByRole("article", { name: "stale.yml" });
    await expect(card).toHaveTextContent(/Unknown plugin trigger/);
    const dialog = await edit(canvas, "stale.yml");
    let inspector = await select(dialog, /Trigger/);
    await expect(await inspector.findByRole("alert")).toHaveTextContent(
      /comments\.archived.*not available/,
    );
    // The saved id stays selected so it can be seen and replaced.
    await expect(
      inspector.getByRole("combobox", { name: "Plugin event" }),
    ).toHaveTextContent("comments.archived (unavailable)");
    inspector = await select(dialog, /^archive/);
    await expect(await inspector.findByRole("alert")).toHaveTextContent(
      /comments\.archive.*not available/,
    );
    await close();
  },
};

export const PluginOccurrenceStartsRuns: Story = {
  args: {
    options: {
      ...options,
      workflows: {
        stepDelayMs: 60,
        occurrences: [
          {
            trigger: "comments.added",
            payload: { authorId: "ada", threadId: "t-1" },
            afterMs: 100,
          },
        ],
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await userEvent.click(
      await canvas.findByRole("tab", { name: "History" }, { timeout: 20_000 }),
    );
    // The definition is not approved, so the occurrence is recorded as skipped
    // instead of running steps.
    await expect(
      (await canvas.findAllByText(/^skipped$/i, {}, { timeout: 20_000 }))[0],
    ).toBeVisible();
    await expect(
      (await canvas.findAllByText("Event-triggered"))[0],
    ).toBeVisible();
  },
};
