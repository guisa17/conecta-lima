# Claude Code notes

@AGENTS.md

AGENTS.md holds the shared rules for every agent. This file adds only what is specific to Claude Code.

## Checks

CI runs these commands and tests both datasets. `pnpm check` alone skips type checking, the Python tests and the UI tests.

```sh
pnpm check
python3 -B -m unittest discover -s test -p "test_*.py"
pnpm build:synthetic
pnpm --filter @conecta/web exec playwright test --trace off
pnpm build
node scripts/check-journeys.mjs
pnpm --filter @conecta/web exec playwright test --trace off
```

`pnpm build` type checks and must run before the UI tests, which serve `dist`. These tests run headless.

## Where things live

- `apps/web/journey.ts` plans trips. `network.ts` holds types and direct rides, `timing.ts` estimates and calendar overlap, `walking.ts` snapping and walking paths.
- `apps/web/main.tsx`, `MapView.tsx`, `PointPicker.tsx` and `useSheet.ts` are the interface.
- `apps/web/prepare.mjs` turns a dataset into `public/network.json`. The app sees only what this script copies.
- `scripts/service-patterns.mjs` validates the data contract. `scripts/station_access.py` and `scripts/walking.py` derive walking data from local OSM extracts.

## Cloud sessions

- The default Node may be 22. The project needs 24. Run `export PATH=/opt/node24/bin:$PATH` if that directory exists.
- `gh pr` and `gh issue` use GraphQL, which is refused there. Use `gh api repos/guisa17/conecta-lima/...`.
- `data/raw/` holds the original extracts and exists only on the maintainer's computer. The app builds without it from `data/metropolitano/`.

`.codex/` and `.agents/` configure Codex. Claude Code does not load them.
