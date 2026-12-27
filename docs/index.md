# Conecta Lima field guide

**Current milestone — M1, mobile Metropolitano pilot.** The [source audit](metropolitano-audit.md) found corridor geometry and historical Expreso 1 notices. Current boarding points and calendar coverage remain unverified. The [mobile planner](walking.md) combines walking to a candidate access, one or two bus rides and walking from the arrival station. It compares approximate durations within each group. Live departures remain out of scope.

**Shipped — the pilot is [online](https://guisa17.github.io/conecta-lima/).** It uses real data by default, filters trips by departure time, searches places offline and installs on a phone. [Release and rollback](release.md) explains how it is published.

**Next step — check the pilot in the field.** Follow the [field check](field-check.md), starting with Matellini ↔ Balta. M1 stays open until the maintainer confirms trips on site. Consult the ATU cards again before relying on the hours, because their validity covers only the last consultation day.

**Open question — confirm street access and boarding points.** The [Matellini ↔ Balta audit](corridor-audit.md) found consistent stop order in both directions on a shared axis. Verify public entrances, directional platforms and service validity in the field before extending coverage. Use the [service pattern contract](service-patterns.md) and the [published data notes](../data/metropolitano/README.md).

## Navigation

- [Milestones and acceptance checks](roadmap.md)
- [Published data, sources and terms](../data/metropolitano/README.md)
- [Release and rollback](release.md)
- [Field check](field-check.md)
- [Repository design](adr/0001-monorepo.md)
- [Context tools and evaluation](context.md)

## Session handoff

Read this page and AGENTS.md. Run `git status -sb` and `git log -5 --oneline`. Inspect the relevant issue and open PR before editing. At a milestone boundary, record what shipped, what remains unknown and the next verifiable action here. Keep transient discussion out of the repository.

See the [pedestrian access review](station-access.md) for provisional coverage across all 44 pilot stations and offline reproduction.
