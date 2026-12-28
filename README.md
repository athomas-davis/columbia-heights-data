# Columbia Heights Data

A front door to neighborhood data for Columbia Heights: eight topics counted live from Open Data DC, a scorecard, and links to the 311, Clean and Green and Community Safety dashboards. Plain HTML, CSS and JavaScript. There is nothing to build.

## Put it online
1. Copy everything here into a GitHub repository.
2. Settings > Pages > deploy from the main branch.
3. Actions > Daily figures > Run workflow. This saves a copy of every figure each morning so the page opens instantly. Without it the site still works; it asks DC directly, which takes about 12 seconds.

## Change something
| To change | Edit |
|---|---|
| Layer numbers, 311 types counted as cleanup, first year offered | `js/config.js` |
| Topic names, colors, icons, notes, sources | `js/topics.js` |
| Dashboard links, page text | `js/app.js` (`BOARDS`, `home`, `about`) |
| How a figure is counted | `js/data.js` |
| Logo | `img/`. `scripts/logo.js` redraws it |

`node scripts/bundle.js out.html` packs the site into a single file.

## Counting rules
- A record is in the neighborhood if its point is inside, or on the edge of, the ten ANC 1A districts. Crime uses MPD's own ANC label. Business licenses use DC's ANC label. Bike lanes use DDOT's.
- Totals are added up from downloaded records. DC's server can count inside an outline, but it gave three different answers to the same crime question.
- Each year is compared with the same dates a year earlier, up to the newest record posted.
- In January the site stays on the year just ended.
- Tree cover is added up from census blocks, because DC's by-district tree cover table uses the pre-2023 districts.

Typeface: Overpass (Open Font License, in `fonts/`).
