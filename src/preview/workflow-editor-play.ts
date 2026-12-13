import { expect, screen, userEvent, waitFor, within } from "storybook/test";

// Shared steps for plays that open a workflow in the editor dialog.

// CodeMirror selects all with Cmd+A on macOS and Ctrl+A everywhere else.
export const SELECT_ALL = /Mac|iPhone|iPad/.test(navigator.platform)
  ? "Meta"
  : "Control";

export async function ready(canvasElement: HTMLElement) {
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

export async function edit(canvas: ReturnType<typeof within>, name: string) {
  await userEvent.click(
    await canvas.findByRole("button", { name: `Actions for ${name}` }),
  );
  const menu = await screen.findByRole("menu");
  await userEvent.click(
    await within(menu).findByRole("menuitem", { name: "Edit workflow" }),
  );
  return screen.findByRole("dialog");
}

export async function select(dialog: HTMLElement, step: RegExp) {
  await userEvent.click(
    await within(dialog).findByRole("button", { name: step }),
  );
  return within(
    await screen.findByRole("complementary", { name: "Workflow inspector" }),
  );
}

export async function close() {
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
}

/** The saved text the YAML view shows for the form's current state. */
export async function yamlText() {
  await userEvent.click(await screen.findByRole("tab", { name: "YAML" }));
  const yaml = await screen.findByRole("textbox", { name: "Workflow YAML" });
  return yaml;
}

/** Replaces the text of a condition row. */
export async function typeCondition(row: HTMLElement, text: string) {
  await userEvent.click(row);
  await userEvent.keyboard(`{${SELECT_ALL}>}a{/${SELECT_ALL}}${text}`);
}
