<script lang="ts">
  import { Button } from "@lapismd/design-core/shadcn/button";
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import History from "@lucide/svelte/icons/history";
  import FolderGit from "@lucide/svelte/icons/folder-git-2";
  import Bot from "@lucide/svelte/icons/bot";
  import CommunityMemberHoverCard from "../community-member-hover-card/CommunityMemberHoverCard.svelte";
  import { workMember } from "../store-work/work-presentation.js";
  import { useProfileMembers } from "../../profiles/context.svelte.js";
  import StoreWorkEmpty from "../store-work/StoreWorkEmpty.svelte";
  import WorkflowRunStatus from "./WorkflowRunStatus.svelte";
  import WorkflowVaultChip from "./WorkflowVaultChip.svelte";
  import WorkflowRunHeader from "./WorkflowRunHeader.svelte";
  import WorkflowRunSections from "./WorkflowRunSections.svelte";
  import type { WorkflowPage } from "../../controller/workflow-types.js";
  import type { WorkflowController } from "../../controller/workflows.svelte.js";
  import type { WorkflowSelection } from "../../controller/workflows-route-codec.js";
  let {
    page,
    work,
    selection,
    writable,
    loading,
    repositoryName,
    onChange,
    onClose,
    onRefresh,
    onMore,
  }: {
    page: WorkflowPage;
    work: WorkflowController;
    selection: WorkflowSelection;
    writable: boolean;
    loading: boolean;
    repositoryName(id: string): string;
    onChange(fields: WorkflowSelection): void;
    onClose(): void;
    onRefresh(): void;
    onMore(): void;
  } = $props();
  const run = $derived(page.runs[0]),
    definition = $derived(page.workflows[0]);
  const authors = useProfileMembers(() =>
    run ? [workMember(run.requester)] : [],
  );
  const author = $derived(authors.values[0]);
  const attempt = $derived(
    selection.attempt
      ? run?.attempts.find((row) => row.id === selection.attempt)
      : run?.attempts.at(-1),
  );
  const terminal = $derived(
    !!attempt &&
      ["completed", "failed", "cancelled", "skipped"].includes(attempt.status),
  );
  async function command(kind: "cancel" | "retry", scope?: "all" | "failed") {
    if (!run || !attempt) return;
    const saved = await work.submit(
      kind === "cancel"
        ? { type: "cancel", run: run.id }
        : { type: "retry", run: run.id, expected: attempt.id, scope },
    );
    if (saved) {
      onChange({ at: undefined, attempt: undefined });
      onRefresh();
    }
  }
</script>

{#if run && attempt}
  <article
    class="community-projects__task-detail workflow-run-detail"
    aria-label="Run details"
  >
    <WorkflowRunHeader
      name={definition?.definition.name ?? "Workflow run"}
      id={run.id}
      created={Number(run.created_at)}
      pinned={selection.at !== undefined}
      {loading}
      action={writable &&
      attempt.id === run.attempts.at(-1)?.id &&
      attempt.status !== "unknown"
        ? terminal
          ? "retry"
          : "cancel"
        : undefined}
      disabled={work.state.writing ||
        !!work.state.pending ||
        attempt.status === "cancel_requested"}
      {onClose}
      {onRefresh}
      onPin={() =>
        onChange(
          selection.at !== undefined
            ? { at: undefined, attempt: undefined }
            : { at: String(page.position) },
        )}
      canRerunFailed={attempt.status === "failed"}
      onCommand={(scope) => command(terminal ? "retry" : "cancel", scope)}
    />
    <div class="community-projects__task-body">
      <dl class="community-projects__task-meta">
        <div>
          <dt><Bot aria-hidden="true" />Author</dt>
          <dd>
            <span class="workflow-run-author"
              ><CommunityMemberHoverCard
                member={author ?? workMember(run.requester)}
                trigger="avatar"
                avatarSize="medium"
                triggerLabel={author?.name ?? workMember(run.requester).name}
              /><span>{author?.name ?? workMember(run.requester).name}</span
              ></span
            >
          </dd>
        </div>
        <div>
          <dt><History aria-hidden="true" />Status</dt>
          <dd><WorkflowRunStatus status={attempt.status} label /></dd>
        </div>
        <div>
          <dt><FolderGit aria-hidden="true" />Vault</dt>
          <dd>
            <WorkflowVaultChip
              name={repositoryName(run.source.repository)}
              uid={run.source.repository}
            />
          </dd>
        </div>
        <div>
          <dt><History aria-hidden="true" />Trigger</dt>
          <dd>{run.event === null ? "Run manually" : run.event}</dd>
        </div>
        <div>
          <dt><Bot aria-hidden="true" />Host</dt>
          <dd>{attempt.host ?? "Waiting for an eligible host"}</dd>
        </div>
        <div>
          <dt><History aria-hidden="true" />Definition</dt>
          <dd><code>{run.version}</code></dd>
        </div>
      </dl>
      <WorkflowRunSections
        {run}
        {page}
        transport={work.transport}
        {selection}
        {loading}
        {onChange}
        {onMore}
      />
    </div>
  </article>
{:else}<Button variant="ghost" onclick={onClose}
    ><ArrowLeft aria-hidden="true" />Back to history</Button
  ><StoreWorkEmpty
    kind="activity"
    title="Run unavailable at this publication"
    description="Return to history or follow a current run selection."
  />{/if}
