# Conecta Lima

[![CI](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml/badge.svg?event=pull_request)](https://github.com/guisa17/conecta-lima/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) · [Contexto del proyecto](docs/index.md) · [Cómo contribuir](CONTRIBUTING.md)

Proyecto de investigación abierta y planificador de viajes para el transporte público de Lima, empezando por el Metropolitano.

**Estado — investigación para el piloto.** La [auditoría de fuentes del Metropolitano](docs/metropolitano-audit.md) detalla qué datos faltan sobre paradas y horarios. El [validador de patrones de servicio](docs/service-patterns.md) usa datos ficticios para las pruebas sin conexión. Aún no hay un servicio publicado ni cobertura validada.

El primer piloto permitirá elegir dos puntos, comparar tramos a pie y servicios del Metropolitano, y consultar el sentido, los transbordos y la fecha de actualización de los datos.

La investigación estudiará las colas y los flujos de pasajeros, simulará la demanda de viajes y comparará cambios operativos con inversiones en infraestructura propuestas. Se distinguirán las observaciones, las estimaciones y las simulaciones.

## Desarrollo local

Node.js 24 + pnpm 11.1.3

```sh
pnpm install --frozen-lockfile
pnpm check
```

Código bajo [MIT](LICENSE). Los datos de terceros conservan sus condiciones de uso.

## Cómo citar

Si usas Conecta Lima en una investigación, cita a Guillermo Salcedo, _Conecta Lima_, e incluye el commit o la versión que usaste. Usa [CITATION.cff](CITATION.cff) para exportar una cita. Conecta Lima es un proyecto independiente sin afiliación con la ATU.
