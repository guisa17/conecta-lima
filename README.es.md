# Conecta Lima

[English](README.md) · [Contexto del proyecto](docs/index.md) · [Cómo contribuir](CONTRIBUTING.md)

Proyecto de investigación abierta y planificador de viajes para el transporte público de Lima, empezando por el Metropolitano.

**Estado — preparación de la base técnica.** Aún no hay un servicio publicado ni cobertura validada.

El primer piloto permitirá elegir dos puntos, comparar tramos a pie y servicios del Metropolitano, y consultar el sentido, los transbordos y la fecha de actualización de los datos.

La investigación estudiará las colas y los flujos de pasajeros, simulará la demanda de viajes y comparará cambios operativos con inversiones en infraestructura propuestas. Se distinguirán las observaciones, las estimaciones y las simulaciones.

## Desarrollo local

Node.js 24 + pnpm 11.1.3

```sh
pnpm install --frozen-lockfile
pnpm check
```

Código bajo [Apache 2.0](LICENSE). Los datos de terceros conservan sus condiciones de uso.
