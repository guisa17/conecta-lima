# Metropolitano source audit

[Issue #2](https://github.com/guisa17/conecta-lima/issues/2) · Retrieved 2026-12-12 in Lima.

**Historical record.** On 2026-12-27 the maintainer decided to publish the derived data in [data/metropolitano](../data/metropolitano/README.md). The findings below still apply.

**Keep the original files internal.** The ATU downloads describe infrastructure. Dated notices support a historical comparison of Expreso 1, but the evidence does not establish current boarding points or a calendar for reliable two-way trips.

## What the geovisor delivers

All three **Descargar SIT PMU** options returned HTTP 200 on both HEAD and GET. Each covers the wider planned network, including future projects. Filtering `nombre` for `Metropolitano` finds two base-scenario corridors in each export. They cover Chorrillos–Independencia (fid 83) and the northern extension to Carabayllo (fid 84).

| Resource                          | Observed contents                                                                                                                                              |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GeoJSON                           | 106 MultiLineString features. Declared EPSG:32718 (UTM 18S, metres). Reproject before treating coordinates as longitude and latitude.                          |
| KML                               | 106 placemarks containing lines. The two corridor names and IDs match the GeoJSON.                                                                             |
| Shapefile ZIP                     | PolyLine, 106 index entries and 106 DBF records. The projection matches the GeoJSON.                                                                           |
| Separate **SIT Actual** map layer | 47 MultiLineString features in CRS84. All three trunk features (fid 45–47) have null `ruta` and `sentido`. The manual describes the exclusive busway on p. 11. |

None identifies Expreso 1 stops, boarding platforms, stop order, trips or calendars. A vertex can mark a bend. Neither vertex order nor the number of lines establishes passenger direction. The viewer's January 2026 freshness claim covers concession routes and gives no effective date for individual services.

## Expreso 1 in both directions

The December and January ATU notices below describe these historical service windows in Lima time. December gives weekday and Saturday hours. January repeats Saturday hours and adds Sunday. No end date is stated.

| Direction                   | Monday–Friday | Saturday    | Sunday      | Comparison with WikiRoutes directional tables |
| --------------------------- | ------------- | ----------- | ----------- | --------------------------------------------- |
| Matellini → Central (north) | 05:00–21:00   | 06:00–21:00 | 06:00–21:00 | Weekdays and Saturday agree. No Sunday row.   |
| Central → Matellini (south) | 05:30–21:00   | 06:30–21:00 | 06:30–21:00 | All three agree.                              |

- **Southbound.** All ten names including endpoints in January's list align in order with WikiRoutes after matching Estación Central to Central. December adds Terán and Estadio Unión both ways but leaves 28 de Julio unqualified. January specifies southbound only, consistent with WikiRoutes between Angamos and Balta.
- **Northbound.** January gives one shared list. Reading it back toward Central without 28 de Julio yields a nine-stop hypothesis. Eight positions match WikiRoutes. Between Angamos and Javier Prado, ATU names Canaval y Moreyra while WikiRoutes names Andrés Reyes. Municipalidad Metropolitana de Lima (MML) documented northbound Expreso 1 boarding at Andrés Reyes and a passage to Canaval y Moreyra in 2020. A shared station label may explain the difference. Verify the platform before treating the names as interchangeable.
- **Calendar limits.** January's footer says 2024-12-07 despite the 2025-01-07 publication date and relative weekend wording. The July 2026 holiday notice gives 06:00–21:00 for Expreso 1 without separating directions. Do not assign that start to both terminals. In the downloaded WikiRoutes page, the FAQ gives 06:30 on Sunday without a direction. It cannot confirm the northbound start. The five-minute interval in its tables lacks ATU confirmation. Exact departures, exceptions beyond those dates and current service remain unknown.

## Source register and reuse

All links in the table returned HTTP 200 after following redirects. The publisher is Autoridad de Transporte Urbano para Lima y Callao (ATU) except for the MML notice and the community-maintained WikiRoutes page. Dates below describe the source, separate from the retrieval date above.

**Reuse remains unverified.** No explicit redistribution grant was found in the reviewed ATU or MML materials. The viewer code credits SIGT and the ZIP's QGIS metadata supplies no license. WikiRoutes reserves all rights. Keep downloaded files, maps and originals out of Git. Publish only reviewed derived data and record the applicable permission, attribution and redistribution conditions for each input.

| Source and format                                                                                                                                                                            | Coverage and dates                                                                                                                 | SHA-256 of downloaded bytes                                        |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| [Viewer HTML](https://geovisor.atumovilidad.pe/)                                                                                                                                             | Concession routes updated through January 2026. Exact day unknown.                                                                 | `c73b3727e87ad765dd0eb5e525ec3665f0d6f1cf65f57a46a0cc8fef8c55110f` |
| [Viewer JavaScript](https://geovisor.atumovilidad.pe/index.js?v=2)                                                                                                                           | Download paths and layer configuration. Undated.                                                                                   | `5e5f8b071fc7d74b9a34ca97decbe30ad00ced6ebcedb2c981b6ad3a89160b6f` |
| [Manual PDF](https://geovisor.atumovilidad.pe/pdf/manual.pdf)                                                                                                                                | 2026 base year (p. 5), operating layers (pp. 10–11), exports (p. 21). Created 2026-08-13 per PDF metadata. Effective date unknown. | `47d1181413a98d434d1bd656701d6812f146da6817837a3ada57ad8f1dd02f6e` |
| [PMU GeoJSON](https://geovisor.atumovilidad.pe/files/sit_pmu.geojson)                                                                                                                        | Planning corridors across four horizons. Exact validity unknown.                                                                   | `d3fde110854a07099eceb54f24fcd34c73c3fdd6c24c4460a82f719069274f09` |
| [PMU KML](https://geovisor.atumovilidad.pe/files/sit_pmu.kml)                                                                                                                                | Same planning scope. Exact validity unknown.                                                                                       | `d99a77c6534a458b238e0afcc78d6d3e025e577e6c51de069345af1cdb4f5a59` |
| [PMU Shapefile ZIP](https://geovisor.atumovilidad.pe/files/sit_pmu.zip)                                                                                                                      | Same planning scope. Exact validity unknown.                                                                                       | `0e525a36859a19d866049f44301c54d44478a02b9d84dd374fbf8ed3060933d5` |
| [SIT Actual GeoJSON](https://geovisor.atumovilidad.pe/data/sit_actual.geojson)                                                                                                               | Operating network layer. January 2026 viewer claim only.                                                                           | `63454e39be77b97b29df621ba4ba70bb38a0534d45a2f71b10c2e59499528241` |
| [December HTML](https://www.gob.pe/institucion/atu/noticias/1080365-el-expreso-1-del-metropolitano-ampliara-su-horario-de-servicio-y-tendra-nuevas-paradas-a-partir-de-este-28-de-diciembre) | Published 2024-12-24. Expreso 1 changes from 2024-12-28.                                                                           | `f6bc1e51665862730342ac3a1db8361badd2a8a441a6bc871802a5d59fed7e8e` |
| [January HTML](https://www.gob.pe/institucion/atu/noticias/1087204-atu-el-servicio-expreso-1-del-metropolitano-tambien-funcionara-los-domingos)                                              | Published 2025-01-07. Weekend service and stops. Sunday start date uncertain.                                                      | `605eaef3f4a4deb1f628808e4a5464879d708824733aef766138467f75a8d8cd` |
| [Holiday HTML](https://www.gob.pe/institucion/atu/noticias/1423019-atu-conoce-los-horarios-de-los-servicios-de-transporte-publico-durante-el-feriado-de-fiestas-patrias)                     | Published 2026-07-27. Special hours for 2026-07-28 and 2026-07-29 only.                                                            | `80c85d6ec73903d2f1ba3d39d21d6c949a36b1b4931ca7b1ea689ed41c531449` |
| [MML HTML](https://www.gob.pe/institucion/munilima/noticias/575407-alcalde-jorge-munoz-entrego-a-la-ciudad-la-nueva-estacion-andres-reyes-del-metropolitano)                                 | Published 2020-02-21. Andrés Reyes handover. Exact start of boarding unknown.                                                      | `621385144197f06b47c40e74325484be135a86a6085cfbbaa99cf7146a49280e` |
| [WikiRoutes HTML](https://wikiroutes.info/es/lima?routes=50091)                                                                                                                              | EX1 page last edited 2026-01-22. Operating validity unknown.                                                                       | `837a9e55d2b08f80d7de9920b6d19ce03acb5aead18dc0ade8de82ec27e2a6a0` |
| [ATU directory HTML](https://www.gob.pe/atu)                                                                                                                                                 | Public links to Metropolitano and COSAC. No service dates.                                                                         | `6ec18351b3a484acca9ddc60f9a0bbda93e5005e01633c9fc037ff570282f77e` |
| [Metropolitano HTML](https://portal.atu.gob.pe/metropolitano/)                                                                                                                               | Redirect to ATU directory. No service dates.                                                                                       | `fb51b6fbaf02f0a0e35cf7cee34bcfddb9a80cd6a950b21644b57fe61e3257b8` |
| [Datos abiertos-COSAC HTML](https://portal.atu.gob.pe/datos-abiertos/)                                                                                                                       | Redirect to ATU directory. No service dates.                                                                                       | `fb51b6fbaf02f0a0e35cf7cee34bcfddb9a80cd6a950b21644b57fe61e3257b8` |

### Access checks on 2026-12-12

Repeat GET requests for the [map linked by both notices](https://portal.atu.gob.pe/wp-content/uploads/2020/10/expreso-1.jpeg) and the [ATU open data portal](https://sistemas.protransporte.gob.pe/DatosAbiertos) returned HTTP 403. The [national ATU catalog](https://www.datosabiertos.gob.pe/group/autoridad-de-transporte-urbano-para-lima-y-callao-atu) and the [national organization directory](https://www.datosabiertos.gob.pe/organizaciones) returned 418. The requested content was inaccessible from this environment, so there are no dataset checksums for those responses.

The Metropolitano and Datos abiertos-COSAC links in the ATU directory both led back to its home page. Their matching hashes describe the returned HTML. Neither response supplied an alternate map or a downloadable service feed. Whether ATU publishes a current GTFS feed elsewhere remains unknown.

## Verify the vector downloads

Run [the verifier](../scripts/verify_atu.py) from the repository root with Python 3.10+ (standard library only). Use `py -3` on Windows if needed.

```sh
python -B scripts/verify_atu.py
```

The command checks the three PMU exports and SIT Actual in memory. It compares SHA-256 against the register before parsing, checks line counts and corridor IDs in GeoJSON and KML, checks the Shapefile type and SHX/DBF counts, and verifies the three trunk IDs and their null route/direction pairs. Expect four `OK` lines and exit code 0. Missing inputs, changed bytes or count mismatches return a nonzero exit. Investigate changes in source, coverage and rights before updating the baseline.

For an offline replay, put `sit_pmu.geojson`, `sit_pmu.kml`, `sit_pmu.zip` and `sit_actual.geojson` in ignored `data/raw/audit/` and run `python -B scripts/verify_atu.py --from-dir data/raw/audit`. The separate synthetic tests need neither downloads nor a network connection. Run them alongside `pnpm check`.

```sh
python -B -m unittest discover -s test -p "test_verify_atu.py" -v
```

## Review sources and narrow the pilot

1. Check the viewer's splash date and inspect `descargarCapa` and `geojsonBlobLayer` in the linked script for path changes. From the repository root, repeat the following in PowerShell for each table URL with a distinct filename. HTML can change between requests. Compare the dated text as well as hashes when bytes differ.

   ```powershell
   New-Item -ItemType Directory -Force data/raw/audit
   curl.exe -fsSL -w "%{http_code}" https://geovisor.atumovilidad.pe/files/sit_pmu.geojson -o data/raw/audit/sit_pmu.geojson
   Get-FileHash -Algorithm SHA256 data/raw/audit/sit_pmu.geojson
   ```

2. Open the four vector resources in QGIS. Check source CRS and total counts before filtering. Use `"nombre" LIKE '%Metropolitano%'`, inspect the IDs and attributes above and check for point layers or stop tables. Inspect the ZIP's `.qmd` separately for terms and dates.
3. Reconcile each direction independently against the dated notices and WikiRoutes direction tables. Count terminals, compare adjacent stops and check each day type against any dated overrides. Record disagreements before updating a pattern.
4. Start with synthetic weekday tests for Matellini ↔ Balta via Terán and Estadio Unión. The January notice and WikiRoutes agree on these stops and it avoids the disputed boarding point. Exclude transfers, walking, holiday service and live predictions. Before publishing, obtain permitted, dated stop and calendar data with stable IDs, platform locations, stop order, validity bounds and exceptions. Check both directions against current signage and observed trips on a non-holiday weekday. Record date, direction and discrepancies without personal travel histories. Keep unverified trips unavailable.
