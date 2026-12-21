/**
 * Lint the OEAPI base specification or a generated profile.
 * Run from the repository root. Omit the linter to run all three.
 *
 * node scripts/lint_oeapi.js [all|redocly|vacuum|speakeasy]
 * node base/oeapi/scripts/lint_oeapi.js [all|redocly|vacuum|speakeasy]
 */

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const base = fileURLToPath(new URL("..", import.meta.url));
const linter = process.argv[2] ?? "all";

if (!["all", "redocly", "vacuum", "speakeasy"].includes(linter)) {
  console.error(`Unknown linter: ${linter}`);
  process.exit(1);
}

// Run linters from the base directory so they use the shared configuration.
function run(command, args, cwd = base) {
  const result = spawnSync(command, args, { cwd, stdio: "inherit" });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exitCode = 1;
}

// Redocly defines the alias 'main' for the base specification only.
let spec = "source/spec.yaml";
let redoclyTarget = "main";

// Generate the profile once before running any of the selected linters.
if (process.cwd() !== resolve(base)) {
  const profiles = readdirSync(".")
    .filter((name) => existsSync(join(name, "profile.yaml")));

  if (profiles.length !== 1) {
    console.error("Expected exactly one */profile.yaml.");
    process.exit(1);
  }

  const [profile] = profiles;
  const merger = join(base, "scripts", "overlay-merger.js");
  run(process.execPath, [merger, profile], process.cwd());
  if (process.exitCode) process.exit(1);

  // Use an absolute path because the linters run from the base directory.
  spec = resolve(profile, "generated", "spec.yaml");
  redoclyTarget = spec;
}

// Continue after lint errors and retain a non-zero exit code.
if (linter === "all" || linter === "redocly") {
  run("npx", ["@redocly/cli", "lint", redoclyTarget]);
}

if (linter === "all" || linter === "vacuum") {
  run("vacuum", ["lint", spec]);
}

if (linter === "all" || linter === "speakeasy") {
  run("openapi", ["spec", "lint", spec, "-c", ".openapi/lint.yaml"]);
}