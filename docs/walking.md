# Planning a Metropolitano journey

[Issue #20](https://github.com/guisa17/conecta-lima/issues/20) · Choose the origin and the destination on the network map or in the station list, or tap a field to search a station, place or street, use the device location or mark a point on the map. Where stations nearly touch, the first tap zooms in and the second one chooses. **Cerca de mí** lists the four closest stations. It gives walking minutes only along mapped paths and streets and otherwise labels the straight-line distance. The device position stays on the phone and turns the remote map off. A point can be anywhere in Lima. The map opens on the whole city, so the first tap zooms in and the second one chooses. The area selector only centers the map. The planner compares the four closest stations on foot at each end. It pairs boarding and alighting stations in service order and ranks options by availability at the chosen time, estimated duration, walking distance, changes and bus segments. The line follows the [mapped bus lanes](../data/metropolitano/README.md#bus-lanes). Durations still use the straight distance between stops. The prototype has no live predictions.

Up to three trips with an open service appear first, and the map previews the best one. Trips that differ only in the second bus and take the same time share one option. The itinerary lists the other buses.

Open **Itinerario** and select either walk for a closer view. The walk out follows the links in the opposite direction, and swapping the ends recomputes both walks. A station endpoint omits that walk.

## Closest station

The best trip between the closest station at each end leads the list. A trip from another station appears only if it saves at least three minutes, or if the closest one has no open service. Trips that walk as far as the straight distance between both ends are dropped. If none remains within 2 km, the app suggests walking.

A point without a mapped walk keeps the closest station in a straight line. The app shows that distance, says that the total excludes that part and never turns it into minutes. Beyond 1.5 km it also says that the stretch is too long to walk and counts the departure time from the station, because the app has no data on taxis or other buses. If reaching and leaving the stations adds up to at least the straight distance between both ends, the app says that the Metropolitano does not help. More than 45 km from every station it treats the point as outside Lima and offers the three closest stations.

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

Measured on 2026-12-29 with `node scripts/check-journeys.mjs` over all 1,892 ordered station pairs and 500 fixed random pairs of places, of numbered addresses and of points anywhere in a box around the city:

| Search                           | Options, median / p90 / max | Shown first |
| -------------------------------- | --------------------------- | ----------- |
| Between stations, weekday 08:00  | 9 / 24 / 66                 | 1 / 1 / 1   |
| Between stations, weekday 18:00  | 9 / 24 / 66                 | 1 / 1 / 1   |
| Between stations, Sunday 12:00   | 9 / 24 / 66                 | 1 / 1 / 1   |
| Between places, weekday 08:00    | 10 / 26 / 51                | 1 / 2 / 4   |
| Between addresses, weekday 08:00 | 10 / 25 / 56                | 1 / 2 / 3   |
| Anywhere, weekday 08:00          | 5 / 17 / 42                 | 1 / 1 / 3   |

Of the 500 pairs of places, 466 got a trip, one of them with a long stretch apart, and 34 were too close for a bus or shared their station. Of the 500 pairs of addresses, 421 got a trip and 79 were too close or shared their station. With the earlier network of mapped sidewalks alone, about 9% of random place pairs got a trip. Of the 500 pairs of points anywhere, 356 got a trip, 352 of them with a long stretch apart, and for 144 the Metropolitano did not help.

Open **Tiempo estimado** to review the components. Sum distances between consecutive stop coordinates and use 25 km/h for all services, a rounded scenario based on a [historical commercial speed comparison](https://cpsv.upc.edu/ca/shared/tesis/tmbarch16presentacio_jara.pdf#page=16). This approximation can underestimate curves and cannot predict congestion. Add walking time rounded up at 75 m/min, 5–15 minutes per boarding and three minutes per change. The last two values are pilot assumptions without measured headways. The range varies only the wait. It excludes entry queues and internal access delays.

## Walking to a candidate access

[Issue #18](https://github.com/guisa17/conecta-lima/issues/18) · Local pilot review, 2026-12-20.

Select a station and choose **Cómo llegar a pie**. Tap the map or pan it and choose **Usar centro**. The blue dot marks the snapped start. The numbered marker identifies the selected [candidate](station-access.md). **Cambiar inicio** resets the origin. With incomplete coverage, the pilot offers an external Google Maps link to the currently selected candidate. That link passes only its destination. Map tiles can require a network connection. The cached graph and routing calculation work locally with WebGL.

## Coverage

The private replay used the same 21 complete OpenStreetMap XML extracts from 2026-12-13 and 64 provisional access nodes as the [station audit](station-access.md). Geometry © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. The derived paths are [published](../data/metropolitano/README.md). Keep the extracts outside Git. The network has 59,766 nodes and 69,741 links, 37,280 of them on streets without a mapped sidewalk. Disconnected sidewalks and missing crossings limit reach. These lengths describe mapped connectivity only.

## Method

- Retain footways, pedestrian ways, steps, paths, living streets, cycleways explicitly tagged for pedestrians and street centerlines with sidewalks tagged on both sides. Exclude polygons, barriers, turnstiles and restricted links. Honor pedestrian one-way tags. Require a common OSM node at intersections.
- Add other public residential, service, tertiary, secondary and primary streets and mark them. Skip motorways, trunk roads, tunnels, bus lanes, driveways, parking aisles and streets tagged without a sidewalk or with a separate one. A marked street costs 20% more, so a mapped path of similar length wins. The itinerary states the metres on marked streets and the map draws them lighter.
- Keep one network of nodes, links and candidates for all stations. Drop every node that cannot reach a candidate, or be reached from one, within 2 km. The phone searches it from the chosen point with Dijkstra.
- Snap to the closest segment within 60 m. Display the distance from the snapped point and mention offsets of 15 m or more. Estimate time at 75 m/min without waiting, traffic or elevation. Paths can contain steps, provisional junctions and street centerlines. Crossings, public entry, accessible passage and the boarding platform remain unverified.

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

These checks use synthetic inputs, including one-way links, barriers, isolated paths, stale references and points without a mapped path.

## Search and device location

- The search runs on the phone over station names and 16,241 OpenStreetMap records: public places, full addresses and named streets. It ignores accents, case and word order. The service worker keeps the list for offline use.
- A street has one entry for each station it passes. A place outline uses its known vertex closest to the walking network.
- A missing house number is placed between two known numbers of the same street, up to 300 numbers away on each side, if their distance agrees with about 100 numbers per 100 m. Otherwise it takes a neighbour within 60 numbers. The app labels the result as approximate and names the numbers used. It also accepts blocks, such as "Arequipa cuadra 24".
- The same script hides 300 known addresses and places them again. On 2026-12-29 the median error was 18 m, with 62 m at the 90th percentile and 40 addresses without an estimate. Then the app offers the street or the map instead. Streets that share a name across districts can be off by kilometres, so each result shows its closest station.
- **Usar mi ubicación** asks for the position once per tap. The app keeps it in memory only. While a trip starts or ends there, the map uses the local street outline and requests nothing from the remote map, because those requests would reveal the area.
