# Contributing to Last Train Home

## Report a journey discrepancy

[Open a journey report](https://github.com/PedroMariaSousa8/last-train-home/issues/new?template=journey.md) with the public stops, region, local departure date and time, settings and operator timetable. For trips after midnight, include the calendar date shown on the clock.

Keep home addresses, live locations and travel history out of public issues. Crop screenshots before uploading. For vulnerabilities, follow the [security policy](SECURITY.md). For personal data requests, use the [private contact](https://last-train-home-pt.vercel.app/privacy.html).

## Work on the code

Serve the [bundled site](README.md#run-locally) with Python 3 and run `node --test` on Node.js 22 or later. Keep changes focused. A routing fix should come with a regression test that fails on the previous behaviour.

| Change | Checks to include |
| --- | --- |
| Routing or timetables | Check boarding margins, transfers and a midnight crossing. Preserve stop order across schedule and walking files. |
| Map or controls | Check Portuguese and English at 360 px, 390 px and desktop widths. Test touch and keyboard navigation. |
| Transport or street data | Document the publisher, licence, date range and gaps. Follow the [rebuild guide](docs/method.md#rebuild) and keep each regional bundle together. |

Use synthetic or clearly licensed fixtures. Keep raw operator archives out of Git. A change to the README comparison should preserve its [archived inputs](docs/method.md#meo-arena) or provide a new reproducible calculation.
