[![Last Train Home · Lisboa and Porto. A night train crossing the river.](docs/cover.png)](https://last-train-home-pt.vercel.app/)

**[Open Lisbon](https://last-train-home-pt.vercel.app/#r=0&lang=en)** · **[Open Porto](https://last-train-home-pt.vercel.app/#r=1&lang=en)** · [Português](docs/README.pt-PT.md) · [How it works](docs/method.md) · [Data sources](docs/method.md#attribution)

# Who can still get home after the encore?

Last Train Home maps the neighbourhoods you can reach by public transport after a night out in Lisbon or Porto. Pick a venue, set the time you expect to walk out, then move the clock forward to see where the last connections disappear.

## One night at MEO Arena

On the night of **29 December 2026**, a 90-minute journey from MEO Arena could reach areas home to an estimated **1.61 million residents** at 23:30. By 01:00, that figure had fallen to **321,000**.

![Three maps of Lisbon. Estimated residents within reach fall from 1,607,322 at 23:30 to 1,118,488 at 00:15 and 321,381 at 01:00.](docs/coverage.png)

<sub>Gold marks MEO Arena. Blue shows reachable residential points. Totals cover the whole metropolitan area, including places beyond the map. © OpenStreetMap contributors · Eurostat 2021 · [Sources](docs/method.md#attribution)</sub>

**What if one train left ten minutes later?** Leaving the arena at 01:00, the walk to Oriente takes just under ten minutes in the model. The 01:08 train to Sintra is already gone. Moving that train to 01:18 puts an estimated **463,000 more residents** within reach.

This simulation measures access to residential areas. Actual passenger numbers and the feasibility of changing the timetable are separate questions. [Reproduce the calculation](docs/method.md#meo-arena).

## Explore the map

Choose one of [20 venues](public/venues.js), search for a street or stop, or tap the map. Journeys are calculated on your device.

| Question | Where to look |
| --- | --- |
| Can I stay another five minutes? | Amber points show where a later start costs you a connection. Select a destination to inspect the walk and transfers. |
| When should the show finish? | **Event finish times** compares five-minute intervals and allows time to leave the venue. |
| Which areas lose their last service first? | **Last connections** groups residential points by municipality and latest departure time. |
| What would an extra bus change? | **Test a timetable change** moves, duplicates or cancels one trip. Export the results as CSV or GeoJSON. |

> **Partial network, scheduled services only.** Metro de Lisboa, Metro do Porto and Transtejo Soflusa are missing. Grey means the model found no qualifying journey with the data available. Check the operator before travelling. [Coverage and limits](docs/method.md#coverage)

<details>
<summary>See the phone and desktop layouts</summary>

<p align="center">
  <img src="docs/lisboa.png" width="22%" alt="MEO Arena in Lisbon on a phone, in Portuguese">
  <img src="docs/porto.png" width="75%" alt="Super Bock Arena in Porto on desktop, in English">
</p>
</details>

## Run locally

Serve the bundled maps and timetables with Python 3. No API key, database or package installation is required.

```sh
git clone https://github.com/PedroMariaSousa8/last-train-home.git
cd last-train-home
python3 -m http.server 8080 --directory public
```

Open [localhost:8080](http://localhost:8080). Run `node --test` with Node.js 22 or later to check the regional data and routing engine.

[![Routing tests](https://github.com/PedroMariaSousa8/last-train-home/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/PedroMariaSousa8/last-train-home/actions/workflows/test.yml)
[![Refresh regional networks](https://github.com/PedroMariaSousa8/last-train-home/actions/workflows/refresh.yml/badge.svg?branch=main)](https://github.com/PedroMariaSousa8/last-train-home/actions/workflows/refresh.yml)

[Routing engine](public/engine.js) · [Data pipeline](docs/method.md#rebuild) · [Contributing](CONTRIBUTING.md) · [Changes](CHANGELOG.md) · [Privacy](https://last-train-home-pt.vercel.app/privacy.html)

Original code is [MIT licensed](LICENSE). [Separate terms](docs/method.md#attribution) apply to timetables, maps, census data and third-party assets.
