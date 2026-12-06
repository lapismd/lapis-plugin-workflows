import type { Meta, StoryObj } from "@storybook/svelte-vite";
import type { App } from "@lapis-notes/api";
import { expect, userEvent, waitFor, within } from "storybook/test";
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

export const Unavailable: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(
      () =>
        expect(canvas.getByTestId("workflows-shell-demo")).toHaveAttribute(
          "data-status",
          "ready",
        ),
      { timeout: 20_000 },
    );
    await canvas.findByRole(
      "navigation",
      { name: "Workflow sections" },
      { timeout: 20_000 },
    );
    await expect(
      await canvas.findByText("Workflows are unavailable"),
    ).toBeVisible();
    const app = storyApp(canvasElement);
    await expect(app.plugins.plugins.has("workflows")).toBe(true);
    await expect(
      app.commands.commands["workflows:open-workflows"],
    ).toBeDefined();
  },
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
  await canvas.findByRole(
    "navigation",
    { name: "Workflow sections" },
    { timeout: 20_000 },
  );
  return canvas;
}

const memory = { workflows: { stepDelayMs: 60 } } as const;

export const Definitions: Story = {
  args: { options: memory },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    const cards = await canvas.findAllByTestId("workflow-card");
    await expect(cards.map((c) => c.getAttribute("data-name"))).toEqual([
      "Archive finished notes",
      "broken.yml",
      "Notify on overdue tasks",
    ]);
    await expect(await canvas.findByText("Needs approval")).toBeVisible();
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "duplicate action id a",
    );
    await expect(canvas.queryByText("Workflows are unavailable")).toBeNull();
  },
};

export const ApproveRunAndWatchLogs: Story = {
  args: { options: memory },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", {
        name: "Approve Archive finished notes",
      }),
    );
    await userEvent.click(
      await canvas.findByRole("button", { name: "Run Archive finished notes" }),
    );
    const log = await canvas.findByRole("log", { name: "Run output" });
    await waitFor(
      () =>
        expect(canvas.getAllByTestId("run-status")[0]).toHaveTextContent(
          "Completed",
        ),
      { timeout: 10_000 },
    );
    await expect(log).toHaveTextContent("$ ./scripts/scan.sh");
    await expect(log).toHaveTextContent(
      "$ ./scripts/archive.sh --older-than 30d",
    );
    const steps = await canvas.findByRole("list", { name: "Steps" });
    await expect(within(steps).getAllByRole("listitem")).toHaveLength(2);
  },
};

export const UnapprovedRunIsSkipped: Story = {
  args: { options: memory },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", {
        name: "Run Notify on overdue tasks",
      }),
    );
    await waitFor(
      () =>
        expect(canvas.getAllByTestId("run-status")[0]).toHaveTextContent(
          "Skipped",
        ),
      { timeout: 10_000 },
    );
    await expect(
      await canvas.findByText("Skipped: the workflow is disabled."),
    ).toBeVisible();
  },
};

export const CancelRunningRun: Story = {
  args: { options: { workflows: { stepDelayMs: 60_000 } } },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", {
        name: "Approve Archive finished notes",
      }),
    );
    await userEvent.click(
      await canvas.findByRole("button", { name: "Run Archive finished notes" }),
    );
    await waitFor(
      () =>
        expect(canvas.getAllByTestId("run-status")[0]).toHaveTextContent(
          "Running",
        ),
      { timeout: 10_000 },
    );
    await userEvent.click(
      canvas.getAllByRole("button", { name: "Cancel" })[0]!,
    );
    await waitFor(
      () =>
        expect(canvas.getAllByTestId("run-status")[0]).toHaveTextContent(
          "Cancelled",
        ),
      { timeout: 10_000 },
    );
  },
};

export const EditAndSave: Story = {
  args: { options: memory },
  play: async ({ canvasElement }) => {
    const canvas = await ready(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", {
        name: "Edit Archive finished notes",
      }),
    );
    const editor = await canvas.findByRole("textbox", {
      name: "YAML definition",
    });
    await userEvent.clear(editor);
    await userEvent.type(editor, "not a workflow");
    await userEvent.click(canvas.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(canvas.queryByRole("textbox")).toBeNull(), {
      timeout: 10_000,
    });
    await expect(
      await canvas.findByText("Definition needs a name"),
    ).toBeVisible();
  },
};
