# Last Train Home

**[Open the map](https://last-train-home-pt.vercel.app/)**  ·  [Transport data](sources.json)  ·  [Routing engine](public/engine.js)  ·  [Tests](tests/routing.test.js)

A phone-first public transport accessibility simulator for metropolitan Lisbon and Porto. Pick a street, venue, station or point on the map, move the clock, then test how a change to one departure would affect the people who could get home.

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

## Street detail and local buses

Zoom to neighbourhood level to see streets and closer for names, paths, steps and service roads. Both search fields accept street names, with parish and municipality to distinguish duplicates. The map uses an approximate street point from a mapped segment in that parish. Check the pin on long streets. House numbers and door-to-door pedestrian routing are outside the model.

| Region | Integrated bus networks | Other included services |
| --- | --- | --- |
| Lisboa | Carris, Carris Metropolitana, MobiCascais, TCB Barreiro | CP Urbanos, Fertagus, MTS |
| Porto | STCP, UNIR | CP Urbanos |

For 28 December 2026 the added feeds contain 45 MobiCascais, 17 TCB and 282 UNIR line names with trips scheduled that day. Both TCB and UNIR provide data through 31 December in this snapshot. STCP runs through 1 January. Availability varies by date. Check **Settings / Data and method** before travelling. Metro de Lisboa, Transtejo Soflusa and Metro do Porto remain outside this build.

The street packs contain 257,245 Lisbon-area and 298,729 Porto-area OpenStreetMap ways, including unnamed ways, paths and road segments around the region boundaries. They provide 38,727 and 32,147 searchable name and parish combinations respectively. Map coverage depends on OpenStreetMap. Labels are spaced to avoid collisions. The browser retrieves the whole regional detail layer on demand so the server receives no street query or individual tile coordinates.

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
| [detail.py](scripts/detail.py) | Street geometry, regional packs and place index |
| [cartography.py](scripts/cartography.py) | Regional vector basemap |
| [worker.js](public/worker.js) | Scenarios, timeline, last departures and coverage |

## Attribution

The [MIT licence](LICENSE) covers original code only. Operator data remains subject to each publisher's terms. Raw GTFS archives are excluded. Review reuse rights before further distribution. Sources include the [TML catalogue](https://go.tmlmobilidade.pt/hub/docs/coverage) and [Porto Open Data](https://dadosabertos.cm-porto.pt/pt_PT/dataset/horarios-paragens-e-rotas-stcp).

Local bus timetables are derived from [Cascais Próxima](https://dadosabertos.cascais.pt/dataset/gtfs-mobicascais), [TCB](https://backend.tcbarreiro.pt/download-gtfs) and [UNIR](https://www.unirmobilidade.pt/). UNIR uses the [brute maps conversion](https://github.com/bquelhas/brutemaps-data/tree/main/gtfs/unir) of TMP plans via [TML GO Hub](https://go.tmlmobilidade.pt/hub/api/v1/53JAZ/plans), with supplemental AMP data as documented there. The conversion is unofficial. This application derives service masks, groups trips and adds pedestrian connections. See [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

[Eurostat Census grid 2021 V3](https://ec.europa.eu/eurostat/web/gisco/geodata/population-distribution/population-grids). © EuroGeographics for the administrative boundaries, [GISCO](https://ec.europa.eu/eurostat/web/gisco/geodata/administrative-units), non-commercial use. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, via [Geofabrik](https://download.geofabrik.de/europe/portugal.html), [OpenFreeMap](https://openfreemap.org/) and OpenMapTiles. See the [Leaflet licence](public/leaflet-license.txt) and [IBM Plex licence](public/font-license.txt).

## Updates

The [refresh workflow](.github/workflows/refresh.yml) is scheduled every six hours. It requests all integrated feeds, including the three local additions. The weekly geography cache cycle rebuilds pedestrian links, street search, detailed geometry and the overview. Source publishers control when new plans become available. An expired service mask never repeats into a future day.

The compiler generates the checksum manifest before running the test suite. Only a passing run can publish. On load the hosted app checks the same-origin [update function](api/current.js) for a newer release. The timetable and walking index are validated together, as are all three parts of each street layer. A failed check falls back to bundled files. Offline users can refresh the saved public files under **Privacy → Update offline maps and timetables**. Reload to use the new release.

The GitHub mark is supplied by [Simple Icons](https://simpleicons.org/) and remains a trademark of GitHub.
