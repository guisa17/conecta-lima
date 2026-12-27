# ADR 0002 — Portable notes and disposable code graphs

Status — accepted with [PR 5](https://github.com/guisa17/conecta-lima/pull/5) for [issue 3](https://github.com/guisa17/conecta-lima/issues/3).

## Decision and ownership

Contributors maintain the [field guide](../index.md) and linked Markdown in the same review as the change. The issue owner records evidence and the next verifiable action. Reviewers check provenance, licenses and conclusions. The maintainer accepts decisions through PR review. Git owns revision history and GitHub owns work status.

Use [the vault](../context.md) directly from GitHub, an editor, Obsidian or Codex. Markdown links work across these readers. Avoid dependence on a personal vault, plugins, a hosted knowledge service or chat history.

## Isolation and privacy

Assign one writer per scope and one independent branch and worktree per concurrent task. Check the root and branch before writing. Keep each graph and editor state local. Coordinate shared pages with their owner, preserve concurrent links and recheck them before merge. Never share a generated graph across branches.

Treat every tracked note as public. Keep private field notes outside the repository. Exclude raw inputs, credentials, personal settings, precise trip histories and generated indexes from commits. Check staged content even when ignore rules exist.

## Trade-offs and review

Plain search covers text and unstaged edits. A local syntax graph can expose imports but costs a rebuild, misses runtime relationships and covers only reviewed, staged inputs. Discover regular JavaScript and TypeScript blobs within bounded source roots. Review changes to roots, file types and exclusions for privacy. Refresh on demand when the selected index entries or helper change. This avoids a background process and keeps each worktree independent. Avoid semantic extraction, global hooks and CI dependencies on personal tools.

Keep the graph optional. Revisit its cost and omissions using the [benchmark](../graph-benchmark.md) when a service schema spans multiple packages. Dropping the graph and its helper leaves the Markdown workflow intact.
