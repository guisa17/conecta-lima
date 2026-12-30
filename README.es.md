# Conecta Lima

[![CI](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) · [Contexto del proyecto](docs/index.md) · [Cómo contribuir](CONTRIBUTING.md)

Proyecto de investigación abierta y planificador de viajes para el transporte público de Lima, empezando por el Metropolitano.

**[Abrir la app](https://guisa17.github.io/conecta-lima/)** · Piloto independiente, no oficial de la ATU. Los horarios y accesos están por confirmar.

**Explorador móvil · Alfa.** Elige dos estaciones en el mapa o en la lista, busca una dirección o un lugar de Lima sin conexión, o mira las estaciones cercanas y su tiempo a pie. Luego compara la duración estimada de viajes directos o con un transbordo, con las [caminatas por caminos y calles registrados](docs/walking.md). **Servicios** reúne todos los servicios con su horario e indica cuáles operan ahora según lo publicado. Abre el itinerario para revisar las caminatas antes y después del viaje en bus. Usa [datos reales por confirmar](data/metropolitano/README.md) tomados de las fichas de la ATU y de OpenStreetMap. Las líneas siguen las vías de buses registradas en OpenStreetMap y pueden diferir del recorrido real. Consulta la [auditoría de fuentes](docs/metropolitano-audit.md) y el [modelo de datos](docs/service-patterns.md).

<p>
  <img src="docs/explorer.png" width="265" alt="Mapa de la red para elegir dos estaciones" />
  <img src="docs/planner.png" width="265" alt="Opciones de viaje en modo oscuro" />
</p>

Para instalarla, abre el enlace en tu celular. En Chrome para Android, usa el menú y **Instalar app** o **Agregar a la pantalla principal**. En Safari para iPhone, usa **Compartir** y **Agregar a inicio**. Tras la primera carga también funciona sin conexión. Tu ubicación se lee solo cuando tocas el botón, y la app no la guarda ni la envía.

Las caminatas parten de la estación más cercana. En el mapa sirve cualquier punto de Lima. Si su estación queda lejos para ir a pie, la app muestra ese tramo aparte y no lo suma al tiempo. La app marca las calles sin vereda registrada y las direcciones ubicadas entre números conocidos. La [comprobación en campo](docs/field-check.md) está pendiente.

La investigación estudiará las colas y los flujos de pasajeros, simulará la demanda de viajes y comparará cambios operativos con inversiones en infraestructura propuestas. Se distinguirán las observaciones, las estimaciones y las simulaciones.

## Desarrollo local

Node.js 24 + pnpm 11.1.3

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm dev
```

La compilación estándar usa los datos publicados. `pnpm build:synthetic` usa una muestra ficticia. Con Chrome instalado, ejecuta cualquiera de las dos y luego `pnpm --filter @conecta/web test:ui`. La versión compilada guarda la interfaz y los datos locales tras la primera carga en HTTPS o localhost. El mapa detallado requiere conexión. Consulta cómo [publicar y revertir](docs/release.md).

Código bajo [MIT](LICENSE). Los datos derivados de OpenStreetMap están bajo [ODbL](data/metropolitano/osm/LICENSE.md). Los demás datos de terceros conservan sus condiciones de uso.

## Cómo citar

Si usas Conecta Lima en una investigación, cita a Guillermo Salcedo, _Conecta Lima_, e incluye el commit o la versión que usaste. Usa [CITATION.cff](CITATION.cff) para exportar una cita. Conecta Lima es un proyecto independiente sin afiliación con la ATU.
