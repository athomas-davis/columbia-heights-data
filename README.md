# Columbia Heights Data

A front door to neighborhood data for Columbia Heights: ten topics, mostly counted live from Open Data DC, a scorecard, and links to the 311, Clean and Green and Public Safety dashboards. Plain HTML, CSS and JavaScript. There is nothing to build.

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
| Overdose and homelessness counts, copied in by hand | `js/config.js` (`overdose`, `homeless`), then update `checked` |
| Who is funded for safety work, copied in by hand | `js/config.js` (`funding`), then update `checked` |
| DC economy page, nearly all of it | Nothing. `scripts/economy-data.js` runs once a day and fills `data/economy.js`. It opens the ward file, the CFO trend report, the CFO revenue letter and the bond ratings when a new one is posted (`scripts/economy-reports.js`). If it cannot read one, the last figures stay, the page says a newer report is out, and the run is marked failed |
| DC economy page: required savings and the yearly budget comparison, copied in by hand | `js/dc-economy.js`, once a year, when the annual report comes out about the end of January |
| Commissioners, by term | `js/config.js` (`terms`) |
| Food inspections: how a business is matched, how many reports are read | `scripts/food-inspections.js` |
| Street vending counts on the Food inspections page | Nothing. `scripts/vending.js` counts them on Mondays and Thursdays into `data/vending.json` |
| Food inspections: wording | `js/food.js` |
| Languages in the menu | `js/config.js` (`languages`). Google Translate loads only after a visitor picks one |
| Feedback form on or off | `js/config.js` (`showFeedback`) |
| Logo | `img/`. `scripts/logo.js` redraws it |

### Parks map
`scripts/businesses.js` runs each day and saves `data/businesses.json` for the map on the Local economy page. It joins DC's business, liquor, pharmacy, bank, gas, hotel, grocery and child care records, one entry per business. Most licenses here are registered to somebody's home, so a place is saved only when DC's records show a storefront or office: a storefront license, a non-residential address, a matching certificate of occupancy, or a single-unit building on a commercial block. Everything else is only counted. To correct a name, move a business to another group, leave one out or add one the rule missed, edit `scripts/business-fixes.json`. Run `node scripts/businesses.js show` to print the list.

`scripts/parks.js` runs each day and saves `data/parks.json`: park outlines and the 311 requests since 2023 for each. Park names are in its `NAMES` and `EXTRA` lists, and match the Clean and Green dashboard. Four outlines DC does not list as parks are in `scripts/park-outlines.json`. The map is `js/parks.js`.

`node scripts/bundle.js out.html` packs the site into a single file.

### Neighborhood Planning page
`js/plans-data.js` holds every recommendation, its status and its sources. Nothing updates it by itself. To change a status, edit `st` and `now`, add the source to `links` if it is new, and move `checked` to the day you looked.

## Counting rules
- A record is in the neighborhood if its point is inside, or on the edge of, the ten ANC 1A districts. Crime uses MPD's own ANC label. Business licenses use DC's ANC label. Bike lanes use DDOT's.
- Totals are added up from downloaded records. DC's server can count inside an outline, but it gave three different answers to the same crime question.
- Each year is compared with the same dates a year earlier, up to the newest record posted.
- "All of DC" uses the same records and dates, without the neighborhood outline. If the city's count, the CDC estimates or the Street Safety figures do not arrive whole, `keepGood` in `js/data.js` keeps the last good ones, and keeps both sides of a comparison to the same dates.
- A 311 request is on time if DC closed it by the due date DC set. Duplicates, canceled and transferred requests are left out.
- Adult health figures are CDC PLACES estimates by census tract, weighted by how much of each tract's population lives inside the neighborhood.
- In January the site stays on the year just ended, and the new year is not offered until February (`newYearStarts` in `js/config.js`). Each topic for the year that ended is compared through its newest record, and counts as a whole year once DC has posted a record, anywhere in the city, from the new one.
- Crashes and bus stops within 20 meters of the neighborhood line count, because the line runs down the middle of border streets. The Street Safety dashboard does the same.
- Tree cover is added up from census blocks, because DC's by-district tree cover table uses the pre-2023 districts.
- Food inspections come from DC Health's public site, which has no download. `Actions > Food inspections` runs Mondays and Thursdays, takes the lists for Ward 1 and the wards around it, keeps addresses that DC's address list puts in ANC 1A, and reads new reports one at a time. People's names, phone numbers and emails are never saved. To fill in three years at once, run it by hand with a higher number of reports.
- Street vending licenses are counted once per license number, and by DC's ANC label for the registered address. Spot applications are counted if their point on the city's Street Vendors map is in ANC 1A. Only totals are saved, because the license records carry owners' names and home addresses.

Typeface: Overpass (Open Font License, in `fonts/`).

## Language button
`js/language-bar.js` is the Language button in every dashboard's top bar; each dashboard loads it from this site, so a change here reaches all of them. The hub's own menu is `js/language.js`. Both keep the choice in one cookie, `chlang`, shared across columbiaheightsdata.com. The list of languages is in `js/config.js` and `js/language-bar.js`; change both.
