import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";

// Review each addition. Never point the extractor at the checkout.
const inputs = [
  "scripts/check-docs.mjs",
  "scripts/title.mjs",
  "test/title.test.mjs",
];
const output = "graphify-out";
mkdirSync(output, { recursive: true });
assert(
  lstatSync(output).isDirectory(),
  "Expected a local graphify-out directory",
);
const snapshot = mkdtempSync(join(output, "snapshot-"));
try {
  for (const file of inputs) {
    // Use staged blobs so untracked files and local symlink targets stay out.
    const content = execFileSync("git", ["show", ":" + file]);
    mkdirSync(join(snapshot, dirname(file)), { recursive: true });
    writeFileSync(join(snapshot, file), content);
  }

  // Only the isolated snapshot may bypass the parent directory's Git ignore.
  execFileSync(
    "graphify",
    [
      "extract",
      snapshot,
      "--code-only",
      "--no-cluster",
      "--no-gitignore",
      "--force",
    ],
    { stdio: "inherit", env: { ...process.env, PYTHONUTF8: "1" } },
  );

  const graph = join(snapshot, "graphify-out", "graph.json");
  const { nodes, edges } = JSON.parse(readFileSync(graph, "utf8"));
  assert.deepEqual(
    new Set(nodes.map((node) => node.source_file)),
    new Set(inputs),
  );
  assert(
    [...nodes, ...edges].every(
      (item) => item._origin === "ast" && inputs.includes(item.source_file),
    ),
    "Unexpected graph provenance",
  );
  renameSync(graph, join(output, "conecta.json"));
  console.log("Refreshed graphify-out/conecta.json");
} finally {
  rmSync(snapshot, { recursive: true, force: true });
}
