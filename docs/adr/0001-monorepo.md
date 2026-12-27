# ADR 0001 — One repository for product and research

Status — accepted with [PR 1](https://github.com/guisa17/conecta-lima/pull/1).

## Context

The map, routing engine and experiments depend on the same definitions of stations, stops, calendars and service patterns. Independent copies could silently diverge.

## Decision

Keep a single repository. Use pnpm workspaces for JavaScript packages. Create packages only when they have consumers. Keep research dependencies separate when Python code arrives. Link experiments to immutable input hashes.

## Alternatives and consequences

Separate repositories simplify independent permissions but require synchronized schema releases. One repository allows atomic schema and fixture changes but will eventually need selective CI. Keep large and restricted inputs outside Git.

## Revisit

Reconsider when access requirements differ or unrelated CI dominates delivery time.
