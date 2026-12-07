import type { Meta, StoryObj } from "@storybook/svelte-vite";
import { expect, userEvent, within } from "storybook/test";
import WorkflowVaultChip from "../jj/ui/store-workflows/WorkflowVaultChip.svelte";

const meta = {
  title: "Plugins/Workflows/Vault chip",
  component: WorkflowVaultChip,
  tags: ["visual-pending", "test"],
  parameters: { a11y: { test: "error" } },
} satisfies Meta<typeof WorkflowVaultChip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ThisVault: Story = {
  args: { name: "This vault" },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("This vault")).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

export const AnotherVaultWithCopyableId: Story = {
  args: { name: "Research notes", uid: "9b2f6c1e-4d7a-4f3b-a1c8-5e0d2b7a93f4" },
  play: async ({ canvasElement }) => {
    const copied: string[] = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: (text: string) => Promise.resolve(void copied.push(text)),
      },
    });
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Research notes")).toBeVisible();
    await userEvent.click(
      canvas.getByRole("button", { name: "Copy vault ID for Research notes" }),
    );
    await expect(
      await canvas.findByRole("button", { name: "Vault ID copied" }),
    ).toBeVisible();
    await expect(copied).toEqual(["9b2f6c1e-4d7a-4f3b-a1c8-5e0d2b7a93f4"]);
  },
};
