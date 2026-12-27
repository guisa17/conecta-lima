# Pedestrian access candidates

[Issue #16](https://github.com/guisa17/conecta-lima/issues/16) · Analyzed 2026-12-20 using local [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) XML extracts collected on 2026-12-13 (ODbL). Keep attribution and ODbL obligations with derived data. The reviewed IDs and the resulting dataset are [published](../data/metropolitano/README.md). Keep the local extracts outside Git.

Selecting a station shows one possible access point at a time, starting with the smallest straight-line offset from the provisional pin. The number cycles through candidates. The compass label describes the point relative to the pin. Google Maps links open the OSM position externally. The app caches the candidates with the network. A schematic fallback retains the text when WebGL is unavailable.

## Coverage and limits

The snapshot yielded 64 distinct candidates for 44 stations. Thirteen have an entrance tag across six stations. The other 51 are inferred pedestrian junctions. Of 23 local XML tiles, two truncated files were excluded. All 44 source pins were found in the remaining 21 tiles. The wider extract covers both ends of Balta and extends the [seven-station audit](corridor-audit.md). These are provisional results from partial mapping. Platform endpoints, internal passages, feeder zones and street thresholds can differ. Verify access restrictions, actual opening, direction of travel, step-free continuity and boarding locations before providing walking instructions.

## Offline replay

Run the synthetic checks with Python 3.10+ and Node 24. The synthetic mobile build uses fictional coordinates and omits outbound map links.

```sh
python -B -m unittest discover -s test -p "test_station_access.py"
pnpm check
pnpm build:synthetic
pnpm --filter @conecta/web test:ui
```

To rebuild the published data, put complete OSM map XML files under ignored `data/raw/osm/`. The station GeoJSON and `access-review.json` are in `data/metropolitano/osm/`. Start with an empty object for automatic detection. Each key is a station ID. Optional integer arrays identify extra stop area relations (`areas`), additional validators (`controls`), excluded validators (`exclude`) or manually reviewed connections (`junctions`, replacing automatic validator inference). The snapshot uses 11 station overrides, including separate directional areas, tunnel entrances at Central, platform junctions at Terán and Las Vegas and a sidewalk connection at Chimpu Ocllo. Two remote controls near the disputed Andrés Reyes connection were excluded.

```powershell
py -3 -B scripts/station_access.py data/metropolitano/osm (Get-ChildItem data/raw/osm/*.osm).FullName
pnpm --filter @conecta/web build
pnpm --filter @conecta/web test:ui
```

The extractor joins a pin's OSM node to its stop area. It prioritizes tagged entrances. Otherwise it examines the nearer endpoint of a turnstile footway within 10 m of the control. A point must connect at least two mapped ways, including a pedestrian way, and lie within 300 m of the pin. These are local screening thresholds. The script filters barriers and explicit restrictions and records node and way IDs in `access.json`. Review every station count, distant points, shared nodes and changes in the XML before using a new snapshot. An empty station list retains ordinary station selection.
