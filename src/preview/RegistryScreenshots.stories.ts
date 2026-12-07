import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import WorkflowsShellDemo from "./shell/WorkflowsShellDemo.svelte";

// Fixed subjects for the registry listing. `registry.json` names these story
// IDs, and `pnpm registry:media:capture` renders each in light and dark mode at
// 1200 × 800 to build the banner, overview and gallery images. Keep the data
// fictional; run times are relative to the capture so they read the same.
const meta = {
  title: "Plugins/Workflows/Registry Screenshots",
  component: WorkflowsShellDemo,
  tags: ["registry-media", "visual-pending", "test"],
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
  },
} satisfies Meta<typeof WorkflowsShellDemo>;
export default meta;
type Story = StoryObj<typeof meta>;

const history = [
  {
    workflow: "Notify on overdue tasks",
    status: "completed",
    trigger: "query",
    agoMinutes: 6,
    durationSeconds: 3,
    logs: [
      { step: "notify", text: '$ ./scripts/notify.sh "2 overdue tasks"\n' },
      { step: "notify", text: "sent 2 notifications\n" },
    ],
  },
  {
    workflow: "Archive finished notes",
    status: "failed",
    trigger: "schedule",
    agoMinutes: 95,
    durationSeconds: 12,
    logs: [
      { step: "archive", text: "$ ./scripts/archive.sh\n" },
      { step: "archive", text: "moved Projects/launch.md\n" },
      {
        step: "archive",
        stream: "stderr",
        text: "\u001b[31merror:\u001b[0m cannot move Inbox/todo.md: file is open\n",
      },
    ],
  },
  {
    workflow: "Archive finished notes",
    status: "completed",
    trigger: "schedule",
    agoMinutes: 1500,
    durationSeconds: 9,
    logs: [{ step: "archive", text: "moved 4 notes\n" }],
  },
  {
    workflow: "Notify on overdue tasks",
    status: "skipped",
    trigger: "manual",
    agoMinutes: 3000,
    durationSeconds: 0,
  },
] as const;

// Replace the review vault's deliberately invalid definition with a valid one
// so the listing shows working workflows only.
const JOURNAL_WORKFLOW = `name: Start the daily journal
enabled: true
on: [manual]
actions:
  - id: journal
    run: ./scripts/new-journal.sh
`;

const options = {
  bases: true,
  files: { ".lapis/workflows/broken.yml": JOURNAL_WORKFLOW },
  workflows: { stepDelayMs: 60, history: [...history] },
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
  // A dialog closed by the previous story can leave the page inert briefly.
  await waitFor(() =>
    expect(document.body.style.pointerEvents).not.toBe("none"),
  );
  await canvas.findByRole(
    "tablist",
    { name: "Workflow views" },
    { timeout: 20_000 },
  );
  return canvas;
}

async function openHistory(canvas: ReturnType<typeof within>) {
  await userEvent.click(await canvas.findByRole("tab", { name: "History" }));
  await expect(
    (await canvas.findAllByText(/^failed$/i, {}, { timeout: 20_000 }))[0],
  ).toBeVisible();
}

export const WorkflowDefinitions: Story = {
  name: "Workflow definitions",
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await expect(
      await canvas.findByRole("article", { name: "Notify on overdue tasks" }),
    ).toBeVisible();
  },
};

export const RunHistory: Story = {
  name: "Run history",
  args: { options },
  play: async ({ canvasElement }) => {
    await openHistory(await ready(canvasElement));
  },
};

export const RunLogs: Story = {
  name: "Run logs",
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await openHistory(canvas);
    await userEvent.click(
      await canvas.findByRole("button", {
        name: "Open run Archive finished notes run-2",
      }),
    );
    const details = within(
      await canvas.findByRole("article", { name: "Run details" }),
    );
    await expect(
      await details.findByRole("button", { name: "Re-run all jobs" }),
    ).toBeVisible();
  },
};

export const EditWorkflow: Story = {
  name: "Edit workflow",
  args: { options },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", {
        name: "Actions for Notify on overdue tasks",
      }),
    );
    const menu = await screen.findByRole("menu");
    await userEvent.click(
      await within(menu).findByRole("menuitem", { name: "Edit workflow" }),
    );
    const dialog = await screen.findByRole("dialog");
    // The dialog animates in; wait until it is painted.
    await waitFor(() => expect(dialog).toBeVisible());
  },
};
