import { pathToFileURL } from "node:url";
export function validTitle(title) {
  return (
    /^(feat|fix|perf|refactor|test|chore|ci|docs|build|style|revert)(\([a-z0-9][a-z0-9./-]*\))?!?: \S[^\r\n]*$/u.test(
      title,
    ) && title.length <= 100
  );
}
if (
  import.meta.url === pathToFileURL(process.argv[1]).href &&
  !validTitle(process.env.PR_TITLE ?? process.argv[2] ?? "")
) {
  console.error(
    "Expected a Conventional Commit title, e.g. feat(map): show bus stops",
  );
  process.exitCode = 1;
}
