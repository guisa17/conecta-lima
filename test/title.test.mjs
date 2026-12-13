import test from "node:test";
import assert from "node:assert/strict";
import { validTitle } from "../scripts/title.mjs";
for (const title of [
  "feat(map): show stops",
  "fix!: change schema",
  "docs: add sources",
  "chore(repo): bootstrap project infrastructure",
]) {
  test(title, () => assert.equal(validTitle(title), true));
}
for (const title of [
  "",
  "new feature",
  "feat(): change",
  "foo: update",
  "fix: ",
  "docs: first\nsecond",
  "feat: " + "a".repeat(95),
]) {
  test("reject " + JSON.stringify(title), () =>
    assert.equal(validTitle(title), false),
  );
}
