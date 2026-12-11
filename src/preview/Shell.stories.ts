import type { Meta, StoryObj } from "@storybook/svelte-vite";
import type { App } from "@lapis-notes/api";
import { expect, screen, userEvent, waitFor, within } from "storybook/test";
import WorkflowsShellDemo from "./shell/WorkflowsShellDemo.svelte";

// The real Lapis workspace shell with the Workflows plugin enabled as a
// first-party external plugin over an in-memory vault.
const meta = {
  title: "Plugins/Workflows/Shell",
  component: WorkflowsShellDemo,
  tags: ["visual-pending", "test"],
  parameters: {
    layout: "fullscreen",
    a11y: { test: "error" },
  },
} satisfies Meta<typeof WorkflowsShellDemo>;
export default meta;
type Story = StoryObj<typeof meta>;

function storyApp(canvasElement: HTMLElement): App {
  const root = canvasElement.querySelector<HTMLElement & { __lapisApp?: App }>(
    '[data-testid="workflows-shell-demo"]',
  );
  if (!root?.__lapisApp) throw Error("The Workflows story has no Lapis app.");
  return root.__lapisApp;
}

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
  return canvas;
}

async function openMenu(canvas: ReturnType<typeof within>, name: string) {
  await userEvent.click(
    await canvas.findByRole("button", { name: `Actions for ${name}` }),
  );
  return screen.findByRole("menu");
}

async function pick(
  canvas: ReturnType<typeof within>,
  name: string,
  item: string,
) {
  const menu = await openMenu(canvas, name);
  await userEvent.click(
    await within(menu).findByRole("menuitem", { name: item }),
  );
}

async function approve(canvas: ReturnType<typeof within>, name: string) {
  const card = await canvas.findByRole("article", { name });
  await userEvent.click(
    await within(card).findByRole("button", {
      name: "Needs approval",
    }),
  );
  await userEvent.click(
    await screen.findByRole("button", { name: "Approve commands" }),
  );
  await waitFor(() =>
    expect(
      within(card).queryByRole("button", { name: "Needs approval" }),
    ).toBeNull(),
  );
}

const runStatus = (canvas: ReturnType<typeof within>) =>
  within(canvas.getByRole("article", { name: "Run details" }));

export const Unavailable: Story = {
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await expect(
      await canvas.findByText(
        "Workflows are unavailable",
        {},
        { timeout: 20_000 },
      ),
    ).toBeVisible();
    const app = storyApp(canvasElement);
    await expect(app.plugins.plugins.has("workflows")).toBe(true);
    await expect(
      app.commands.commands["workflows:open-workflows"],
    ).toBeDefined();
  },
};

const memory = { workflows: { stepDelayMs: 60 } } as const;

// Finished runs so the History tab shows its full table and a run to open.
const history = [
  {
    workflow: "Notify on overdue tasks",
    status: "completed",
    trigger: "query",
    agoMinutes: 6,
    durationSeconds: 3,
    logs: [
      { step: "notify", text: '$ ./scripts/notify.sh "overdue task"\n' },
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
      {
        step: "archive",
        stream: "stderr",
        text: "\u001b[31merror:\u001b[0m cannot move Inbox/todo.md\n",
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
  {
    workflow: "Notify on overdue tasks",
    status: "cancelled",
    trigger: "manual",
    agoMinutes: 4400,
    durationSeconds: 21,
    logs: [{ step: "notify", text: "waiting for the network\n" }],
  },
] as const;

export const Definitions: Story = {
  args: { options: memory },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await canvas.findByRole(
      "tablist",
      { name: "Workflow views" },
      { timeout: 20_000 },
    );
    for (const name of [
      "Archive finished notes",
      "broken.yml",
      "Notify on overdue tasks",
    ])
      await expect(await canvas.findByRole("article", { name })).toBeVisible();
    await expect(
      (await canvas.findAllByRole("button", { name: "Needs approval" }))[0],
    ).toBeVisible();
    await expect(
      await canvas.findByText("duplicate action id a"),
    ).toBeVisible();
    await expect(canvas.queryByText("Workflows are unavailable")).toBeNull();
  },
};

export const RunHistory: Story = {
  args: {
    options: { workflows: { stepDelayMs: 60, history: [...history] } },
  },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await userEvent.click(
      await canvas.findByRole("tab", { name: "History" }, { timeout: 20_000 }),
    );
    await expect(
      (await canvas.findAllByText(/^failed$/i, {}, { timeout: 20_000 }))[0],
    ).toBeVisible();
    await expect((await canvas.findAllByText(/^completed$/i))[0]).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Run bookmark filter" }),
    ).toBeNull();
    await expect(
      canvas.queryByRole("button", { name: "Run author filter" }),
    ).toBeNull();
  },
};

function channels(color: string): [number, number, number, number] {
  const [r = 0, g = 0, b = 0, a = 1] = (color.match(/[\d.]+/g) ?? []).map(
    Number,
  );
  return [r, g, b, a];
}

function luminance([r, g, b]: number[]): number {
  const [lr = 0, lg = 0, lb = 0] = [r, g, b].map((value) => {
    const unit = (value ?? 0) / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** WCAG contrast of `foreground` over `background`, flattening alpha onto `base`. */
function contrast(
  foreground: string,
  background: string,
  base = "#000",
): number {
  const under = channels(base.startsWith("#") ? "0,0,0" : base);
  const bg = channels(background);
  const flat = (top: number[], below: number[]) =>
    [0, 1, 2].map(
      (i) =>
        (top[i] ?? 0) * (top[3] ?? 1) + (below[i] ?? 0) * (1 - (top[3] ?? 1)),
    );
  const bottom = flat(bg, under);
  const a = luminance(flat(channels(foreground), bottom));
  const b = luminance(bottom);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export const RerunFailedJobs: Story = {
  args: {
    options: { workflows: { stepDelayMs: 60, history: [...history] } },
  },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await userEvent.click(
      await canvas.findByRole("tab", { name: "History" }, { timeout: 20_000 }),
    );
    await userEvent.click(
      await canvas.findByRole("button", {
        name: "Open run Archive finished notes run-2",
      }),
    );
    const details = runStatus(canvas);
    await expect(await details.findByText("This vault")).toBeVisible();
    await expect(
      details.getByRole("button", { name: "Copy vault ID for This vault" }),
    ).toBeVisible();
    await expect(
      await details.findByRole("button", { name: "Re-run all jobs" }),
    ).toBeVisible();
    // Failed status discs keep a readable glyph in the dark console.
    const failedDiscs = Array.from(
      canvasElement.querySelectorAll<HTMLElement>(
        '.workflow-console .workflow-run-status[data-status="failed"]',
      ),
    );
    await expect(failedDiscs.length).toBeGreaterThan(0);
    for (const disc of failedDiscs) {
      const glyph = disc.querySelector("svg");
      await expect(glyph).not.toBeNull();
      await expect(
        contrast(
          getComputedStyle(glyph as SVGElement).color,
          getComputedStyle(disc).backgroundColor,
        ),
      ).toBeGreaterThanOrEqual(3);
    }
    // The log settings menu is dark, iconned and readable while highlighted.
    await userEvent.click(canvas.getByRole("button", { name: "Log settings" }));
    const settings = await screen.findByRole("menu");
    const items = [
      ...within(settings).getAllByRole("menuitemcheckbox"),
      ...within(settings).getAllByRole("menuitem"),
    ];
    await expect(items.length).toBe(4);
    for (const item of items)
      await expect(item.querySelector("svg")).not.toBeNull();
    const target = within(settings).getByRole("menuitemcheckbox", {
      name: "Show timestamps",
    });
    await userEvent.hover(target);
    await waitFor(() => expect(target).toHaveAttribute("data-highlighted"));
    const menuPaint = getComputedStyle(
      settings.closest<HTMLElement>(".workflow-console-settings") ?? settings,
    ).backgroundColor;
    const lit = getComputedStyle(target);
    await expect(
      contrast(lit.color, lit.backgroundColor, menuPaint),
    ).toBeGreaterThanOrEqual(4.5);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    await waitFor(() =>
      expect(document.body.style.pointerEvents).not.toBe("none"),
    );
    await userEvent.click(
      details.getByRole("button", { name: "More re-run options" }),
    );
    const menu = await screen.findByRole("menu");
    // The menu animates in; wait until its items are painted.
    await waitFor(() =>
      expect(
        within(menu).getByRole("menuitem", { name: "Re-run all jobs" }),
      ).toBeVisible(),
    );
    await userEvent.click(
      within(menu).getByRole("menuitem", { name: "Re-run failed jobs" }),
    );
    await userEvent.click(
      await canvas.findByRole("button", { name: "Back to history" }),
    );
    await expect(
      await canvas.findByText("6 runs", {}, { timeout: 10_000 }),
    ).toBeVisible();
  },
};

async function openTrigger(canvas: ReturnType<typeof within>) {
  await pick(canvas, "Notify on overdue tasks", "Edit workflow");
  const dialog = await screen.findByRole("dialog");
  await userEvent.click(
    await within(dialog).findByRole("button", { name: /Trigger/ }),
  );
  return within(
    await screen.findByRole("complementary", { name: "Workflow inspector" }),
  );
}

export const QueryTriggerUsesBasesFilter: Story = {
  args: {
    options: { bases: true, workflows: { stepDelayMs: 60 } },
  },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const inspector = await openTrigger(canvas);
    await expect(inspector.queryByText(/Bases is not enabled/)).toBeNull();
    await expect(
      await inspector.findByRole("group", { name: "Bases filter" }),
    ).toBeVisible();
    await expect(
      inspector.getByRole("spinbutton", { name: "Check every" }),
    ).toHaveValue(300);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  },
};

export const QueryTriggerNeedsBases: Story = {
  args: { options: { workflows: { stepDelayMs: 60 } } },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const inspector = await openTrigger(canvas);
    await expect(
      await inspector.findByText(/Bases is not enabled/),
    ).toBeVisible();
    await expect(
      inspector.getByRole("spinbutton", { name: "Check every" }),
    ).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  },
};

export const ApproveRunAndWatchLogs: Story = {
  args: { options: memory },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await approve(canvas, "Archive finished notes");
    await pick(canvas, "Archive finished notes", "Run workflow");
    const run = runStatus(canvas);
    await run.findAllByText("completed", {}, { timeout: 10_000 });
    const console = await canvas.findByRole("region", { name: "Step console" });
    await userEvent.click(await within(console).findByText("archive"));
    await expect(
      await canvas.findByText("$ ./scripts/archive.sh --older-than 30d"),
    ).toBeVisible();
    await userEvent.click(await within(console).findByText("scan"));
    await expect(await canvas.findByText("$ ./scripts/scan.sh")).toBeVisible();
  },
};

export const UnapprovedRunIsSkipped: Story = {
  args: { options: memory },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await pick(canvas, "Notify on overdue tasks", "Run workflow");
    await runStatus(canvas).findAllByText("skipped", {}, { timeout: 10_000 });
  },
};

export const CancelRunningRun: Story = {
  args: { options: { workflows: { stepDelayMs: 60_000 } } },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await approve(canvas, "Archive finished notes");
    await pick(canvas, "Archive finished notes", "Run workflow");
    await runStatus(canvas).findAllByText("running", {}, { timeout: 10_000 });
    await userEvent.click(
      await canvas.findByRole("button", { name: "Cancel run" }),
    );
    await runStatus(canvas).findAllByText("cancelled", {}, { timeout: 10_000 });
  },
};

export const EditKeepsInvalidYamlUnsaved: Story = {
  args: { options: memory },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await pick(canvas, "Archive finished notes", "Edit workflow");
    await userEvent.click(await screen.findByRole("tab", { name: "YAML" }));
    const editor = await screen.findByRole("textbox", {
      name: "Workflow YAML",
    });
    await userEvent.click(editor);
    await userEvent.keyboard("{Meta>}a{/Meta}not a workflow");
    await userEvent.click(
      await screen.findByRole("button", { name: "Save workflow" }),
    );
    await expect(await screen.findByRole("alert")).toBeVisible();
    await expect(screen.getByRole("dialog")).toBeVisible();
    await expect(
      await canvas.findByRole("article", {
        name: "Archive finished notes",
      }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  },
};

export const CreateWorkflow: Story = {
  args: { options: memory },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: /Create workflow/ }),
    );
    await expect(
      await screen.findByRole("complementary", { name: "Workflow inspector" }),
    ).toBeInTheDocument();
    const save = await screen.findByRole("button", { name: "Save workflow" });
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull(), {
      timeout: 10_000,
    });
    await expect(
      await canvas.findByRole(
        "article",
        { name: "Workflow 1" },
        { timeout: 10_000 },
      ),
    ).toBeVisible();
  },
};
