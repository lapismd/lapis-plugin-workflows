/** Fictional review vault: workflow definitions as they would be stored. */
export const OVERDUE_WORKFLOW = `name: Notify on overdue tasks
enabled: false
on:
  - query: { type: tasks, view: overdue, mode: transition }
actions:
  - id: notify
    run: ./scripts/notify.sh "overdue task"
    timeout: 60s
`;

export function previewFiles(): Record<string, string> {
  return {
    ".lapis/workflows/overdue-tasks.yml": OVERDUE_WORKFLOW,
    "Welcome.md": "# Studio\n",
  };
}
