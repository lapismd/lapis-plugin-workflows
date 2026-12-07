import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";
test("standalone source declares registry media at the repository root", async () => {
  const source = JSON.parse(await readFile("registry.json", "utf8"));
  expect(source.schemaVersion).toBe(2);
  expect(source.media.banner.capture.storyId).toContain("registry-screenshots");
  expect(source.gallery.length).toBeGreaterThan(0);
  const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
  expect(await readFile("CHANGELOG.md", "utf8")).toContain(
    `## ${manifest.version}`,
  );
});
test("approved published releases dispatch registry submissions", async () => {
  const workflow = await readFile(
    ".github/workflows/registry-release.yml",
    "utf8",
  );
  expect(workflow).toContain("workflow_dispatch:");
  expect(workflow).toContain("registry-production");
  expect(workflow).toContain("registry:publish");
  expect(workflow).toContain('workflows: ["CI"]');
  const ci = await readFile(".github/workflows/ci.yml", "utf8");
  expect(ci).toMatch(/^name: CI$/m);
});
test("the registry gate is the Validate check of the exact commit", async () => {
  // Workflows aggregates every blocking CI lane in the job named Validate, so
  // its check run is the exact-commit gate rather than Contacts' verify job.
  const resolver = await readFile("scripts/registry-resolve.mjs", "utf8");
  expect(resolver).toContain('const gate = "Validate"');
  const ci = await readFile(".github/workflows/ci.yml", "utf8");
  expect(ci).toMatch(/^  validate:\n    name: Validate\n/m);
  expect(ci).not.toMatch(/^    name: verify$/m);
});
test("release qualification does not regenerate platform-dependent screenshots", async () => {
  // The registry mirrors the committed bytes at the source commit, and pixel
  // reproduction differs between macOS and the Linux runner.
  const workflow = await readFile(
    ".github/workflows/registry-release.yml",
    "utf8",
  );
  expect(workflow).not.toContain("registry:media:check");
});
