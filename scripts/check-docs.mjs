import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const readmes = ["README.md", "README.es.md"];
const files = execFileSync(
  "git",
  ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
  { encoding: "utf8" },
).split("\0");
for (const file of files.filter((f) => f.endsWith(".md") && existsSync(f))) {
  const content = readFileSync(file, "utf8");
  if (readmes.includes(file))
    assert(
      content.includes("](" + readmes.find((other) => other !== file) + ")"),
      file + " lacks language link",
    );
  for (const [, link] of content.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:|#)/.test(link)) continue;
    assert(
      existsSync(resolve(dirname(file), link.split("#")[0])),
      file + " broken link " + link,
    );
  }
}
if (process.env.BASE_SHA) {
  const changes = execFileSync(
    "git",
    ["diff", "--name-only", process.env.BASE_SHA + "...HEAD"],
    { encoding: "utf8" },
  ).split("\n");
  assert.notEqual(
    readmes.filter((f) => changes.includes(f)).length,
    1,
    "Update both READMEs together",
  );
}
