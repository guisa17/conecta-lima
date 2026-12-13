import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { graph, selectInputs } from "../scripts/refresh-graph.mjs";

const entry = (path, id = "a", mode = "100644", stage = 0) =>
  `${mode} ${id.repeat(40)} ${stage}\t${path}\0`;

test("only reviewed roots, regular index blobs and source extensions", () => {
  const allowed = [
    "scripts/title.mjs",
    "test/title.test.mjs",
    "apps/map/src/view.tsx",
    "packages/core/test/a.ts",
    "packages/core/src/new.js",
  ];
  const denied = [
    "docs/example.mjs",
    "data/raw/x.ts",
    "other/src/a.ts",
    "apps/web/server.js",
    "scripts/.env.js",
    "test/.hidden/a.js",
    "scripts/.obsidian/state.js",
    "test/raw/sample.js",
    "test/data/file.ts",
    "scripts/private/log.js",
    "scripts/notes/session.ts",
    "scripts/credentials.ts",
    "scripts/api-key.js",
    "scripts/secret.local.js",
    "scripts/tokens.ts",
    "scripts/build/out.js",
    "scripts/client.generated.ts",
    "scripts/graphify-out/x.js",
    "test/dist/example.js",
    "test/node_modules/lib/a.js",
    "scripts/coverage/x.js",
    "scripts/../external.js",
    "test/file.md",
    "test/a.json",
    "test/file.min.js",
    "apps/bad\\name/src/file.js",
    "test/file.ts\tother.js",
    "packages/../src/hidden.js",
    "scripts/apiKey.ts",
    "scripts/accessToken.ts",
  ];
  const index =
    [...allowed, ...denied].map((file) => entry(file)).join("") +
    entry("scripts/link.js", "b", "120000") +
    entry("test/module.ts", "b", "160000");
  assert.deepEqual(
    selectInputs(index).map(({ path }) => path),
    allowed,
  );
});

test("ambiguous, empty or oversized selections fail before extraction", () => {
  assert.throws(
    () => selectInputs(entry("test/file.ts", "b", "100644", 2)),
    /conflict/i,
  );
  assert.throws(() => selectInputs(entry("docs/notes.md")), /no code/i);
  assert.throws(
    () =>
      selectInputs(
        Array.from({ length: 257 }, (_, i) => entry("test/" + i + ".ts")).join(
          "",
        ),
      ),
    /limit/i,
  );
});

test("query refreshes on index changes, never serves old results on failure", (t) => {
  mkdirSync("graphify-out", { recursive: true });
  const output = mkdtempSync(join("graphify-out", "check-"));
  t.after(() => rmSync(output, { recursive: true, force: true }));
  let index = entry("scripts/title.mjs");
  let builds = 0;
  let queries = 0;
  let invalid = false;
  const run = (command, args) => {
    if (command === "git") {
      if (args[0] === "ls-files") return index;
      assert.equal(args[0], "cat-file");
      return Buffer.from("export const value = 1;");
    }
    assert.equal(command, "graphify");
    if (args[0] === "extract") {
      builds++;
      assert(args.includes("--code-only"));
      assert(args.includes("--no-cluster"));
      const files = selectInputs(index);
      for (const { path } of files)
        assert.match(readFileSync(join(args[1], path), "utf8"), /export const/);
      const nodes = files.map(({ path }) => ({
        source_file: path,
        _origin: invalid ? "semantic" : "ast",
      }));
      const dir = join(args[1], "graphify-out");
      mkdirSync(dir);
      writeFileSync(
        join(dir, "graph.json"),
        JSON.stringify({ nodes, edges: [] }),
      );
      return;
    }
    assert.deepEqual(args, [
      "query",
      "value",
      "--graph",
      join(output, "conecta.json"),
    ]);
    queries++;
  };
  const ask = () => graph({ query: "value", output, run });
  ask();
  ask();
  assert.equal(builds, 1);
  index = entry("scripts/title.mjs", "b");
  ask();
  index += entry("packages/core/src/new.ts");
  ask();
  index = entry("scripts/title.mjs");
  ask();
  assert.equal(builds, 4);
  writeFileSync(join(output, "conecta.json"), "{");
  ask();
  assert.equal(builds, 5);
  invalid = true;
  index = entry("scripts/changed.mjs");
  assert.throws(ask, /provenance/i);
  assert.equal(queries, 6);
  assert.deepEqual(readdirSync(output), ["conecta.json"]);
});
