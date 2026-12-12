<script lang="ts">
  import * as Field from "@lapismd/design-core/shadcn/field";
  import * as Tabs from "@lapismd/design-core/shadcn/tabs";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import { Switch } from "@lapismd/design-core/shadcn/switch";
  import { ChipAutocomplete } from "@lapismd/design-core/forms";
  import { CronEditor } from "@lapismd/design-core/forms/cron-editor";
  import { QuantityInput, secondsUnits } from "@lapismd/design-core/forms";
  import Clock from "@lucide/svelte/icons/clock";
  import FileText from "@lucide/svelte/icons/file-text";
  import Search from "@lucide/svelte/icons/search";
  import Tag from "@lucide/svelte/icons/tag";
  import StoreSettingsIcon from "../store-settings/StoreSettingsIcon.svelte";
  import WorkflowSelect from "./WorkflowSelect.svelte";
  import WorkflowCriteria from "./WorkflowCriteria.svelte";
  import WorkflowToggle from "./WorkflowToggle.svelte";
  import WorkflowPluginTrigger from "./WorkflowPluginTrigger.svelte";
  import { formatInterval, intervalSeconds } from "../../../workflows/interval";
  import { queryCapabilityReader } from "../../../workflows/query-capability";
  import { splitList } from "../../../workflows/lapis-steps";
  import {
    noteEvents,
    type FormTrigger,
    type NoteEvent,
  } from "../../../workflows/lapis-definition";

  let {
    id,
    trigger = $bindable(),
    disabled = false,
  }: { id: string; trigger: FormTrigger; disabled?: boolean } = $props();

  const readCapability = queryCapabilityReader();
  // The vault's tags are not reactive: re-read them when a field gains focus.
  let stamp = $state(0);
  const capability = $derived.by(() => {
    void stamp;
    return readCapability();
  });
  const queryModes = [
    { value: "transition", label: "A new item matches" },
    { value: "nonempty", label: "Anything matches" },
    { value: "threshold", label: "Matches reach a count" },
  ] as const;
  const eventLabels: Record<NoteEvent, string> = {
    create: "Created",
    modify: "Modified",
    delete: "Deleted",
    rename: "Renamed",
  };

  // A schedule is an interval or a cron expression; the file holds one.
  // The chosen mode is its own state: a bound input can write the cleared
  // field back, so the data alone cannot say which tab is active.
  let picked = $state<"every" | "cron" | null>(null);
  const scheduleKind = $derived(
    picked ?? (trigger.cron && !trigger.every ? "cron" : "every"),
  );
  function chooseSchedule(next: string) {
    if (next === "cron") {
      picked = "cron";
      trigger.every = undefined;
      trigger.cron ||= "0 9 * * 1-5";
    } else {
      picked = "every";
      trigger.cron = undefined;
      trigger.timezone = undefined;
      trigger.every ||= "1h";
    }
  }

  const events = $derived(trigger.events?.length ? trigger.events : ["modify"]);
  function toggleEvent(event: NoteEvent, on: boolean) {
    const next = noteEvents.filter((e) =>
      e === event ? on : events.includes(e),
    );
    // A note trigger always listens for at least one event.
    trigger.events = next.length ? next : [event];
  }

  const criteria = $derived(trigger.matches);
  const criteriaOn = $derived(criteria !== undefined);
  function toggleCriteria(on: boolean) {
    trigger.matches = on ? { source: "filters" } : undefined;
  }
  const criteriaSource = $derived(criteria?.source ?? "filters");
</script>

<div class="workflow-fields" onfocusin={() => stamp++}>
{#if trigger.on === "schedule"}
  <Field.Field orientation="horizontal" class="store-settings__option-row"
    ><Field.Content
      ><Field.Label for={`${id}-schedule`}
        ><StoreSettingsIcon Icon={Clock} />Repeat</Field.Label
      ></Field.Content
    ><Tabs.Root bind:value={() => scheduleKind, chooseSchedule}>
      <Tabs.List aria-label="Schedule type" id={`${id}-schedule`}>
        <Tabs.Trigger value="every" {disabled}>Interval</Tabs.Trigger>
        <Tabs.Trigger value="cron" {disabled}>Cron</Tabs.Trigger>
      </Tabs.List>
    </Tabs.Root></Field.Field
  >
  {#if scheduleKind === "every"}
    <Field.Field orientation="horizontal" class="store-settings__option-row"
      ><Field.Content
        ><Field.Label for={`${id}-every`}
          ><StoreSettingsIcon Icon={Clock} />Every</Field.Label
        ><Field.Description
          >For example 15m or 1h.</Field.Description
        ></Field.Content
      ><Input
        id={`${id}-every`}
        bind:value={trigger.every}
        placeholder="1h"
        {disabled}
      /></Field.Field
    >
  {:else}
    <div class="workflow-cron">
      <CronEditor
        id={`${id}-cron`}
        label="Schedule"
        bind:value={() => trigger.cron ?? "", (v) => (trigger.cron = v)}
        bind:timezone={() => trigger.timezone ?? "",
          (v) => (trigger.timezone = v || undefined)}
        {disabled}
      />
    </div>
  {/if}
{:else if trigger.on === "note"}
  <Field.Field orientation="horizontal" class="store-settings__option-row"
    ><Field.Content
      ><Field.Label
        ><StoreSettingsIcon Icon={FileText} />When a note is</Field.Label
      ></Field.Content
    ><div class="workflow-events" role="group" aria-label="Note events">
      {#each noteEvents as event (event)}
        <div class="workflow-events__item">
          <Switch
            id={`${id}-event-${event}`}
            aria-label={eventLabels[event]}
            checked={events.includes(event)}
            onCheckedChange={(on) => toggleEvent(event, on)}
            {disabled}
          />
          <label for={`${id}-event-${event}`}>{eventLabels[event]}</label>
        </div>
      {/each}
    </div></Field.Field
  >
  <Field.Field orientation="horizontal" class="store-settings__option-row"
    ><Field.Content
      ><Field.Label for={`${id}-paths`}
        ><StoreSettingsIcon Icon={FileText} />Paths</Field.Label
      ><Field.Description
        >Comma separated globs, for example Daily/**</Field.Description
      ></Field.Content
    ><Input
      id={`${id}-paths`}
      bind:value={trigger.paths}
      placeholder="**/*.md"
      {disabled}
    /></Field.Field
  >
  <Field.Field
    orientation="horizontal"
    class="store-settings__option-row workflow-inspector-row--wide"
    ><Field.Content
      ><Field.Label for={`${id}-tags`}
        ><StoreSettingsIcon Icon={Tag} />Tags</Field.Label
      ><Field.Description
        >The note needs any one of them. Suggested from the vault.</Field.Description
      ></Field.Content
    ><div class="workflow-tags">
      <ChipAutocomplete
        id={`${id}-tags`}
        label="Tags"
        showLabel={false}
        embedded
        uppercase={false}
        placeholder="Add a tag"
        value={splitList(trigger.tags)}
        suggestions={capability.tags ?? []}
        onChange={(items) => {
          trigger.tags = items.join(", ");
        }}
      />
    </div></Field.Field
  >
  <WorkflowToggle
    id={`${id}-criteria`}
    label="Only if the note matches"
    description="Check metadata, for example a missing status property. Deleted notes are checked as they were."
    checked={criteriaOn}
    onChange={toggleCriteria}
    {disabled}
  />
  {#if trigger.matches}
    <WorkflowCriteria
      id={`${id}-matches`}
      label="Note criteria"
      source={criteriaSource}
      onsourcechange={(next) => {
        if (trigger.matches) trigger.matches.source = next;
      }}
      bind:filters={trigger.matches.filters}
      bind:sql={trigger.matches.sql}
      {disabled}
    />
  {/if}
{:else if trigger.on === "plugin"}
  <WorkflowPluginTrigger {id} bind:trigger {disabled} />
{:else if trigger.on === "query"}
  <Field.Field orientation="horizontal" class="store-settings__option-row"
    ><Field.Content
      ><Field.Label for={`${id}-query-mode`}
        ><StoreSettingsIcon Icon={Search} />Fires when</Field.Label
      ></Field.Content
    ><WorkflowSelect
      id={`${id}-query-mode`}
      label="Fires when"
      value={trigger.mode ?? "transition"}
      options={queryModes}
      {disabled}
      onChange={(mode) => (trigger.mode = mode as typeof trigger.mode)}
    /></Field.Field
  >
  {#if trigger.mode === "threshold"}<Field.Field
      orientation="horizontal"
      class="store-settings__option-row"
      ><Field.Content
        ><Field.Label for={`${id}-query-threshold`}
          ><StoreSettingsIcon Icon={Search} />Match count</Field.Label
        ></Field.Content
      ><Input
        id={`${id}-query-threshold`}
        type="number"
        min="1"
        value={trigger.threshold ?? 1}
        oninput={(event) =>
          (trigger.threshold = Number(event.currentTarget.value))}
        {disabled}
      /></Field.Field
    >{/if}
  <Field.Field orientation="horizontal" class="store-settings__option-row"
    ><Field.Content
      ><Field.Label for={`${id}-query-every`}
        ><StoreSettingsIcon Icon={Clock} />Check every</Field.Label
      ><Field.Description
        >How often the query is evaluated.</Field.Description
      ></Field.Content
    ><QuantityInput
      id={`${id}-query-every`}
      label="Check every"
      value={String(intervalSeconds(trigger.every) ?? 300)}
      units={secondsUnits}
      min={10}
      max={86400}
      defaultValue={300}
      slider
      sliderMax={3600}
      density="compact"
      layout="control"
      {disabled}
      onValueChange={(value) => (trigger.every = formatInterval(Number(value)))}
    /></Field.Field
  >
  <WorkflowCriteria
    id={`${id}-query`}
    label="Matching notes"
    source={trigger.queryType === "sql" ? "sql" : "filters"}
    onsourcechange={(next) => {
      trigger.queryType =
        next === "sql"
          ? "sql"
          : trigger.queryType === "bases"
            ? "bases"
            : "metadata";
    }}
    bind:filters={trigger.filters}
    bind:sql={trigger.sql}
    {disabled}
  />
{/if}
</div>
