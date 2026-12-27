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

| Step                                                             | Status                                                                           |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1. Bootstrap the repository and quality checks                   | Done                                                                             |
| 2. Audit data sources, freshness, reuse rights and gaps          | Done. The maintainer approved publication                                        |
| 3. Validate versioned service patterns                           | Done, real data included                                                         |
| 4. Render directions, stops and express services on a mobile map | Done                                                                             |
| 5. Test direct, transfer, reverse, unavailable and disconnected  | Partial. Suspended dates and validity reach the app. Departure times are pending |
| 6. Connect walking paths to entrances and show uncertainty       | Done with provisional access points. Field checks are pending                    |
| 7. Ship a scoped HTTPS pilot with smoke tests and rollback       | Not started. Field checks are pending                                            |

## Remaining work for M1

- [x] Record the plan and the Claude Code entry point ([PR 25](https://github.com/guisa17/conecta-lima/pull/25)).
- [x] Carry calendar exceptions and dataset validity into the app ([PR 26](https://github.com/guisa17/conecta-lima/pull/26)).
- [x] Align the definition of done with CI and state what Graphify covers.
- [x] Publish reviewed station, service and walking data with sources, dates and licenses, and use it by default.
- [ ] Filter direct and transfer trips by departure date and time in Lima ([issue 24](https://github.com/guisa17/conecta-lima/issues/24)).
- [ ] Measure how many options the network returns per search and hide those that another option beats on time, walking and changes.
- [ ] Add offline place search and opt-in device location (issue 24).
- [ ] Publish the HTTPS pilot with coverage notes, smoke tests and rollback instructions.
- [ ] Confirm entrances, platforms, directions and service hours in the field, starting with Matellini ↔ Balta. This depends on the maintainer.

## First research question

At fixed bus-hours, can dispatch changes reduce the 90th percentile wait at Central without increasing denied boardings elsewhere? Measure arrivals, lines and passengers left behind. Hold out entire days for validation. Publish assumptions, baselines, input hashes, seed, uncertainty and negative results.
