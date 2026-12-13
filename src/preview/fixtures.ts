import type {
  PluginTriggerDeclaration,
  PluginTriggerPayloadField,
  PluginTriggerRule,
} from "@lapis-notes/api/native-workflows";
import type { KnownPluginAction } from "../workflows/memory-workflows";
import type { PluginActionInput } from "../workflows/plugin-capability";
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
  - startsWith(event.path, 'Inbox/')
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

/**
 * A fictional comments plugin: the manifest contributions an enabled plugin
 * declares (LN-PLUG-176 and LN-PLUG-181). Nothing here is plugin code.
 */
export const COMMENTS_PLUGIN_ID = "lapis-comments";

type TriggerContribution = {
  id: string;
  title: string;
  description?: string;
  source: { glob: string };
  rule: PluginTriggerRule;
  payload: Record<string, PluginTriggerPayloadField>;
};

export const COMMENTS_TRIGGERS: TriggerContribution[] = [
  {
    id: "comments.added",
    title: "Comment added",
    description: "A comment is added to a note's thread.",
    source: { glob: ".lapis/comments/*.json" },
    rule: { kind: "array-item-added", path: "comments[]", key: "id" },
    payload: {
      notePath: { from: "$file.path", type: "string" },
      threadId: { from: "$item.threadId", type: "string" },
      commentId: { from: "$item.id", type: "string" },
      authorId: { from: "$item.authorId", type: "string" },
    },
  },
  {
    id: "comments.resolved",
    title: "Thread resolved",
    description: "A comment thread is marked resolved.",
    source: { glob: ".lapis/comments/*.json" },
    rule: {
      kind: "field-changed",
      path: "comments[]",
      key: "id",
      field: "resolved",
      to: true,
    },
    payload: {
      notePath: { from: "$file.path", type: "string" },
      threadId: { from: "$item.threadId", type: "string" },
    },
  },
];

export const COMMENTS_ACTIONS: {
  id: string;
  operation: string;
  title: string;
  description?: string;
  input: Record<string, PluginActionInput>;
}[] = [
  {
    id: "comments.reply",
    operation: "reply",
    title: "Reply to a comment",
    description: "Adds a reply to a comment thread.",
    input: {
      threadId: {
        type: "string",
        required: true,
        description: "The thread to reply in.",
      },
      text: { type: "string", required: true, description: "The reply." },
    },
  },
  {
    id: "comments.snooze",
    operation: "snooze",
    title: "Snooze a thread",
    input: {
      threadId: { type: "string", required: true },
      days: { type: "number", description: "How many days to snooze." },
      notify: { type: "boolean", description: "Tell the thread's author." },
    },
  },
];

/** The registrations the host sends the engine for the enabled comments plugin. */
export const COMMENTS_DECLARATIONS: PluginTriggerDeclaration[] =
  COMMENTS_TRIGGERS.map((trigger) => ({
    plugin_id: COMMENTS_PLUGIN_ID,
    ...trigger,
  }));

export const COMMENTS_KNOWN_ACTIONS: KnownPluginAction[] = COMMENTS_ACTIONS.map(
  ({ id, input }) => ({ id, input }),
);

export const REPLY_TO_COMMENTS_WORKFLOW = `name: Reply to new comments
enabled: true
on:
  - plugin:
      trigger: comments.added
      where: event.payload.authorId != 'me'
actions:
  - id: reply
    uses: plugin-action
    with:
      action: comments.reply
      input:
        threadId: \${{ event.payload.threadId }}
        text: Thanks, looking now.
`;

/** Names a trigger and an action no enabled plugin declares any more. */
export const STALE_PLUGIN_WORKFLOW = `name: Archive resolved threads
enabled: true
on:
  - plugin:
      trigger: comments.archived
actions:
  - id: archive
    uses: plugin-action
    with:
      action: comments.archive
      input:
        threadId: \${{ event.payload.threadId }}
`;

/**
 * A plugin trigger whose `where` is a group, workflow-level `when` entries
 * (one a group the editor can show, one it keeps as a raw custom condition),
 * and keys and comments the form does not model.
 */
export const CONDITIONAL_WORKFLOW = `# Replies only on working days.
name: Conditional replies
enabled: true
on:
  # React to new comments.
  - plugin:
      trigger: comments.added
      debounce: 2s
      where: (event.payload.authorId != 'me') && (event.payload.threadId != '')
when:
  - run.local_date != '2026-12-25' # skip Christmas
  - event.payload.authorId == 'ada' && event.payload.threadId != 'x'
concurrency:
  group: replies
actions:
  - id: reply
    run: echo reply
`;

/** Two triggers, each with a comment and a key the form does not model. */
export const TWO_TRIGGERS_WORKFLOW = `name: Digest or reply
enabled: true
on:
  # A new comment.
  - plugin:
      trigger: comments.added
      where: event.payload.authorId != 'me'
      debounce: 2s
  # Every morning.
  - schedule:
      cron: "0 9 * * 1-5"
      jitter: 5s
actions:
  - id: digest
    run: ./scripts/digest.sh
`;
