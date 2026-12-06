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

export const ARCHIVE_WORKFLOW = `name: Archive finished notes
enabled: true
on: [manual]
actions:
  - id: scan
    run: ./scripts/scan.sh
  - id: archive
    run: ./scripts/archive.sh --older-than 30d
`;

export const BROKEN_WORKFLOW = `name: Needs repair
on: [manual]
actions:
  - id: a
    run: true
  - id: a
    run: true
`;

export function previewFiles(): Record<string, string> {
  return {
    ".lapis/workflows/overdue-tasks.yml": OVERDUE_WORKFLOW,
    ".lapis/workflows/archive.yml": ARCHIVE_WORKFLOW,
    ".lapis/workflows/broken.yml": BROKEN_WORKFLOW,
    "Welcome.md": "# Studio\n",
  };
}
