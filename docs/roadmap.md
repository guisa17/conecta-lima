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

| Step                                                             | Status                                                                                          |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1. Bootstrap the repository and quality checks                   | Done                                                                                            |
| 2. Audit data sources, freshness, reuse rights and gaps          | Done. Reuse rights remain unverified                                                            |
| 3. Validate versioned service patterns                           | Done with synthetic data                                                                        |
| 4. Render directions, stops and express services on a mobile map | Done                                                                                            |
| 5. Test direct, transfer, reverse, unavailable and disconnected  | Partial. The contract resolves unavailable dates, but the app receives only the weekly calendar |
| 6. Connect walking paths to entrances and show uncertainty       | Done with provisional access points. Field checks are pending                                   |
| 7. Ship a scoped HTTPS pilot with smoke tests and rollback       | Not started. Needs reuse clearance and field checks                                             |

## Remaining work for M1

1. Carry calendar exceptions and dataset validity into the app. `prepare.mjs` currently drops both, so a suspended date still shows its weekly hours.
2. Filter direct and transfer trips by departure date and time in Lima, building on step 1 ([issue 24](https://github.com/guisa17/conecta-lima/issues/24)).
3. Measure how many options the pilot network returns per search and hide those that another option beats on time, walking and changes.
4. Add offline place search and opt-in device location (issue 24).
5. Confirm entrances, platforms and service hours in the field, starting with Matellini ↔ Balta.
6. Settle the reuse terms of ATU data, or limit the public pilot to data with clear terms.
7. Publish the HTTPS pilot with coverage notes, smoke tests and rollback instructions.

Steps 1 to 4 can proceed with synthetic data. Steps 5 and 6 depend on the maintainer and gate step 7.

## First research question

At fixed bus-hours, can dispatch changes reduce the 90th percentile wait at Central without increasing denied boardings elsewhere? Measure arrivals, lines and passengers left behind. Hold out entire days for validation. Publish assumptions, baselines, input hashes, seed, uncertainty and negative results.
