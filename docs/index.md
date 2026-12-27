# Conecta Lima field guide

**Current milestone — M1, mobile Metropolitano pilot.** The [source audit](metropolitano-audit.md) found corridor geometry and historical Expreso 1 notices. Current boarding points and calendar coverage remain unverified. The [mobile planner](walking.md) combines walking to a candidate access, one or two bus rides and walking from the arrival station. It compares approximate durations within each group. Live departures remain out of scope.

**Next step — make trips depend on the travel date.** Add departure time filtering, place search and the public release ([remaining M1 work](roadmap.md)).

**In parallel — confirm street access and boarding points.** The [Matellini ↔ Balta audit](corridor-audit.md) found consistent stop order in both directions on a shared axis. Verify public entrances, directional platforms and service validity in the field before extending coverage. Use the [service pattern contract](service-patterns.md) and the [published data notes](../data/metropolitano/README.md).

## Navigation

- [Milestones and acceptance checks](roadmap.md)
- [Published data, sources and terms](../data/metropolitano/README.md)
- [Release and rollback](release.md)
- [Repository design](adr/0001-monorepo.md)
- [Context tools and evaluation](context.md)

## Session handoff

Read this page and AGENTS.md. Run `git status -sb` and `git log -5 --oneline`. Inspect the relevant issue and open PR before editing. At a milestone boundary, record what shipped, what remains unknown and the next verifiable action here. Keep transient discussion out of the repository.

See the [pedestrian access review](station-access.md) for provisional coverage across all 44 pilot stations and offline reproduction.
