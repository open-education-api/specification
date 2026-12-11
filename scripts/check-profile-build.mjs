import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

function run(script, ...args) {
  execFileSync(process.execPath, [script, ...args], { stdio: "inherit" });
}

try {
  process.chdir(fileURLToPath(new URL("../../../", import.meta.url)));

  const profiles = readdirSync(".", { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
    .map((entry) => join(entry.name, "profile.yaml"))
    .filter((path) => statSync(path, { throwIfNoEntry: false })?.isFile());

  if (profiles.length !== 1) {
    throw new Error("Expected exactly one */profile.yaml.");
  }

  const [metadata] = profiles;
  const profileDirectory = dirname(metadata);
  const name = execFileSync("yq", ["-e", ".profileName", metadata], {
    encoding: "utf8",
  }).trim();

  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name) || name === "null") {
    throw new Error(`Invalid profileName in ${metadata}.`);
  }

  const sitePath = `specification/consumers-and-profiles/${name}/unreleased`;
  const generatedSpec = join(profileDirectory, "generated", "spec.yaml");

  rmSync("build", { recursive: true, force: true });
  rmSync("dist", { recursive: true, force: true });
  mkdirSync("build");

  run("base/oeapi/scripts/overlay-merger.js", profileDirectory);
  run(
    "base/oeapi/scripts/build_oeapi.js",
    generatedSpec,
    join("build", `${name}.json`),
    join("build", `${name}.yaml`),
    join("build", `${name}.zudoku.json`),
    `/${sitePath}`,
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
