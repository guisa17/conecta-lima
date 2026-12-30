# Metropolitano data

These files feed the app. They are independent work, not an official ATU release, and nobody has checked them in the field.

| Folder      | Contents                                                                               | Source and date                                                                                                              | Terms                                          |
| ----------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| [atu](atu/) | 19 services, 35 directional patterns, 44 stations, week hours                          | Facts transcribed from 28 [ATU QR service cards](https://portal.atu.gob.pe/QR/) on 2026-12-13. Consulted again on 2026-12-27 | No reuse terms found. Facts only, no originals |
| [osm](osm/) | Station pins, access candidates, walking paths, bus lanes, street outline, place names | [OpenStreetMap](https://www.openstreetmap.org/copyright) extracts of 2026-12-13. Place names from 2026-12-29                 | [ODbL 1.0](osm/LICENSE.md)                     |

The MIT license of this repository covers neither folder. The maintainer decided on 2026-12-27 to publish these derived data. That decision does not state that ATU grants reuse. The original cards, images and map extracts stay out of Git, and no WikiRoutes content is included.

## ATU schedules

- Every source is `unverified`. A card states service hours, not departures, and gives no start or end date.
- The validity covers only the day of the last consultation. On any other date the app shows the published week, labeled as a reference with the consultation date.
- The page for Expreso 9 from UNI to Benavides prints the hours of the opposite direction. Its southbound calendar is therefore unknown.
- Seven services share one diagram for both directions. Their return order is the reverse of the diagram and needs a field check. So does the northbound boarding point of Canaval y Moreyra.
- Days that a card does not mention are `unknown`, not suspended. Holidays can differ.

[cards.json](atu/cards.json) holds SHA-256 fingerprints of the visible text and route image of each card. To consult the cards again:

```sh
node scripts/check-atu-cards.mjs            # compare only
node scripts/check-atu-cards.mjs --record   # if nothing changed, set the consultation date to today
```

If a card changed, the command stops and lists it. Transcribe it by hand, review the pattern, then update its fingerprint.

## OpenStreetMap files

| File                   | Contents                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `stations.osm.geojson` | One provisional pin per station with its OSM node                                                                                    |
| `access-review.json`   | Manual review used to detect access points                                                                                           |
| `access.json`          | 64 [access candidates](../../docs/station-access.md)                                                                                 |
| `walking.json`         | One [walking network](../../docs/walking.md) within 2 km of the candidates                                                           |
| `busway.json`          | One [line](#bus-lanes) per pair of consecutive stops of each directional pattern                                                     |
| `streets.json`         | Street centerlines for the offline map as `[level, name, coordinates]`                                                               |
| `places.json`          | Public places, addresses and street names of Lima and Callao for the offline search as `[label, detail, district, lon, lat, weight]` |

With the original extracts in ignored `data/raw/osm/`, these commands rebuild `access.json`, `walking.json`, `busway.json` and `streets.json` with the same content:

```sh
python -B scripts/station_access.py data/metropolitano/osm data/raw/osm/*.osm
python -B -m scripts.walking data/metropolitano/osm data/raw/osm/*.osm
python -B -m scripts.busway data/metropolitano/osm data/raw/osm/*.osm
python -B -m scripts.streets data/metropolitano/osm data/raw/osm/*.osm
```

`places.json` comes from the [Overpass API](https://overpass-api.de/), because the extracts cover only the corridor. `--download` fetches the current OpenStreetMap data, about 75 MB, into ignored `data/raw/lima/`. Without it the script reuses the last download.

```sh
python -B -m scripts.places data/metropolitano/osm data/raw/lima --download
```

House numbers are scarce outside the center. For example, Puente Piedra has about 80 and Miraflores about 2,000. Elsewhere the search finds the street, and the map marks the exact point.

### Bus lanes

`busway.json` follows the OpenStreetMap bus route of each service and direction, not the shortest way. The two differ: between Caquetá and Central most express services are mapped through Quilca, while Expreso 10 and Lechucero pass Colmena. The script joins the ways of the route, leaves it only where they do not connect and drops points that move the line less than 2 m.

- Nobody has checked the lines in the field. They show the mapped lane, not a detour or the platform in use.
- The extracts lack the southbound route of Expreso 3. It borrows the lanes of Superexpreso, which links the same terminals.
- One way near Chimpu Ocllo is missing, so about 2 km of Regular B and Expreso 13 southbound use the opposite lane.
- Around terminals and Central the line can end up to about 100 m from the station pin.
