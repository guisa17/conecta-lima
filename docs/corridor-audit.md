# Matellini ↔ Balta alignment

[Issue #14](https://github.com/guisa17/conecta-lima/issues/14) · Offline comparison on 2026-12-13, Lima.

Seven provisional pins project within about 2–7 m of one shared trunk axis. The distance along that axis between the terminal projections is about 4.73 km. All six through patterns progress in the expected direction. These estimates support a schematic alignment only. Separate bus lanes, exact platform positions, current operations and street access remain unverified.

## Directional evidence

| ATU QR cards                                                                                                                                                   | Northbound from Matellini | Southbound from Balta | Independence                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------- |
| [Regular C](https://portal.atu.gob.pe/QR/Metropolitano/Servicios/RegularC.php)                                                                                 | 7 ordered pins            | 7 ordered pins        | Shared diagram with a reversed draft return                                                          |
| Expreso 1 [north](https://portal.atu.gob.pe/QR/Metropolitano/Servicios/X1-SN-N.php) and [south](https://portal.atu.gob.pe/QR/Metropolitano/Servicios/X1-M.php) | 4 ordered pins            | 4 ordered pins        | Separate cards agree on the intermediate pair in the [historical comparison](metropolitano-audit.md) |
| [Lechucero](https://portal.atu.gob.pe/QR/Metropolitano/Servicios/Lechucero.php)                                                                                | 3 ordered pins            | 3 ordered pins        | Shared diagram with a reversed draft return                                                          |

Counts include both endpoints. Each pair matches in reverse within this segment. A reversal in the inventory is a hypothesis. The check reads each pattern separately and allows one-way stops. A skipped stop still contributes the intervening bends to the distance.

## Station and access evidence

The local inventory collected on 2026-12-13 uses a named station node at Matellini and a named stop position at Terán. Five other stop positions, including Balta, are candidates matched by order on [Regular C](https://www.openstreetmap.org/relation/9107684). This introduces dependence between pin identification and the order check. Treat all seven as map anchors. A stop position may lie in the busway and a station label may only approximate the center.

The [Matellini stop area](https://www.openstreetmap.org/relation/9108680) includes an internal turnstile. The Balta extract yielded no explicitly linked street entry. The inventory has no confirmed public entrance at any of the seven stations. Coverage of the intermediate stations is incomplete. An empty result says nothing about whether an entrance exists. Only an explicit `public-entrance` record counts as a candidate. Other controls and unknown tags cannot establish walking access.

Before extending coverage, check each direction against dated signage and trips. Verify each street threshold, pedestrian connection, accessible path and platform separately on site. Record source, date, direction and discrepancies without personal travel histories.

## Offline reproduction

Run `node --test test/corridor.test.mjs` with Node 24. The synthetic bend, asymmetric service, coincident control and malformed cases run under `pnpm check` without map downloads.

For the private replay, place the following snapshots in ignored `data/raw/mobile/`. Compare SHA-256 with `Get-FileHash data/raw/mobile/*` in PowerShell. Run `node scripts/audit-corridor.mjs` from the repository root. Keep its per-station table and stop sequences local.

| Input                                | SHA-256 or register                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------ |
| sit_actual.geojson                   | [SIT Actual, retrieved 2026-12-12](metropolitano-audit.md#source-register-and-reuse) |
| service-patterns.observed-draft.json | `34d8446a31841e04f7a627b95bc39fd2920babf1091db4c0b6f973ffc5e33cf3`                   |
| stations.osm.geojson                 | `581b04da73444329073bad455bb55113e5ac1c213c1fe8f0735e77cb7f376dfd`                   |
| entrances.osm.geojson                | `416da74c86dac6a5f19c577755628362f34ce6a55087dfa903c4177d679071f1`                   |

SIT Actual fid 45 spans the segment. Its route and direction fields are null. The other two trunk features lie farther north. Project CRS84 longitude and latitude onto a local plane at the southern pin latitude using a 6,371 km sphere. For each pin, find the nearest point on the finite segments and accumulate distance from the Matellini projection toward Balta, independent of vertex order. The table reports rounded metres and unsigned lateral offsets. This assumes a single unambiguous path. Review branches, loops and parallel tracks separately before applying elsewhere.

The command fails on missing through directions, ambiguous pins, non-strict order or offsets over 25 m. That local review threshold leaves margin above the observed offsets and flags gross mismatches. It is neither an ATU specification nor an accuracy guarantee. Review stop counts and access changes against the table and notes above even after a successful run.

ATU geometry and [QR inventory](https://portal.atu.gob.pe/QR/) redistribution rights remain unverified. The collection day establishes no service validity. Keep the geovisor geometry and the original cards out of Git. The derived patterns and pins are in [data/metropolitano](../data/metropolitano/README.md). Preserve attribution to [© OpenStreetMap contributors under ODbL](https://www.openstreetmap.org/copyright) and keep OSM data separate from MIT code.
