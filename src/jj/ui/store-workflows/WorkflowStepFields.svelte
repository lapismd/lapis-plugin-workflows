<script lang="ts">
  import * as Field from "@lapismd/design-core/shadcn/field";
  import { Input } from "@lapismd/design-core/shadcn/input";
  import { ChipAutocomplete } from "@lapismd/design-core/forms";
  import { queryCapabilityReader } from "../../../workflows/query-capability";
  import { splitList } from "../../../workflows/lapis-steps";
  import WorkflowSqlEditor from "./WorkflowSqlEditor.svelte";
  import WorkflowKeyValue from "./WorkflowKeyValue.svelte";
  import WorkflowToggle from "./WorkflowToggle.svelte";
  import { QuantityInput, secondsUnits } from "@lapismd/design-core/forms";
  import Terminal from "@lucide/svelte/icons/terminal";
  import Timer from "@lucide/svelte/icons/timer";
  import Globe from "@lucide/svelte/icons/globe";
  import Tag from "@lucide/svelte/icons/tag";
  import FileText from "@lucide/svelte/icons/file-text";
  import StoreSettingsIcon from "../store-settings/StoreSettingsIcon.svelte";
  import WorkflowCommand from "./WorkflowCommand.svelte";
  import { pluginCapabilityReader } from "../../../workflows/plugin-capability";
  import WorkflowPluginAction from "./WorkflowPluginAction.svelte";
  import Plug from "@lucide/svelte/icons/plug";
  import WorkflowSelect from "./WorkflowSelect.svelte";
  import { formatInterval, intervalSeconds } from "../../../workflows/interval";
  import {
    defaultInputs,
    stepKinds,
    stepLabels,
    webhookMethods,
    type StepKind,
  } from "../../../workflows/lapis-steps";
  import type { FormAction } from "../../../workflows/lapis-definition";

  let {
    id,
    action = $bindable(),
    disabled = false,
  }: { id: string; action: FormAction; disabled?: boolean } = $props();

  const icons = {
    command: Terminal,
    delay: Timer,
    webhook: Globe,
    "set-metadata": Tag,
    "plugin-action": Plug,
  } as const;

  function changeKind(next: string) {
    const uses = next as StepKind;
    if (uses === action.uses) return;
    action.uses = uses;
    action.inputs = defaultInputs(uses);
    if (uses === "plugin-action")
      action.inputs.action = readPlugins().actions?.[0]?.id ?? "";
    if (uses === "command" && !action.run) action.run = "echo hello";
  }
  const readCapability = queryCapabilityReader();
  const readPlugins = pluginCapabilityReader();
  // The vault's properties are not reactive: re-read them when a field gains focus.
  let stamp = $state(0);
  const properties = $derived.by(() => {
    void stamp;
    return readCapability().properties;
  });
  const propertyNames = $derived(properties.map((property) => property.id));
</script>

<div class="workflow-fields" onfocusin={() => stamp++}>
<Field.Field orientation="horizontal" class="store-settings__option-row"
  ><Field.Content
    ><Field.Label for={`${id}-kind`}
      ><StoreSettingsIcon Icon={icons[action.uses]} />Step type</Field.Label
    ></Field.Content
  ><WorkflowSelect
    id={`${id}-kind`}
    label="Step type"
    value={action.uses}
    {disabled}
    options={stepKinds.map((value) => ({
      value,
      label: stepLabels[value],
      Icon: icons[value],
    }))}
    onChange={changeKind}
  /></Field.Field
>

{#if action.uses === "command"}
  <Field.Field
    orientation="horizontal"
    class="store-settings__option-row workflow-inspector-row--wide"
    ><Field.Content
      ><Field.Label for={`${id}-run`}
        ><StoreSettingsIcon Icon={Terminal} />Command</Field.Label
      ><Field.Description
        >Runs in the vault root. Approve it before it runs.</Field.Description
      ></Field.Content
    ><WorkflowCommand
      id={`${id}-run`}
      bind:value={action.run}
      {disabled}
    /></Field.Field
  >
{:else if action.uses === "delay"}
  <Field.Field orientation="horizontal" class="store-settings__option-row"
    ><Field.Content
      ><Field.Label for={`${id}-duration`}
        ><StoreSettingsIcon Icon={Timer} />Wait for</Field.Label
      ><Field.Description
        >Later steps start after this delay. Up to one hour.</Field.Description
      ></Field.Content
    ><QuantityInput
      id={`${id}-duration`}
      label="Wait for"
      value={String(intervalSeconds(action.inputs.duration) ?? 30)}
      units={secondsUnits}
      min={1}
      max={3600}
      defaultValue={30}
      slider
      sliderMax={600}
      density="compact"
      layout="control"
      {disabled}
      onValueChange={(value) =>
        (action.inputs.duration = formatInterval(Number(value)))}
    /></Field.Field
  >
{:else if action.uses === "webhook"}
  <Field.Field orientation="horizontal" class="store-settings__option-row"
    ><Field.Content
      ><Field.Label for={`${id}-method`}
        ><StoreSettingsIcon Icon={Globe} />Method</Field.Label
      ></Field.Content
    ><WorkflowSelect
      id={`${id}-method`}
      label="Method"
      value={action.inputs.method ?? "POST"}
      {disabled}
      options={webhookMethods.map((value) => ({ value, label: value }))}
      onChange={(method) => (action.inputs.method = method)}
    /></Field.Field
  >
  <Field.Field orientation="horizontal" class="store-settings__option-row"
    ><Field.Content
      ><Field.Label for={`${id}-url`}
        ><StoreSettingsIcon Icon={Globe} />URL</Field.Label
      ><Field.Description
        >The host must be allowed by the vault's operator. The URL is approved
        with the workflow. Use {"${{ event.path }}"} for event values.</Field.Description
      ></Field.Content
    ><Input
      id={`${id}-url`}
      bind:value={action.inputs.url}
      placeholder="https://hooks.example.com/notes"
      {disabled}
    /></Field.Field
  >
  <Field.Field
    orientation="horizontal"
    class="store-settings__option-row workflow-inspector-row--wide"
    ><Field.Content
      ><Field.Label
        ><StoreSettingsIcon Icon={FileText} />Headers</Field.Label
      ><Field.Description
        >Reference secrets by name; they are never
        stored in the file.</Field.Description
      ></Field.Content
    ><WorkflowKeyValue
      bind:value={action.inputs.headers}
      keyLabel="Header name"
      valueLabel="Header value"
      addLabel="Add header"
      {disabled}
    /></Field.Field
  >
  <Field.Field
    orientation="horizontal"
    class="store-settings__option-row workflow-inspector-row--wide"
    ><Field.Content
      ><Field.Label for={`${id}-body`}
        ><StoreSettingsIcon Icon={FileText} />Body</Field.Label
      ></Field.Content
    ><WorkflowSqlEditor
      id={`${id}-body`}
      bind:value={action.inputs.body}
      label="Body"
      language="json"
      placeholder={'{"note": "${{ event.path }}"}'}
      minHeight="6rem"
      {disabled}
    /></Field.Field
  >
{:else if action.uses === "plugin-action"}
  <WorkflowPluginAction {id} bind:action {disabled} />
{:else}
  <Field.Field orientation="horizontal" class="store-settings__option-row"
    ><Field.Content
      ><Field.Label for={`${id}-path`}
        ><StoreSettingsIcon Icon={FileText} />Note</Field.Label
      ><Field.Description
        >Leave empty to use the note that triggered the workflow.</Field.Description
      ></Field.Content
    ><Input
      id={`${id}-path`}
      bind:value={action.inputs.path}
      placeholder={"${{ event.path }}"}
      {disabled}
    /></Field.Field
  >
  <Field.Field
    orientation="horizontal"
    class="store-settings__option-row workflow-inspector-row--wide"
    ><Field.Content
      ><Field.Label
        ><StoreSettingsIcon Icon={Tag} />Set properties</Field.Label
      ><Field.Description
        >Adds or updates the property.</Field.Description
      ></Field.Content
    ><WorkflowKeyValue
      bind:value={action.inputs.set}
      keyLabel="Property"
      valueLabel="Value"
      addLabel="Add property"
      properties={() => readCapability().properties}
      {disabled}
    /></Field.Field
  >
  <Field.Field orientation="horizontal" class="store-settings__option-row"
    ><Field.Content
      ><Field.Label
        ><StoreSettingsIcon Icon={Tag} />Remove properties</Field.Label
      ><Field.Description>Properties to delete from the note.</Field.Description
      ></Field.Content
    ><div class="workflow-tags">
      <ChipAutocomplete
      id={`${id}-remove`}
      label="Remove properties"
      showLabel={false}
      embedded
      uppercase={false}
      placeholder="Add a property"
      value={splitList(action.inputs.remove)}
      suggestions={propertyNames}
      onChange={(items) => {
        action.inputs.remove = items.join(", ");
      }}
    />
    </div></Field.Field
  >
  <WorkflowToggle
    id={`${id}-missing`}
    label="Only when missing"
    description="Skip properties the note already has."
    checked={action.inputs.only_if_missing === true}
    onChange={(checked) => (action.inputs.only_if_missing = checked)}
    {disabled}
  />
{/if}

{#if action.uses !== "delay"}
<Field.Field orientation="horizontal" class="store-settings__option-row"
  ><Field.Content
    ><Field.Label for={`${id}-timeout`}
      ><StoreSettingsIcon Icon={Timer} />Timeout</Field.Label
    ><Field.Description>Maximum time for this action.</Field.Description
    ></Field.Content
  ><QuantityInput
    id={`${id}-timeout`}
    label="Timeout"
    value={String(action.timeout_seconds ?? 300)}
    units={secondsUnits}
    min={1}
    max={86400}
    defaultValue={300}
    slider
    sliderMax={3600}
    density="compact"
    layout="control"
    {disabled}
    onValueChange={(value) => (action.timeout_seconds = Number(value))}
  /></Field.Field
>
{/if}
</div>
