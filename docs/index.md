# Conecta Lima field guide

**Current milestone — engineering foundation.** This repository contains tooling and project decisions. No live service, verified production dataset or route engine exists yet.

**Next issue — audit Metropolitano data.** Start at the [ATU geovisor](https://geovisor.atumovilidad.pe/). Verify actual downloads, service direction, calendar and stop order against a second dated source. Record reuse terms before committing samples. A corridor line alone does not establish which buses stop where.

## Navigation

- [Milestones and acceptance checks](roadmap.md)
- [Repository design](adr/0001-monorepo.md)
- [Context tools and evaluation](context.md)

## Session handoff

Read this page and AGENTS.md. Run `git status -sb` and `git log -5 --oneline`. Inspect the relevant issue and open PR before editing. At a milestone boundary, record what shipped, what remains unknown and the next verifiable action here. Keep transient discussion out of the repository.
