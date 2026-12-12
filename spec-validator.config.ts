import {
  defineConfig,
  headingRequirements,
  singleIdVerification,
} from "@lapismd/spec-validator";
const protectedFiles =
  "^(?:schemas/|src/|scripts/|\\.storybook/|\\.github/|package\\.json$|manifest\\.json$)";
export default defineConfig(headingRequirements(), {
  name: "workflows",
  idPattern: /^LPW-REQ-\d{3}$/,
  ruleIds: Object.fromEntries(
    [
      "summary",
      "governance",
      "verification",
      "book",
      "bookIgnore",
      "internal",
      "qmd",
      "specFirst",
      "packageManifest",
    ].map((key) => [key, "LPW-REQ-001"]),
  ),
  check: {
    lanes: [
      {
        name: "App ownership",
        command: "node",
        args: ["scripts/check-app-ownership.mjs"],
      },
    ],
  },
  validators: {
    summary: true,
    book: true,
    governance: { changeMap: false },
    verification: singleIdVerification({
      statuses: ["Implemented", "In progress", "Partial", "Planned"],
    }),
    qmd: { collection: "lapis-workflows-spec", configPath: ".qmd/index.yml" },
    packageManifest: {
      name: "@lapis-notes/lapis-plugin-workflows",
      manifestPath: "manifest.json",
      portableDependencies: true,
      manifest: {
        id: "workflows",
        distribution: "first-party-external",
        enabledByDefault: false,
      },
    },
    specFirst: {
      dependencyUpdates: true,
      mode: "mapped",
      canonicalPattern: "^spec/src/index\\.md$",
      protected: [protectedFiles],
      rules: [{ pattern: protectedFiles, chapters: ["spec/src/index.md"] }],
    },
  },
});
