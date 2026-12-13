# Project context

The versioned [index](index.md), [roadmap](roadmap.md) and [decisions](adr/0001-monorepo.md) carry context across sessions. Git records changes and issues track work. Neither tool below is required for a clean checkout.

## Obsidian now

Open docs as an existing [vault](https://help.obsidian.md/vault). Start at index.md and use the [local graph](https://help.obsidian.md/plugins/graph) to browse related notes. Use relative Markdown links so GitHub can read them too. Keep personal settings and private field notes out of Git. Codex can read the same files directly.

## Graphify experiment later

When the parser, router and map share a schema, compare repository search against a local [Graphify](https://github.com/Graphify-Labs/graphify) code graph. Start with static code parsing only. Semantic document analysis may call a configured model. Exclude raw data, secrets and personal notes.

Use three tasks on one commit. Trace a service field from ingestion to rendering, identify callers affected by a schema change and find tests for reversed trips. Record correct files found, missed dependencies, time, context use and graph build time. Check every inferred edge against source. Adopt only if it improves navigation enough to offset maintenance. Keep generated output untracked.
