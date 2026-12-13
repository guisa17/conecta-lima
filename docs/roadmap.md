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

## First seven pull requests

1. Bootstrap the repository and quality checks.
2. Audit data sources, freshness, reuse rights and gaps.
3. Validate versioned service patterns with synthetic and permitted fixtures.
4. Render directions, stops and express services on a mobile map and accessible list.
5. Test direct, transfer, reverse, unavailable and disconnected station trips.
6. Connect walking paths to entrances, account for barriers and show uncertainty.
7. Ship a scoped HTTPS pilot with coverage, smoke tests and rollback instructions.

## First research question

At fixed bus-hours, can dispatch changes reduce the 90th percentile wait at Central without increasing denied boardings elsewhere? Measure arrivals, lines and passengers left behind. Hold out entire days for validation. Publish assumptions, baselines, input hashes, seed, uncertainty and negative results.
