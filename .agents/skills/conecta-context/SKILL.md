---
name: conecta-context
description: Resume or hand off Conecta Lima work through the docs vault, or trace a repository symbol with the optional local Graphify index. Use for project context and dependency navigation.
---

# Conecta Lima context

From the active worktree root, check `git status -sb`, `git log -5 --oneline`, [the field guide](../../../docs/index.md) and the issue or PR. Follow links to the relevant decision or handoff. Read tracked notes directly. Leave private notes, Obsidian settings and other worktrees alone.

- For a handoff, use the [templates and filing guide](../../../docs/context.md). Verify the revision, evidence and next check. Keep the current audit links intact. Record only durable, publishable information.
- For code, start with `git grep -n -F validTitle -- scripts test`, substituting the requested symbol. If Graphify is requested or relationships are unclear, check the inputs in `scripts/refresh-graph.mjs` and inspect their staged diff. Never stage edits just to build a graph.
- With Graphify available, run `node scripts/refresh-graph.mjs` and only on success run `graphify query validTitle --graph graphify-out/conecta.json`. Check each relevant edge in source and tests. Report paths, lines and any gaps between staged and working files.
- If a file is outside the list, the tool is missing or refresh fails, use search and direct inspection. Avoid repository-wide extraction, remote inference and global installs.
