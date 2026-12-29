# Roadmap

These targets depend on evidence and data availability.

| Milestone | Deliverable                | Exit criterion                                                  |
| --------- | -------------------------- | --------------------------------------------------------------- |
| M0        | Engineering foundation     | Clean install, CI and contribution guide                        |
| M1        | Mobile Metropolitano pilot | Hand-checked A to B trips in a published coverage area          |
| M2        | Corridor analysis          | Both directions, missing data and field observations documented |
| M3        | Lima passenger simulation  | Compare against a baseline on held-out days                     |
| M4        | Operations experiments     | Compare schedules at fixed bus-hours with station-level impacts |
| M5        | Infrastructure scenarios   | Compare delayed and planned projects under matched demand       |

## Progress toward M1

| Step                                                             | Status                                                        |
| ---------------------------------------------------------------- | ------------------------------------------------------------- |
| 1. Bootstrap the repository and quality checks                   | Done                                                          |
| 2. Audit data sources, freshness, reuse rights and gaps          | Done. The maintainer approved publication                     |
| 3. Validate versioned service patterns                           | Done, real data included                                      |
| 4. Render directions, stops and express services on a mobile map | Done                                                          |
| 5. Test direct, transfer, reverse, unavailable and disconnected  | Done. Trips follow the date and time in Lima                  |
| 6. Connect walking paths to entrances and show uncertainty       | Done with provisional access points. Field checks are pending |
| 7. Ship a scoped HTTPS pilot with smoke tests and rollback       | Done. Field checks are pending                                |

## Remaining work for M1

- [x] Record the plan and the Claude Code entry point ([PR 25](https://github.com/guisa17/conecta-lima/pull/25)).
- [x] Carry calendar exceptions and dataset validity into the app ([PR 26](https://github.com/guisa17/conecta-lima/pull/26)).
- [x] Align the definition of done with CI and state what Graphify covers.
- [x] Publish reviewed station, service and walking data with sources, dates and licenses, and use it by default.
- [x] Filter direct and transfer trips by departure date and time in Lima ([issue 24](https://github.com/guisa17/conecta-lima/issues/24)).
- [x] Measure how many options the network returns per search and hide those that another option beats on time, walking and changes.
- [x] Add offline place search, opt-in device location and a notice for points outside walking coverage (issue 24).
- [x] Publish the HTTPS pilot with coverage notes, smoke tests and [rollback instructions](release.md).
- [x] Update both READMEs, the guide and the screenshots, and write the [field check](field-check.md).
- [x] Draw services along the mapped bus lanes ([PR 37](https://github.com/guisa17/conecta-lima/pull/37)).
- [x] Start from the network map to choose two stations, and list every service with its hours.
- [x] Redesign the interface around the map, with nearby stations and grouped trip options.
- [x] Plan between addresses, with walks on streets and approximate house numbers.
- [x] Accept any point of Lima on the map and show the long stretch to the station apart.
- [ ] Search addresses and places across Lima, not only near the corridor.
- [ ] Confirm entrances, platforms, directions and service hours in the field, starting with Matellini ↔ Balta. This depends on the maintainer.

## First research question

At fixed bus-hours, can dispatch changes reduce the 90th percentile wait at Central without increasing denied boardings elsewhere? Measure arrivals, lines and passengers left behind. Hold out entire days for validation. Publish assumptions, baselines, input hashes, seed, uncertainty and negative results.
