# Conecta Lima

[![CI](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml) [![Apache 2.0](https://img.shields.io/badge/license-Apache_2.0-blue.svg)](LICENSE)

[Español](README.es.md) · [Project context](docs/index.md) · [Contributing](CONTRIBUTING.md)

An open research project and journey planner for Lima’s public transport, starting with the Metropolitano.

**Status — pilot research.** The [Metropolitano source audit](docs/metropolitano-audit.md) documents gaps in stop and schedule data. The [service pattern validator](docs/service-patterns.md) uses fictional data for offline checks. No live service or validated coverage yet.

The first pilot will let riders choose two points, compare walking connections and Metropolitano services, and check direction, transfers and data freshness.

The research track will study queues and passenger flows, simulate travel demand and compare operational changes with proposed infrastructure investments. Observations, estimates and simulations will be labeled separately.

## Local development

Node.js 24 + pnpm 11.1.3

```sh
pnpm install --frozen-lockfile
pnpm check
```

Code is licensed under [Apache 2.0](LICENSE). Third-party data retains its own terms.
