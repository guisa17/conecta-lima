# Conecta Lima

[![CI](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) · [Contexto del proyecto](docs/index.md) · [Cómo contribuir](CONTRIBUTING.md)

Proyecto de investigación abierta y planificador de viajes para el transporte público de Lima, empezando por el Metropolitano.

**Explorador móvil · Alfa.** Elige un servicio, cambia de sentido o compara la duración estimada de viajes directos o con un transbordo entre estaciones o puntos de la [red peatonal](docs/walking.md). Abre el itinerario para revisar las caminatas antes y después del viaje en bus. Usa [datos reales por confirmar](data/metropolitano/README.md) tomados de las fichas de la ATU y de OpenStreetMap. Las líneas conectan las paradas en orden y solo aproximan el recorrido. Consulta la [auditoría de fuentes](docs/metropolitano-audit.md) y el [modelo de datos](docs/service-patterns.md).

<p>
  <img src="docs/explorer.png" width="265" alt="Mapa de la demo" />
  <img src="docs/stops.png" width="265" alt="Paradas en modo oscuro" />
</p>

El primer piloto permitirá elegir dos puntos, comparar tramos a pie y servicios del Metropolitano, y consultar el sentido, los transbordos y la fecha de actualización de los datos.

La investigación estudiará las colas y los flujos de pasajeros, simulará la demanda de viajes y comparará cambios operativos con inversiones en infraestructura propuestas. Se distinguirán las observaciones, las estimaciones y las simulaciones.

## Desarrollo local

Node.js 24 + pnpm 11.1.3

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm dev
```

La compilación estándar usa los datos publicados. `pnpm build:synthetic` usa una muestra ficticia. Con Chrome instalado, ejecuta cualquiera de las dos y luego `pnpm --filter @conecta/web test:ui`. La versión compilada guarda la interfaz y los datos locales tras la primera carga en HTTPS o localhost. El mapa detallado requiere conexión.

Código bajo [MIT](LICENSE). Los datos derivados de OpenStreetMap están bajo [ODbL](data/metropolitano/osm/LICENSE.md). Los demás datos de terceros conservan sus condiciones de uso.

## Cómo citar

Si usas Conecta Lima en una investigación, cita a Guillermo Salcedo, _Conecta Lima_, e incluye el commit o la versión que usaste. Usa [CITATION.cff](CITATION.cff) para exportar una cita. Conecta Lima es un proyecto independiente sin afiliación con la ATU.
