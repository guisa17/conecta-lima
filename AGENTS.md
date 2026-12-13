# Conecta Lima

Start with [project context](docs/index.md) and the relevant issue. Check the branch and working tree before editing. Preserve unrelated changes.

- Use English for engineering artifacts and Spanish for passenger-facing text. Keep official place names intact and update both READMEs together.
- Use short branches, Conventional Commits and squash PRs. The maintainer decides what merges. Never publish credentials, precise travel histories or unlicensed datasets.
- Keep changes small. Establish a failing regression case before fixing a bug. Run `pnpm check` and report any skipped checks.
- Label observations, estimates and simulations separately. Never infer boardings or queues from validations alone. Record sources, dates, licensing and coverage.
- Record consequential decisions in docs/adr. Update the context index when milestones or next steps change. Do not rely on chat history.
- Use one writer per scope. Delegate only on request. An independent reviewer should cite files, reproduction steps and risks. Do not treat generated graphs as evidence.

## Project memory

Use the [vault and handoff guide](docs/context.md) or the [project skill](.agents/skills/conecta-context/SKILL.md) to resume work. Link durable notes from their topic. Keep private notes outside Git. Check the worktree root before editing and preserve concurrent links.

Start with text search. For optional local Graphify navigation, review staged inputs and run the [refresh and query workflow](docs/context.md). Verify hits in source. Keep graphs local to this worktree and leave global tools and hooks unchanged.
