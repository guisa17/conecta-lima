import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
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
import { pathToFileURL } from "node:url";

const roots = ["scripts", "test", "apps", "packages"];
const source =
  /^(?:scripts|test|(?:apps|packages)\/[\w@][\w@.-]*\/(?:src|tests?))\/(?:[\w@][\w@.-]*\/)*[\w@][\w@.-]*\.(?:[cm]?js|jsx|ts|tsx)$/;
const excluded =
  /(?:^|[\/._-])(?:node_modules|vendor|coverage|dist|build|out|generated|graphify-out|min|data|raw|fixtures?|private|personal|notes?|vault|env|local|credentials?|secrets?|passwords?|keys?|tokens?|apikeys?|privatekeys?|accessTokens?)(?:[\/._-]|$)/i;

export function selectInputs(index) {
  const inputs = [];
  for (const entry of index.split("\0")) {
    if (!entry) continue;
    const separator = entry.indexOf("\t");
    const metadata = entry.slice(0, separator);
    const path = entry.slice(separator + 1);
    const [mode, oid, stage] = metadata.split(" ");
    if (!["100644", "100755"].includes(mode)) continue;
    if (!source.test(path) || excluded.test(path)) continue;
    assert.equal(stage, "0", "Resolve index conflicts before extracting");
    inputs.push({ path, oid });
  }
  assert(inputs.length, "No code in reviewed source roots");
  assert(inputs.length <= 256, "Graph file count limit exceeded");
  return inputs;
}

function validGraph(data, inputs) {
  const paths = new Set(inputs.map((file) => file.path));
  return (
    Array.isArray(data?.nodes) &&
    Array.isArray(data.edges) &&
    new Set(data.nodes.map((node) => node?.source_file)).size === paths.size &&
    [...data.nodes, ...data.edges].every(
      (item) => item?._origin === "ast" && paths.has(item.source_file),
    )
  );
}

function current(file, fingerprint, inputs) {
  const stat = lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return false;
  assert(stat.isFile(), "Expected a regular graph file");
  try {
    const data = JSON.parse(readFileSync(file, "utf8"));
    return data?.fingerprint === fingerprint && validGraph(data, inputs);
  } catch (error) {
    if (error instanceof SyntaxError) return false;
    throw error;
  }
}

export function graph({
  query,
  output = "graphify-out",
  run = execFileSync,
} = {}) {
  const index = run("git", ["ls-files", "--stage", "-z", "--", ...roots], {
    encoding: "utf8",
  });
  const inputs = selectInputs(index);
  const fingerprint = createHash("sha256")
    .update(readFileSync(import.meta.filename))
    .update(JSON.stringify(inputs))
    .digest("hex");
  mkdirSync(output, { recursive: true });
  assert(
    lstatSync(output).isDirectory(),
    "Expected a local graphify-out directory",
  );
  const file = join(output, "conecta.json");
  const options = {
    stdio: "inherit",
    env: { ...process.env, PYTHONUTF8: "1" },
  };
  if (!query || !current(file, fingerprint, inputs)) {
    const snapshot = mkdtempSync(join(output, "snapshot-"));
    try {
      let bytes = 0;
      for (const { path, oid } of inputs) {
        // Read the listed object, never a worktree path or a symlink target.
        const content = run("git", ["cat-file", "blob", oid], {
          maxBuffer: 512 * 1024,
        });
        bytes += content.length;
        assert(bytes <= 8 * 1024 * 1024, "Graph byte limit exceeded");
        mkdirSync(join(snapshot, dirname(path)), { recursive: true });
        writeFileSync(join(snapshot, path), content);
      }
      // Only the isolated snapshot may bypass the parent directory's Git ignore.
      run(
        "graphify",
        [
          "extract",
          snapshot,
          "--code-only",
          "--no-cluster",
          "--no-gitignore",
          "--force",
        ],
        options,
      );
      const generated = join(snapshot, "graphify-out", "graph.json");
      const data = JSON.parse(readFileSync(generated, "utf8"));
      assert(
        validGraph(data, inputs),
        "Unexpected graph provenance or incomplete coverage",
      );
      writeFileSync(generated, JSON.stringify({ ...data, fingerprint }));
      renameSync(generated, file);
    } finally {
      rmSync(snapshot, { recursive: true, force: true });
    }
  }
  if (query) run("graphify", ["query", query, "--graph", file], options);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , query, ...extra] = process.argv;
  assert(
    !extra.length && !query?.startsWith("-"),
    "Pass a single quoted search term",
  );
  graph({ query });
}
