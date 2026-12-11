import type { NoteFixture } from "../workflows/memory-criteria";

/** Fictional review vault: workflow definitions as they would be stored. */
export const OVERDUE_WORKFLOW = `name: Notify on overdue tasks
enabled: false
on:
  - query:
      type: metadata
      filters:
        and:
          - column: file
            op: hasTag
            value: [task]
          - column: due
            op: <
            value: today()
      every: 5m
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

/** Notes the criteria preview searches in the review vault. */
export const PREVIEW_NOTES: NoteFixture[] = [
  {
    path: "Inbox/Call Maya.md",
    tags: ["task"],
    properties: { due: "2026-11-30" },
  },
  {
    path: "Inbox/Plan offsite.md",
    tags: ["task", "team"],
    properties: { status: "open", due: "2026-12-20" },
  },
  {
    path: "Projects/Launch.md",
    tags: ["project"],
    properties: { status: "active" },
  },
  { path: "Journal/2026-12-01.md", tags: ["journal"] },
  { path: "Welcome.md" },
];

/** A note trigger with criteria, a condition and one of each typed step. */
export const TIDY_INBOX_WORKFLOW = `name: Tidy new inbox notes
enabled: true
on:
  - note:
      events: [create, rename]
      paths: [Inbox/**]
      matches:
        filters:
          and:
            - column: file
              op: "!hasProperty"
              value: status
when:
  - event.path startsWith 'Inbox/'
actions:
  - id: settle
    uses: delay
    with:
      duration: 30s
  - id: notify
    uses: webhook
    with:
      url: https://hooks.example.com/inbox
      body: '{"note": "\${{ event.path }}"}'
  - id: mark
    uses: set-metadata
    with:
      set:
        status: new
`;

export const WEEKDAY_WORKFLOW = `name: Weekday digest
enabled: true
on:
  - schedule:
      cron: "0 9 * * 1-5"
      timezone: Europe/London
actions:
  - id: digest
    run: ./scripts/digest.sh
`;

/** The preview notes as Markdown files with their tags and properties as frontmatter. */
export function previewNoteFiles(): Record<string, string> {
  const notes = Object.fromEntries(
    PREVIEW_NOTES.map((n) => {
      const front = [
        ...(n.tags?.length ? [`tags: [${n.tags.join(", ")}]`] : []),
        ...Object.entries(n.properties ?? {}).map(([k, v]) => `${k}: ${v}`),
      ];
      const title = n.path.split("/").pop()!.replace(/\.md$/, "");
      return [
        n.path,
        front.length
          ? `---\n${front.join("\n")}\n---\n# ${title}\n`
          : `# ${title}\n`,
      ];
    }),
  );
  return {
    ...notes,
    // The vault's property types, so editors offer real properties with icons.
    ".lapis/types.json": JSON.stringify({
      types: { status: "text", due: "date", priority: "number", owner: "text" },
    }),
  };
}

export function previewFiles(): Record<string, string> {
  return {
    ".lapis/workflows/overdue-tasks.yml": OVERDUE_WORKFLOW,
    ".lapis/workflows/archive.yml": ARCHIVE_WORKFLOW,
    ".lapis/workflows/broken.yml": BROKEN_WORKFLOW,
    "Welcome.md": "# Studio\n",
    ...previewNoteFiles(),
  };
}
