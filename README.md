# Conecta Lima

[![CI](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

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

Code is licensed under [MIT](LICENSE). Third-party data retains its own terms.

## How to cite

If you use Conecta Lima in research, please cite Guillermo Salcedo, _Conecta Lima_, and include the commit or release you used. Use [CITATION.cff](CITATION.cff) to export a citation. Conecta Lima is an independent project with no affiliation to ATU.
