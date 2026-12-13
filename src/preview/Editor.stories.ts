import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import WorkflowsShellDemo from "./shell/WorkflowsShellDemo.svelte";
import {
  TIDY_INBOX_WORKFLOW,
  WEEKDAY_WORKFLOW,
  previewNoteFiles,
} from "./fixtures";

// The workflow editor: triggers, per-note criteria, steps and the cron editor,
// against the in-memory workflows adapter.
const meta = {
  title: "Plugins/Workflows/Editor",
  component: WorkflowsShellDemo,
  tags: ["visual-pending", "test"],
  parameters: { layout: "fullscreen", a11y: { test: "error" } },
} satisfies Meta<typeof WorkflowsShellDemo>;
export default meta;
type Story = StoryObj<typeof meta>;

const options = {
  files: {
    ...previewNoteFiles(),
    ".lapis/workflows/tidy-inbox.yml": TIDY_INBOX_WORKFLOW,
    ".lapis/workflows/weekday.yml": WEEKDAY_WORKFLOW,
  },
  workflows: { stepDelayMs: 60 },
};

// CodeMirror selects all with Cmd+A on macOS and Ctrl+A everywhere else.
const SELECT_ALL = /Mac|iPhone|iPad/.test(navigator.platform)
  ? "Meta"
  : "Control";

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

export const QueryFilterOrSql: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const dialog = await edit(canvas, "Notify on overdue tasks");
    const inspector = await select(dialog, /Trigger/);
    // No Bases plugin is involved: the structured filter is always editable.
    await expect(inspector.queryByText(/Bases/)).toBeNull();
    await expect(
      await inspector.findByRole("group", { name: "Matching notes filters" }),
    ).toBeVisible();
    await expect(
      inspector.getByRole("spinbutton", { name: "Check every" }),
    ).toHaveValue(300);
    // Switching to SQL starts from the SQL for the current filter.
    await userEvent.click(inspector.getByRole("tab", { name: "SQL" }));
    const sql = await inspector.findByRole("textbox", {
      name: "Matching notes SQL",
    });
    await expect(sql).toHaveTextContent(/FROM notes/);
    await expect(sql).toHaveTextContent(/note_tags/);
    // Switching back keeps the structured filter.
    await userEvent.click(inspector.getByRole("tab", { name: "Filters" }));
    await expect(
      await inspector.findByRole("group", { name: "Matching notes filters" }),
    ).toBeVisible();
    await close();
  },
};

export const NoteEventsAndCriteria: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const dialog = await edit(canvas, "Tidy new inbox notes");
    const inspector = await select(dialog, /Trigger/);
    const events = inspector.getByRole("group", { name: "Note events" });
    await expect(
      within(events).getByRole("switch", { name: "Created" }),
    ).toBeChecked();
    await expect(
      within(events).getByRole("switch", { name: "Renamed" }),
    ).toBeChecked();
    await expect(
      within(events).getByRole("switch", { name: "Deleted" }),
    ).not.toBeChecked();
    await userEvent.click(
      within(events).getByRole("switch", { name: "Deleted" }),
    );
    await expect(
      within(events).getByRole("switch", { name: "Deleted" }),
    ).toBeChecked();
    // Tags are chosen with an autocomplete below the label, not beside it.
    const tags = inspector.getByRole("group", { name: "Tags" });
    const tagsLabel = inspector.getByText("Tags", { selector: "label" });
    await expect(tags.getBoundingClientRect().top).toBeGreaterThan(
      tagsLabel.getBoundingClientRect().bottom - 1,
    );
    // The criteria are a filter that can be previewed against the vault.
    await expect(
      inspector.getByRole("switch", { name: "Only if the note matches" }),
    ).toBeChecked();
    // A switch keeps its own width and does not stretch across the row.
    const criteriaSwitch = inspector.getByRole("switch", {
      name: "Only if the note matches",
    });
    await expect(criteriaSwitch.getBoundingClientRect().width).toBeLessThan(80);
    await userEvent.click(
      await inspector.findByRole("button", { name: "Run preview" }),
    );
    await expect(
      await inspector.findByText(/^\d+\s+notes? match/),
    ).toBeVisible();
    await expect(
      within(
        await inspector.findByRole("list", { name: "Matching notes" }),
      ).getAllByRole("listitem").length,
    ).toBeGreaterThan(0);
    await close();
  },
};

export const SqlCriteriaPreview: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const dialog = await edit(canvas, "Tidy new inbox notes");
    const inspector = await select(dialog, /Trigger/);
    await userEvent.click(inspector.getByRole("tab", { name: "SQL" }));
    const sql = await inspector.findByRole("textbox", {
      name: "Note criteria SQL",
    });
    await userEvent.click(sql);
    await userEvent.keyboard(
      `{${SELECT_ALL}>}a{/${SELECT_ALL}}DROP TABLE notes`,
    );
    await userEvent.click(
      inspector.getByRole("button", { name: "Run preview" }),
    );
    await expect(await inspector.findByRole("alert")).toHaveTextContent(
      /Only SELECT queries are allowed/,
    );
    await userEvent.click(sql);
    await userEvent.keyboard(
      `{${SELECT_ALL}>}a{/${SELECT_ALL}}SELECT path FROM notes WHERE path LIKE 'Inbox/%'`,
    );
    await userEvent.click(
      inspector.getByRole("button", { name: "Run preview" }),
    );
    await expect(await inspector.findByText(/sample data/)).toBeVisible();
    await close();
  },
};

export const CronScheduleEditor: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const dialog = await edit(canvas, "Weekday digest");
    const inspector = await select(dialog, /Trigger/);
    // The inspector animates open, so wait for the tab to be laid out.
    await waitFor(() =>
      expect(
        inspector.getByRole("tab", { name: "Cron", selected: true }),
      ).toBeVisible(),
    );
    // The editor explains the expression and offers a raw mode.
    await expect(
      await inspector.findByText(/Every weekday at 09:00/),
    ).toBeVisible();
    await expect(inspector.getByRole("tab", { name: "Raw" })).toBeVisible();
    await userEvent.click(inspector.getByRole("tab", { name: "Interval" }));
    await expect(
      await inspector.findByRole("textbox", { name: "Every" }),
    ).toHaveValue("1h");
    // Switching back to Cron renders the cron editor again.
    await userEvent.click(inspector.getByRole("tab", { name: "Cron" }));
    await expect(
      await inspector.findByRole("tab", { name: "Raw" }),
    ).toBeVisible();
    await expect(
      inspector.queryByRole("textbox", { name: "Every" }),
    ).toBeNull();
    await close();
  },
};

export const StepTypes: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const dialog = await edit(canvas, "Tidy new inbox notes");
    let inspector = await select(dialog, /^settle/);
    await expect(
      inspector.getByRole("spinbutton", { name: "Wait for" }),
    ).toBeVisible();
    inspector = await select(dialog, /^notify/);
    await expect(inspector.getByRole("textbox", { name: "URL" })).toHaveValue(
      "https://hooks.example.com/inbox",
    );
    inspector = await select(dialog, /^mark/);
    await expect(
      inspector.getByRole("combobox", { name: "Property" }),
    ).toHaveTextContent("status");
    // The property dropdown lists the vault's properties.
    await userEvent.click(
      inspector.getByRole("combobox", { name: "Property" }),
    );
    await screen.findByPlaceholderText("Find property");
    await expect(
      await screen.findByRole("option", { name: /due/ }),
    ).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await expect(inspector.getByRole("textbox", { name: "Value" })).toHaveValue(
      "new",
    );
    await expect(
      inspector.getByRole("switch", { name: "Only when missing" }),
    ).not.toBeChecked();
    await close();
  },
};

export const ChangeStepTypeAndSave: Story = {
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const dialog = await edit(canvas, "Weekday digest");
    const inspector = await select(dialog, /^digest/);
    await userEvent.click(
      inspector.getByRole("combobox", { name: "Step type" }),
    );
    await userEvent.click(await screen.findByRole("option", { name: "Wait" }));
    // A wait step is only a delay, so it has no separate timeout.
    await expect(inspector.queryByText("Timeout")).toBeNull();
    await expect(
      await inspector.findByRole("spinbutton", { name: "Wait for" }),
    ).toBeVisible();
    await userEvent.click(await screen.findByRole("tab", { name: "YAML" }));
    const yaml = await screen.findByRole("textbox", { name: "Workflow YAML" });
    await expect(yaml).toHaveTextContent(/uses: delay/);
    await expect(yaml).not.toHaveTextContent(/run: \.\/scripts\/digest\.sh/);
    await close();
  },
};
