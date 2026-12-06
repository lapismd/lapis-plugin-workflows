import type { Meta, StoryObj } from "@storybook/svelte-vite";
import type { App } from "@lapis-notes/api";
import { expect, waitFor, within } from "storybook/test";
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
