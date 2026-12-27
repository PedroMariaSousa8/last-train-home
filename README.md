# Last Train Home

**[Open the map](https://last-train-home-pt.vercel.app/)**  ·  [Transport data](sources.json)  ·  [Routing engine](public/engine.js)  ·  [Tests](tests/routing.test.js)

A phone-first public transport accessibility simulator for metropolitan Lisbon and Porto. Pick a station or a point on the map, move the clock, then test how a change to one departure would affect the people who could get home.

<p align="center"><img src="docs/lisboa.png" width="23%" alt="Lisbon on a phone"> <img src="docs/porto.png" width="74%" alt="Porto in a desktop browser"></p>

> **Scheduled services only.** Coverage is incomplete. Grey points mean the model found no qualifying journey using the included services. Check operator information before travelling.

[Privacy](https://last-train-home-pt.vercel.app/privacy.html) · [Privacidade](https://last-train-home-pt.vercel.app/privacidade.html) · [Controller checklist](docs/privacy-operations.md)

Journeys are calculated on the device. Choose a starting point manually or allow a single location lookup. Open **Privacy** to clear a journey or download and remove the public offline files. Use the private contact in the notice for personal requests.

## Event venues

Use **Event venues** or **Recintos** to choose from ten starting points per region. The departure search recognises alternative names and festivals, including NOS Alive and Primavera Sound. The routing engine adds an approximate straight-line walk from the venue reference point to the nearest sampled pedestrian node. Check the actual exit and allow extra time to leave the crowd. Map coordinates draw on OpenStreetMap via OpenFreeMap.

## Explore the network

| Tool | What it calculates |
| --- | --- |
| Timeline | Residential reach in ten-minute samples, with an independent calculation at the minute selected |
| Destination | An earliest-arrival itinerary with walking distances, boarding margins and transfers |
| Last connections | The last feasible second for sampled destinations within the visible six hours |
| Timetable change | Gains and losses from moving, duplicating or cancelling one trip |
| Event finish times | Residential coverage every five minutes after allowing for venue exit |
| Export | Municipal totals as CSV, reachable network points as GeoJSON and shareable public-stop links |

## Coverage at launch

| Region | Included | Outside this release |
| --- | --- | --- |
| Lisboa | CP Urbanos, Carris, Carris Metropolitana, Fertagus, MTS | Metro de Lisboa, MobiCascais, Transtejo Soflusa, TCB |
| Porto | CP Urbanos, STCP | Metro do Porto, UNIR |

The initial build uses schedules retrieved on 27 December 2026. STCP supplied dates through 1 January 2027. The date selector covers 30 days, but individual operators can expire earlier. Check **Settings / Data and method** for the selected date and feed hashes. Metro do Porto's retrieved calendar ended in October. Some TCB dates were available, but this release excludes that feed.

## Run locally

Clone the repository and run `npm start` with Python 3 installed. Open [localhost:8080](http://localhost:8080). The static site in `public/` includes its regional indexes, map, fonts and Leaflet. No package installation, API keys or database are needed for serving. Run `node --test` on Node 22 or later to verify the bundled snapshots.

## Method

The compiler expands calendar exceptions into service masks, groups trips by stop sequence, boarding rules and relative timings, and keeps previous-day service for trips after midnight. A Web Worker processes one vehicle per round. At each reachable boarding point it binary-searches the earliest qualifying trip per pattern and relaxes downstream arrivals, then walks to the next boarding point. Timetable changes reorder the affected departures before routing. This is a custom round-based search informed by [Delling, Pajor and Werneck](https://www.microsoft.com/en-us/research/publication/round-based-public-transit-routing/) and the [GTFS Schedule reference](https://gtfs.org/documentation/schedule/reference/).

The 90-minute default includes waiting. Access and egress each allow 800 m at 4.5 km/h. Transfers allow 600 m plus a three-minute margin. These are adjustable assumptions. Walking alone does not count. A blue point is reachable under the chosen assumptions. Amber marks loss after a later start, even if access returns later. Event comparisons maximise estimated population served, without modelling where attendees actually live.

A last departure must occur at the time limit or at a feasible first boarding time less its access walk. The worker scans those candidates backwards and records the first successful result for each cell. The list displays up to 40 large municipality and time groups. It does not imply a whole municipality loses service. Automatic intervention search examines up to 15 recently missed trips at five offsets and ranks their net population change. Operators must check circulation, staffing, costs and infrastructure separately.

### Geography and uncertainty

Each occupied Eurostat 1 km cell is split into 200 m squares with pedestrian network vertices. We assign equal shares to represented squares and choose the vertex closest to each square centre. Representative points are grouped using 2024 GISCO local administrative units for all 35 municipalities. A bounded shortest-path search computes walking distances from each stop. Stops may snap up to 150 m, and taps match a nearby stop or sample within 210 m. The tap-to-point gap is not routed. Paths are bidirectional approximations. Station interiors, temporary barriers, step-free access and all entrance rules are unverified. Connecting lines show stop order rather than vehicle geometry.

The analysis uses Lisbon civil schedule times. Repeated or skipped clock hours during daylight-saving transitions are not resolved. Results can vary with street completeness, the population allocation, operator coverage and journey limits. No live predictions, historical comparison or operator validation are provided. Personal queries run locally. Share links omit the destination. A public origin can still reveal travel intentions.

## Rebuild

Use a clean Python 3.12 environment, Node 22, a C++17 compiler and several GB of temporary storage. Install `requirements.txt`, then run `python scripts/refresh.py` in a disposable checkout. A rebuild retrieves schedules, the Portugal OSM extract, regional map tiles, GISCO boundaries and the census grid. Publish the entire tested public directory together. Never pair a timetable with a walking index from another build.

| File | Role |
| --- | --- |
| [timetable.py](scripts/timetable.py) | Calendar expansion and trip pattern compilation |
| [streets.py](scripts/streets.py) and [paths.cpp](scripts/paths.cpp) | Pedestrian network and bounded shortest paths |
| [access.py](scripts/access.py) | Grid allocation and stop-to-cell links |
| [cartography.py](scripts/cartography.py) | Regional vector basemap |
| [worker.js](public/worker.js) | Scenarios, timeline, last departures and coverage |

## Attribution

The [MIT licence](LICENSE) covers original code only. Operator data remains subject to each publisher's terms. Raw GTFS archives are excluded. Review reuse rights before further distribution. Sources include the [TML catalogue](https://go.tmlmobilidade.pt/hub/docs/coverage) and [Porto Open Data](https://dadosabertos.cm-porto.pt/pt_PT/dataset/horarios-paragens-e-rotas-stcp).

[Eurostat Census grid 2021 V3](https://ec.europa.eu/eurostat/web/gisco/geodata/population-distribution/population-grids). © EuroGeographics for the administrative boundaries, [GISCO](https://ec.europa.eu/eurostat/web/gisco/geodata/administrative-units), non-commercial use. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, via [Geofabrik](https://download.geofabrik.de/europe/portugal.html), [OpenFreeMap](https://openfreemap.org/) and OpenMapTiles. See the [Leaflet licence](public/leaflet-license.txt) and [IBM Plex licence](public/font-license.txt).

## Updates

The [refresh workflow](.github/workflows/refresh.yml) checks the source feeds every six hours and rebuilds the pedestrian network on a weekly cache cycle. A failed validation leaves the existing published files in place. The hosted app checks for a newer pair of region files through a same-origin [update function](api/current.js) that requests only fixed public files. Each pair is checked against its SHA-256 manifest. The bundled snapshot is a fallback if a pair fails verification. The local preview uses the bundled data directly. An expired service mask never repeats into a future day.

The GitHub mark is supplied by [Simple Icons](https://simpleicons.org/) and remains a trademark of GitHub.
