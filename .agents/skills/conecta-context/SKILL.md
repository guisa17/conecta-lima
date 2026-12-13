---
name: conecta-context
description: Resume or hand off Conecta Lima work through the docs vault, or trace a repository symbol with the optional local Graphify index. Use for project context and dependency navigation.
---

# Conecta Lima context

From the active worktree root, check `git status -sb`, `git log -5 --oneline`, [the field guide](../../../docs/index.md) and the issue or PR. Follow links to the relevant decision or handoff. Read tracked notes directly. Leave private notes, Obsidian settings and other worktrees alone.

- For a handoff, use the [templates and filing guide](../../../docs/context.md). Verify the revision, evidence and next check. Keep the current audit links intact. Record only durable, publishable information.
- For code, start with `git grep -n -F validTitle -- scripts test apps packages`, substituting the requested symbol. If Graphify is requested or relationships are unclear, review `git diff --cached -- scripts test apps packages` for sensitive changes and check the [input boundaries](../../../docs/context.md). Never stage edits just to build a graph.
- With Graphify available, run `pnpm graph validTitle` with the desired symbol. This checks the selected Git index blobs and rebuilds stale output on demand. Check each relevant edge in source and tests. Report paths, lines and any gaps between staged and working files.
- If a file is outside the reviewed roots, the tool is missing or refresh fails, use search and direct inspection. Avoid repository-wide extraction, remote inference and global installs.
