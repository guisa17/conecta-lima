# Conecta Lima

[![CI](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[Español](README.es.md) · [Project context](docs/index.md) · [Contributing](CONTRIBUTING.md)

An open research project and journey planner for Lima’s public transport, starting with the Metropolitano.

**[Open the app](https://guisa17.github.io/conecta-lima/)** · Independent pilot, not an official ATU service. Hours and entrances are still to be confirmed.

**Mobile explorer · Alpha.** Pick two stations on the map or in the list, search an address or place of Lima offline, or see the stations near you with their walking time. Then compare direct and one-transfer trips with estimated durations, including [walks on mapped paths and streets](docs/walking.md). **Servicios** lists every service with its hours and shows which ones run now by the published schedule. Open the itinerary to inspect the walks before and after the bus ride. It uses [real but unconfirmed data](data/metropolitano/README.md) read from ATU service cards and OpenStreetMap. Lines follow the bus lanes mapped in OpenStreetMap and may differ from the actual path. See the [source audit](docs/metropolitano-audit.md) and [data model](docs/service-patterns.md).

<p>
  <img src="docs/explorer.png" width="265" alt="Network map to choose two stations" />
  <img src="docs/planner.png" width="265" alt="Trip options in dark mode" />
</p>

To install it, open the link on your phone. In Chrome on Android, use the menu and **Install app** or **Add to Home screen**. In Safari on iPhone, use **Share** and **Add to Home Screen**. After the first load it also works offline. Your location is read only when you tap the button, and the app neither stores nor sends it.

Walks start from the closest station. Any point of Lima works on the map. If its station is too far to walk, the app shows that stretch apart and leaves it out of the time. The app marks streets without a mapped sidewalk and addresses placed between known numbers. The [field check](docs/field-check.md) is pending.

The research track will study queues and passenger flows, simulate travel demand and compare operational changes with proposed infrastructure investments. Observations, estimates and simulations will be labeled separately.

## Local development

Node.js 24 + pnpm 11.1.3

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm dev
```

The default build uses the published data. `pnpm build:synthetic` uses a fictional fixture. With Chrome installed, run either build followed by `pnpm --filter @conecta/web test:ui`. The production build caches the interface and local data after the first load on HTTPS or localhost. Detailed basemap tiles require a connection. See [release and rollback](docs/release.md).

Code is licensed under [MIT](LICENSE). Data derived from OpenStreetMap is under [ODbL](data/metropolitano/osm/LICENSE.md). Other third-party data retains its own terms.

## How to cite

If you use Conecta Lima in research, please cite Guillermo Salcedo, _Conecta Lima_, and include the commit or release you used. Use [CITATION.cff](CITATION.cff) to export a citation. Conecta Lima is an independent project with no affiliation to ATU.
