# Conecta Lima

Start with [project context](docs/index.md) and the relevant issue. Check the branch and working tree before editing. Preserve unrelated changes.

## Session ownership and autonomy

- The coordinating session owns cross-PR review and integration. Record the owner, issue, checkout and branch at handoff. Keep one writer per checkout. Never switch another session's branch, move its changes or merge on its behalf.
- Verify the repository root, remote, branch and local changes with `git rev-parse --show-toplevel`, `git remote -v` and `git status -sb`. Read the issue, linked PR, existing decisions and relevant tests. Resume existing work before starting a new branch.
- Prefer Git and GitHub CLI. Keep work moving through recoverable errors. Ask only when a consequential decision, unavailable authorization, cost or genuine blocker requires the maintainer. Never control the desktop or browser without explicit permission.
- An authentication failure in a sandbox is inconclusive. On Windows, the credential store and network may be unavailable there. Retry the scoped read in an authorized environment and verify `gh api user --jq .login` and `gh repo view guisa17/conecta-lima --json viewerPermission`. Never print secrets, change credentials, start a login or change global Git settings as a workaround.
- Keep a permanent review clone on main. Use its docs directory as the Obsidian vault. Do not register temporary worktrees. Refresh the review clone only when clean, on main and with a fast-forward from origin/main. Preserve uncommitted notes. An open PR is visible on its branch until merged.

## Model budget

Use Sol medium for coordination, implementation and review. Start one writer per issue. Select the model and effort explicitly when opening a separate chat. Project settings apply in trusted checkouts and do not change existing chats.

- Prefer direct shell checks and focused diffs. Delegate only on request. Keep at most two independent implementation sessions and one level of delegation.
- Use the read-only lookup profile (Luna high) for bounded inventories and architect (Sol high) for design trade-offs. Verify model availability before assigning work.
- After two unsuccessful approaches, isolate a counterexample. Reserve escalation (Astra high) for one unresolved technical question with explicit maintainer approval. Return to Sol for implementation. Handle permissions and unavailable data operationally.
- For the next five issues, summarize model, retries, CI and observed usage in the handoff. Mark missing measurements unknown. Avoid full logs and duplicate investigations.

## Issue lifecycle

Use the [Conecta Lima board](https://github.com/users/guisa17/projects/3/views/2). Update the issue automatically as part of the task, without waiting for a reminder. Verify each change by reading the issue's project items.

| Status      | Trigger                                                               |
| ----------- | --------------------------------------------------------------------- |
| Backlog     | New work without agreed scope                                         |
| Ready       | Acceptance criteria, dependencies and verification are clear          |
| In Progress | Begin implementation or resume requested changes                      |
| In Review   | Linked PR open, acceptance evidence posted and required CI successful |
| Done        | Merge confirmed, issue closed and main CI successful                  |

Use `gh project item-list 3 --owner guisa17 --format json` and `gh project field-list 3 --owner guisa17 --format json` to resolve current IDs. Match the issue by full repository URL. Add a missing item once. Update its Status with `gh project item-edit` and verify with `gh issue view <number> --repo guisa17/conecta-lima --json state,projectItems`. If blocked, report the failed operation and keep the last verified state.

## Definition of done

Before requesting review:

- Map each acceptance criterion to evidence, a reproducible command or a named gap. Never mark a blocked check as passed.
- Run `pnpm check`, targeted tests and any relevant clean-install or integration checks. Data audits need repeatable verification and offline checks. Keep raw inputs out of Git. For optional tools, test actual queries and distinguish configuration from a verified live integration.
- Review the diff for secrets, private notes, generated files and unrelated changes. Update docs, paired READMEs when affected, decisions and handoff notes.
- Push the scoped branch. Link the issue with `Closes #<number>` in the PR body. Verify the latest head and required checks with `gh pr checks <number> --watch`. Fix failures and recheck after every push.
- Report PR URL, commit SHA, results, remaining risks and board status. For parallel changes, request independent review of the combined result in isolation. Respect delegation limits.

Before merging, obtain explicit maintainer approval for that PR. Recheck the reviewed head, mergeability and CI. Squash with `--match-head-commit`. After merging, verify main CI and issue closure, update the board, refresh the clean review clone and report any outstanding work.

## Engineering conventions

- Use English for engineering artifacts and Spanish for passenger-facing text. Keep official place names intact and update both READMEs together.
- Use short branches, Conventional Commits and squash PRs. The maintainer decides what merges. Never publish credentials, precise travel histories or unlicensed datasets.
- Keep changes small. Establish a failing regression case before fixing a bug. Run `pnpm check` and report any skipped checks.
- Label observations, estimates and simulations separately. Never infer boardings or queues from validations alone. Record sources, dates, licensing and coverage.
- Record consequential decisions in docs/adr. Update the context index when milestones or next steps change. Do not rely on chat history.
- Use one writer per scope. Delegate only on request. An independent reviewer should cite files, reproduction steps and risks. Do not treat generated graphs as evidence.

## Project memory

Use the [vault and handoff guide](docs/context.md) or the [project skill](.agents/skills/conecta-context/SKILL.md) to resume work. Link durable notes from their topic. Keep private notes outside Git. Check the worktree root before editing and preserve concurrent links.

Start with text search. For optional local Graphify navigation, review staged inputs and run the [refresh and query workflow](docs/context.md). Verify hits in source. Keep graphs local to this worktree and leave global tools and hooks unchanged.
