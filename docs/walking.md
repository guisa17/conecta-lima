# Planning a Metropolitano journey

[Issue #20](https://github.com/guisa17/conecta-lima/issues/20) · Choose the origin and the destination on the network map or in the station list, or tap a field to search a station, place or street, use the device location or mark a point on highlighted paths. Where stations nearly touch, the first tap zooms in and the second one chooses. **Cerca de mí** lists the four closest stations. It gives walking minutes only on mapped paths and otherwise labels the straight-line distance. The device position stays on the phone and turns the remote map off. The area selector only centers the map. The planner considers every station connected to the nearest mapped segment within the snap tolerance. It pairs boarding and alighting stations in service order and ranks options by availability at the chosen time, estimated duration, walking distance, changes and bus segments. The line follows the [mapped bus lanes](../data/metropolitano/README.md#bus-lanes). Durations still use the straight distance between stops. The prototype has no live predictions.

Up to three trips with an open service appear first, and the map previews the best one. Trips that differ only in the second bus and take the same time share one option. The itinerary lists the other buses.

Open **Itinerario** and select either walk for a closer view. The entry and exit graphs are independent. A second search follows outgoing arcs from the candidates and the client displays the resulting path in travel order. Swapping endpoints recomputes both walks. A station endpoint omits that walk. Missing coverage never creates a straight-line walk.

## One transfer and travel estimates

[Issue #22](https://github.com/guisa17/conecta-lima/issues/22) · Use two distinct services at a shared station. Reject repeated stops and changes that duplicate a direct ride on either service. Keep the shortest estimated option per ordered pair of patterns and boarding and alighting stations. Platform access and actual departures remain unverified.

## Departure time and shown options

Choose a date and time in Lima, or keep **Ahora**. The planner adds the walk, then checks whether the published window is open at that moment. For the second bus it also adds the longest estimated wait, the ride and the change, so a connection near closing time is not offered. After midnight it uses the next day's calendar. The contract splits night services at midnight, so Lechucero works across both days.

| Result     | Meaning                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------- |
| Open       | A published window covers the estimated boarding time                                       |
| Later      | The first published window of that day starts later. The gap counts in the ranking          |
| No data    | The card does not mention that day, or the date is outside validity and has no weekly hours |
| No service | The date is suspended or the last window has ended                                          |

Outside validity the app uses the published week, labels it as a reference and gives the consultation date. The first list keeps the options that no other option equals or beats on mean estimated time, walking and changes. The rest stays under **Ver más**.

Measured on 2026-12-27 with `node scripts/check-journeys.mjs` over all 1,892 ordered station pairs:

| Search                               | Options, median / p90 / max | Shown first |
| ------------------------------------ | --------------------------- | ----------- |
| Between stations, weekday 08:00      | 9 / 24 / 66                 | 1 / 1 / 1   |
| Between stations, weekday 18:00      | 9 / 24 / 66                 | 1 / 1 / 1   |
| Between stations, Sunday 12:00       | 9 / 24 / 66                 | 1 / 1 / 1   |
| Between sampled paths, weekday 08:00 | 12 / 39 / 171               | 1 / 1 / 3   |

Open **Tiempo estimado** to review the components. Sum distances between consecutive stop coordinates and use 25 km/h for all services, a rounded scenario based on a [historical commercial speed comparison](https://cpsv.upc.edu/ca/shared/tesis/tmbarch16presentacio_jara.pdf#page=16). This approximation can underestimate curves and cannot predict congestion. Add walking time rounded up at 75 m/min, 5–15 minutes per boarding and three minutes per change. The last two values are pilot assumptions without measured headways. The range varies only the wait. It excludes entry queues and internal access delays.

## Walking to a candidate access

[Issue #18](https://github.com/guisa17/conecta-lima/issues/18) · Local pilot review, 2026-12-20.

Select a station and choose **Cómo llegar a pie**. Tap a highlighted segment or pan the map and choose **Usar centro**. The blue dot marks the snapped start. The numbered marker identifies the selected [candidate](station-access.md). **Cambiar inicio** resets the origin. With incomplete coverage, the pilot offers an external Google Maps link to the currently selected candidate. That link passes only its destination. Map tiles can require a network connection. The cached graph and routing calculation work locally with WebGL.

## Coverage

The private replay used the same 21 complete OpenStreetMap XML extracts from 2026-12-13 and 64 provisional access nodes as the [station audit](station-access.md). Geometry © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The derived paths are [published](../data/metropolitano/README.md). Keep the extracts outside Git. The local replay grew from 6,225 to 13,545 station-specific inbound node records across 44 stations. Nodes may appear in multiple station graphs. Terán still has only six inbound nodes. Disconnected sidewalks and missing crossings limit reach. These lengths describe mapped connectivity only.

## Method

- Retain footways, pedestrian ways, steps, paths, living streets, cycleways explicitly tagged for pedestrians and selected street centerlines with sidewalks tagged on both sides. Skip separately mapped sidewalks when considering centerlines. Exclude polygons, barriers, turnstiles and restricted links. Honor pedestrian one-way tags. Require a common OSM node at intersections.
- Use reverse multi-source Dijkstra bounded at 2 km per station. The tree stores longitude, latitude and the next node toward the shortest reachable candidate. A negative value encodes minus one minus the zero-based candidate index. Directed edges allow a start within a segment to use either permitted direction.
- Snap to the closest highlighted segment within 12 m. Display the distance from the snapped point, excluding that offset. Estimate time at 75 m/min without waiting, traffic or elevation. Highlighted paths can contain steps, provisional junctions and street centerlines. Public entry, accessible passage and the boarding platform remain unverified.

## Reproduce

Generate the [station inputs](station-access.md#offline-replay) first. From the repository root with Python 3.10+ and Node 24:

```powershell
py -3 -B -m scripts.walking data/metropolitano/osm (Get-ChildItem data/raw/osm/*.osm).FullName
pnpm --filter @conecta/web build
node scripts/check-journeys.mjs
pnpm --filter @conecta/web test:ui
```

Regenerate both datasets when the source changes. The build checks that destinations match the candidate coordinates.

```sh
python -B -m unittest discover -s test -p "test_*.py"
pnpm check
pnpm build:synthetic
pnpm --filter @conecta/web test:ui
```

These checks use synthetic inputs, including a detour that makes the geographically farther access shorter to walk to, a one-way link, barriers, stale references and disconnected origins.

## Search and device location

- The search runs on the phone over station names and 13,454 OpenStreetMap records: public places, full addresses and named streets. It ignores accents, case and word order. The service worker keeps the list for offline use.
- A street has one entry for each station it passes. A place outline uses its known vertex closest to the walking network.
- A searched place or device location may snap up to 40 m to a mapped path, against 12 m for a tap on the map. The itinerary shows the adjustment.
- Only 4,199 records (31%) lie within 40 m of a mapped path. For the rest the app says that the point is outside walking coverage and offers the three closest stations with the straight-line distance.
- **Usar mi ubicación** asks for the position once per tap. The app keeps it in memory only. While a trip starts or ends there, the map uses the local street outline and requests nothing from the remote map, because those requests would reveal the area.
