# Versioned Metropolitano service patterns

The [synthetic fixture](../data/fixtures/service-patterns.synthetic.json) exercises the M1 data contract offline. Its station names, platforms, dates and schedules are fictional. The [real dataset](../data/metropolitano/README.md) uses the same contract and is unverified. Boarding point identities, calendar evidence and reuse terms remain open in the [source audit](metropolitano-audit.md).

## Version 1 contract

| Field or record         | Meaning                                                                                                                                                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schemaVersion`         | Integer contract version. The validator supports version 1 and rejects unknown versions and fields.                                                                                                                                                                 |
| `revision`              | Immutable dataset release ID. Issue a new revision whenever content, provenance or validity changes.                                                                                                                                                                |
| `kind`                  | `synthetic` for demonstrations or `observed` for evidence-backed datasets.                                                                                                                                                                                          |
| `timeZone`, `validity`  | `America/Lima` and inclusive `from` / `through` dates in `YYYY-MM-DD` format.                                                                                                                                                                                       |
| `sources`               | Each source has an ID, title, locator and recording date. Evidence is `synthetic` for a synthetic dataset, or `verified` / `unverified` for an observed dataset. Verification is a maintainer assertion. Check provenance and data reuse terms before assigning it. |
| `stations`, `platforms` | Stations group boarding locations. Each platform has a station reference and an identity marked `resolved` or `unresolved`. Keep separate IDs for uncertain candidate platforms.                                                                                    |
| `services`, `patterns`  | One named service may have multiple patterns. Each pattern references a service and a calendar, gives a northbound or southbound direction, and lists its boarding platform IDs in travel order.                                                                    |
| `calendars`             | The `week` map uses `mon` through `sun`. Each entry has a day status and windows. The `exceptions` map overrides the entire day for a specified date and carries its own source IDs.                                                                                |

IDs are lowercase ASCII letters and digits with optional hyphen-separated groups. IDs are unique within each record type. Keep the ID of the same entity across revisions, regardless of its name or position in a JSON array. Retire IDs when their entity changes. Stations, platforms, services, patterns, calendars and individual exceptions carry one or more `sourceIds`.

An ordered pattern contains at least two boarding platforms and visits each station at most once. Express patterns omit skipped platforms. The validator checks references and sequence structure. The source remains the authority for actual stop order. Geometry belongs in a separate future artifact with its own provenance.

Each day has status `scheduled`, `unavailable` or `unknown`. Windows use Lima wall-clock `HH:mm`, include the start and exclude the end. `24:00` is allowed as an end. Scheduled days require ordered, nonoverlapping, same-day windows. Other days have empty windows. A missing weekday, a date outside validity, an unresolved boarding identity, an unknown pattern or insufficient evidence resolves to `unknown` with empty windows. An exception always takes precedence over the weekly rule, including when its evidence is unverified. A scheduled synthetic day resolves to `simulated`. An observed scheduled day resolves to `confirmed` only when every source for the pattern, service, boarding platforms, their stations, the calendar and any applicable exception is verified.

V1 favors a small, strict JSON contract with no runtime dependencies. One coverage interval per dataset and whole-day exceptions make gaps explicit. Separate revisions can express successive validity periods. Loops, overnight windows, trips, headways, and geometry need a later contract. If a structural or semantic change requires a different reader, increment `schemaVersion`, document migration and test it before releasing the next version.

## What the app uses

`prepare.mjs` copies the validity interval, the weekly calendar and the dated exceptions into the app. [calendar.ts](../apps/web/calendar.ts) resolves the current Lima date with the same precedence as the contract, and a test compares both across the fixture. The app does not evaluate evidence, so it never presents a schedule as confirmed. [departure.ts](../apps/web/departure.ts) applies the calendar at the estimated boarding time of each bus. Outside validity it uses the weekly hours as a labeled reference.

## Worked example

The fictional Demo Express boards at **Demo South → Demo Mid → Demo North** northbound. The northbound local pattern also serves **Demo Local** between Demo South and Demo Mid. Southbound express serves **Demo North → Demo One Way → Demo Mid → Demo South**. The two candidate bays for Demo Connection have distinct unresolved IDs and neither is in a service pattern.

On Tuesday 2026-12-15, the simulator resolves northbound to 07:00–11:00 and southbound to 07:30–11:30. On Wednesday 2026-12-16, the exception makes the northbound pattern unavailable and southbound keeps its regular window. Saturday 2026-12-19 is unknown. The corresponding results can be reproduced from the repository root without network access.

```sh
pnpm validate:service-patterns
node --test test/service-patterns.test.mjs
pnpm check
```

To validate a different file or inspect the worked dates directly:

```sh
node scripts/validate-service-patterns.mjs data/fixtures/service-patterns.synthetic.json
node --input-type=module -e '
import { readFileSync } from "node:fs";
import { resolveServiceDay } from "./scripts/service-patterns.mjs";

const dataset = JSON.parse(readFileSync("data/fixtures/service-patterns.synthetic.json", "utf8"));
for (const date of ["2026-12-15", "2026-12-16", "2026-12-19"]) {
  console.log(date, resolveServiceDay(dataset, "express-northbound", date));
}'
```
