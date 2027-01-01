/* What each topic is called, how it is drawn and what it says. */
(function (root) {
  var P = function (d) { return '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="var(--k,#fff)" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; };
  var num = function (v) { return Number(v).toLocaleString('en-US'); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function moved(n, p, year) {
    var d = n - p, y = year - 1;
    if (!d) return 'Same as the same dates in ' + y;
    return num(Math.abs(d)) + (d > 0 ? ' more' : ' fewer') + ' than the same dates in ' + y + (p >= 20 ? ' (' + (d > 0 ? 'up ' : 'down ') + Math.round(Math.abs(d) / p * 100) + '%)' : '');
  }
  var whole = function (t, year, v) { return t.whole ? v.replace('the same dates in ', '') : v; };
  var M = function (t, y) { return whole(t, y, moved(t.n, t.prior, y)); };
  // in January the year on the page is over, so it is not "this year" and not "so far"
  var over = function (y) { return Date.now() >= Date.UTC(y + 1, 0, 1, 5); };
  var upTo = function (t) { return new Date(t.through).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric' }); };
  var when = function (t, y) { return t.whole ? 'in ' + y : over(y) ? 'in ' + y + ' through ' + upTo(t) : 'so far in ' + y; };
  var pair = function (t, a, y) { return whole(t, y, moved(a.n, a.prior, y)); };
  var OD = 'https://opendata.dc.gov/search?q=';
  var T = {
    safer: { name: 'Public Safety', color: '#1e2747', unit: ['reported crime', 'reported crimes'], ask: 'Crimes reported to police in Columbia Heights',
      icon: P('<path d="M24 5l15 5v12c0 10-6.5 17-15 21C15.5 39 9 32 9 22V10z"/><path d="M17 23.500l5 5 9.5-10"/>'),
      head: ['Offense', 'Reports'], partsTitle: 'By offense', fact: function (t) { return num(t.n) + ' reported crimes'; },
      facts: function (t, y) { return [['Violent crimes', num(t.violent.n), pair(t, t.violent, y) + '. Homicide, sexual abuse, robbery, and assault with a dangerous weapon.'], ['Property crimes', num(t.property.n), pair(t, t.property, y) + '. Theft, burglary, stolen vehicles, and arson.']]
        .concat(t.block && t.n ? [['Share on one stretch: ' + block(t.block.name), Math.round(t.block.n / t.n * 100) + '%', num(t.block.n) + ' of ' + num(t.n) + ' reports']] : []); },
      note: ['A report is counted once, on the day MPD took it, under its most serious offense. These are preliminary counts that MPD revises.', 'MPD assigns each report to one ANC, and that label is used here, so reports on streets along the edge of the neighborhood may be counted in the ANC next door. MPD does not publish exact addresses, only blocks.', 'District totals follow where police recorded the crime, so a district with a large shopping center will show more theft than one without.'], source: ['Metropolitan Police Department, Crime Incidents', OD + 'crime%20incidents'], board: ['Open the Public Safety dashboard', 'https://publicsafety.columbiaheightsdata.com/'] },
    streets: { name: 'Street safety', color: '#a94b1d', unit: ['crash', 'crashes'], ask: 'Crashes, crossings, sidewalks, and getting around without a car',
      icon: P('<circle cx="12" cy="31" r="8"/><circle cx="36" cy="31" r="8"/><path d="M12 31l7-15h11l6 15M19 16l8 15H12M30 16l-3 15M16 16h6M30 16l-1.5-5H34"/>'),
      head: ['Who was hurt', 'People'], partsTitle: 'People hurt in crashes', parts: 'hurt', fact: function (t) { return num(t.n) + ' crashes, ' + num(t.injured.n) + ' people hurt'; },
      facts: function (t, y) { return [['People hurt or killed', num(t.injured.n), pair(t, t.injured, y)], ['People killed', num(t.dead.n), num(t.dead.prior) + ' in ' + (t.whole ? '' : 'the same dates of ') + (y - 1)], ['Major injuries', num(t.major.n), num(t.major.prior) + ' in ' + (t.whole ? '' : 'the same dates of ') + (y - 1)], ['Bikeshare docks', num(t.docks), num(t.stations) + ' stations'], ['Bus stops', num(t.bus), 'And one Metro station'], ['Miles of street with a bike lane', t.laneMiles, '']]; },
      note: ['Crashes are counted when a police report was filed. Minor crashes often are not reported.', 'DC pins crashes to the middle of the street, which is also where the neighborhood and district lines run. A crash on a border street counts here, and one on a line between two districts counts for both. Bus stops on either side of a border street count here too.', 'DC lists some people only as “other.” They are in the totals.'], source: ['District Department of Transportation, Crashes in DC', OD + 'crashes%20in%20dc'], board: ['Open the Street Safety dashboard', 'https://streets.columbiaheightsdata.com/'] },
    cleaner: { name: 'Cleanup', color: '#7a1f2b', unit: ['cleanup request', 'cleanup requests'], ask: 'Trash, dumping, graffiti and rodent requests made to 311',
      icon: P('<path d="M37 6L25 22M19 20l12 9M18 21c-3 7-7 11-12 13l15 9c6-2 9-7 10-14zM14 33l-3 4M21 35l-3 5"/>'),
      head: ['Kind of request', 'Requests'], partsTitle: 'By kind of request', fact: function (t) { return num(t.n) + ' cleanup requests'; },
      facts: function (t) { return [['Public litter cans', num(t.cans), 'On sidewalks and in parks'], ['Largest single request type', num(t.types[0] ? t.types[0].n : 0), t.types[0] ? esc(t.types[0].name) : '']]; },
      extra: { title: 'The ten most common request types', key: 'types', head: ['Request type', 'Requests'], note: 'A new Health Department rodent request type first appears in 2026, so read the rodent types together.' },
      note: ['More requests can mean a dirtier street, or neighbors who report more. The count alone cannot say which.', 'Trees, sidewalk repair and streetlights are left out here. Requests DC marked as duplicates or canceled are still counted, because someone asked.'], source: ['DC 311, City Service Requests', OD + '311%20city%20service%20requests'], board: ['Open the Clean and Green dashboard', 'https://cleanandgreen.columbiaheightsdata.com/'] },
    greener: { name: 'Trees and parks', color: '#3b6a3e', unit: ['street tree planted', 'street trees planted'], ask: 'Street trees, shade and parks',
      icon: P('<path d="M24 43V24M24 33l8-6M24 29l-6-5"/><path d="M15 33a9 9 0 0 1-4-16 9 9 0 0 1 9-11 10 10 0 0 1 14 5 9 9 0 0 1 4 15 9 9 0 0 1-6 7"/>'),
      head: ['Tree', 'Planted'], partsTitle: 'What was planted', fact: function (t) { return num(t.n) + ' street trees planted'; },
      facts: function (t) { return [['Street trees standing', num(t.standing), num(t.species) + ' kinds'], ['Trees in poor condition or dead', num((t.condition.Poor || 0) + (t.condition.Dead || 0)), num(t.condition.Dead || 0) + ' of them recorded as dead'], ['Ground shaded by trees', t.canopy.pct + '%', 'Measured in 2020. It was ' + t.canopy.pct15 + '% in 2015.' + (t.canopy.city ? ' All of DC: ' + t.canopy.city + '%.' : '')], ['Parks and plazas', num(t.parks.length), esc(t.parks.map(function (p) { return p.name; }).slice(0, 3).join(', ')) + ' and others']]; },
      map: { title: 'Tree cover by district, 2020', values: function (t) { return t.canopy.smd; }, unit: '%', label: 'Tree cover', note: 'Share of each district’s ground that sits under tree leaves, added up from DC’s census-block measurements. DC’s ready-made district table still uses the old district lines, so it is not used here.' },
      note: ['Planting happens mostly from October to April, so summer months are near zero.', 'Tree cover comes from aerial measurement and is only updated every several years. The street tree list covers trees DC looks after, not trees in yards.', 'On the parks map, a request counts for a park when DC pins it inside the park. One pinned to a corner or block beside a park is kept apart, because it may be about the street. Requests from the houses next door are left out, and so are canceled and duplicate requests. Three of the parks are just outside ANC 1A.'], source: ['DDOT Urban Forestry Division, Street Trees and Urban Tree Canopy', OD + 'urban%20forestry%20street%20trees'], board: ['Open the Clean and Green dashboard', 'https://cleanandgreen.columbiaheightsdata.com/'] },
    services: { name: 'City services', color: '#147573', unit: ['311 request', '311 requests'], ask: 'What neighbors ask DC for through 311, and what is overdue',
      icon: P('<path d="M7 9h34v23H24l-9 9v-9H7z"/><path d="M14 17h20M14 24h13"/>'),
      head: ['Request type', 'Requests'], partsTitle: 'The most common requests', fact: function (t) { return num(t.overdue) + ' requests past due'; },
      facts: function (t) { return [].concat(t.ontime && t.ontime.due ? [['Finished by DC’s due date', pct(t.ontime.met, t.ontime.due), (t.ontime.dueP ? pct(t.ontime.metP, t.ontime.dueP) + ' a year earlier. ' : '') + (t.ontime.city ? 'All of DC: ' + pct(t.ontime.city.met, t.ontime.city.due) + '.' : '')]] : [], [['Open and past due today', num(t.overdue), 'Requests made this calendar year or last. DC sets each due date.'], ['Past due by more than a year', num(t.overYear), ''], ['Open today', num(t.open), '']]); },
      ontime: true,
      note: ['“Finished by DC’s due date” covers requests made in the year shown whose due date has passed. DC sets a due date for each kind of request, and marks a request closed when the agency says so, which does not always mean the problem was fixed. Duplicates and canceled requests are left out of that share.', 'Every request is counted once, on the day it was made, including ones DC later closed as duplicates.', 'The 311 dashboard has each request on a map, how long agencies take, and a grade for every district.'], source: ['DC 311, City Service Requests', OD + '311%20city%20service%20requests'], board: ['Open the 311 dashboard', 'https://dc311.columbiaheightsdata.com/'] },
    housing: { name: 'Housing', color: '#5c3350', unit: ['building permit', 'building permits'], ask: 'Building permits, affordable homes and vacant buildings',
      icon: P('<path d="M6 42V18l8-7 8 7v24M22 42V12h20v30M4 42h40"/><path d="M12 42v-9h4v9M12 24h4M28 19h3M34 19h3M28 27h3M34 27h3M30 42v-8h5v8"/>'),
      head: ['Permit', 'Issued'], partsTitle: 'By kind of permit', fact: function (t) { return num(t.done) + ' affordable homes finished since 2015'; },
      facts: function (t) { return [['Affordable homes finished since 2015', num(t.done), 'Includes existing homes kept affordable'], ['Affordable homes planned', num(t.planned), 'Plus ' + num(t.building) + ' under construction'], ['Vacant or blighted buildings', num(t.vacant), 'On DC’s list' + (t.vacantDate ? ', last updated ' + day(t.vacantDate) : '')], ['Homes in the neighborhood', num(t.homes), '2020 Census']]; },
      projects: true,
      note: ['A permit counts when it is issued. One job often needs several: plumbing, electrical and construction are separate permits.', '“Planned” is DC’s own label for projects that have not started. Some of these projects rebuild or preserve homes that exist today, so planned homes are not all new homes.'], source: ['Department of Buildings, Building Permits; Office of the Deputy Mayor for Planning and Economic Development, Affordable Housing', OD + 'building%20permits'] },
    economy: { name: 'Local economy', color: '#80600f', unit: ['new business license', 'new business licenses'], ask: 'Shops, restaurants and other licensed businesses', see: 'For jobs, offices, hotels, and the city budget, see <a href="#/dc-economy">DC’s economy</a>.',
      icon: P('<path d="M8 21v21h32V21M5 18l5-11h28l5 11c0 7-9 7-9.5 0 0 7-9.5 7-9.5 0 0 7-9.5 7-9.5 0C14 25 5 25 5 18zM14 42V30h8v12M28 30h7v6h-7z"/>'),
      head: ['Kind of business', 'New'], partsTitle: 'New licenses by kind of business', fact: function (t) { return num(t.active) + ' active business licenses'; },
      facts: function (t) { return [['Active business licenses', num(t.active), 'Not counting homes for rent'], ['Active rental housing licenses', num(t.rentals), 'Apartments, houses and short-term rentals'], ['Active liquor licenses', num(t.liquor), esc(t.liquorKinds.slice(0, 2).map(function (k) { return k.n + ' ' + k.name.toLowerCase() + (k.n === 1 ? '' : 's'); }).join(', ')) + ' and others']]; },
      map: { title: 'Active business licenses by district', values: function (t) { return t.activeSmd; }, label: 'Active licenses' },
      extra: { title: 'Active licenses by kind of business', key: 'kinds', head: ['Kind of business', 'Active'], single: true },
      note: ['“New” means the first time a license was issued. A business can hold more than one license, and some licensed businesses have no storefront.', 'New licenses are not the same as growth, because this count does not subtract businesses that closed.'], source: ['Department of Licensing and Consumer Protection, Basic Business Licenses; Alcoholic Beverage and Cannabis Administration, Liquor Licenses', OD + 'basic%20business%20licenses'] },
    health: { name: 'Health', color: '#c4262e', ask: 'Overdoses, mental health and access to care',
      icon: P('<path d="M24 41C12 32 6 25 6 17.500A9.500 9.500 0 0 1 24 13a9.500 9.500 0 0 1 18 4.500C42 25 36 32 24 41z"/><path d="M11 25h7l3-6 5 11 3-5h8"/>'),
      fact: function () { return num(CH_CFG.overdose.nonfatal[0][1]) + ' non-fatal overdoses in a year'; }, page: 'health',
      note: ['Overdose counts are DC Health’s, for its own “Columbia Heights” and “South Columbia Heights” planning areas. Together those areas take in 98% of the residents of ANC 1A, plus about 8,500 people just outside it. Overdoses are counted where they happened, not where the person lives, and only when 911 was called. DC Health hides counts from 1 to 5 to protect privacy.', 'The survey figures are estimates. CDC models them for each census tract from a national health survey, and this site averages the tracts by how many adults live inside the neighborhood. Small gaps between Columbia Heights and DC may not be real differences.', 'We found no neighborhood figures for: people served by the Department of Behavioral Health, its Community Response Team’s calls, and most Fire and EMS medical calls.'],
      source: ['DC Health, Opioid Overdose Dashboard; CDC PLACES', 'https://dchealth.dc.gov/page/data-dashboards'] },
    homeless: { name: 'Homelessness', color: '#4a2589', ask: 'How many people are without a home, and how many struggle to pay for one',
      icon: P('<path d="M6 40L24 9l18 31zM24 9l3-4M24 9l-3-4"/><path d="M24 22l-8 18h16z"/>'),
      fact: function () { return num(CH_CFG.homeless.total) + ' people across DC'; }, page: 'homeless',
      note: ['DC counts people who are homeless on one night each winter and reports one total for the whole city. We found no neighborhood or ward figure, so none is shown here.', 'A snow emergency limited the 2026 street count. DC estimated the number of people outside from that night’s results, meal programs, drop-in centers and a statistical model.', 'DC’s online list of homeless services still includes a program that has closed, so it is not repeated here. The hotline has current information.'],
      source: ['The Community Partnership for the Prevention of Homelessness; Deputy Mayor for Health and Human Services; CDC PLACES', 'https://community-partnership.org/homelessness-in-dc/'] },
    community: { name: 'Community', color: '#2c5c74', ask: 'Schools, clinics, groceries and other places people rely on',
      icon: P('<circle cx="16" cy="15" r="6"/><circle cx="34" cy="18" r="4.5"/><path d="M5 40c0-9 4-14 11-14s11 5 11 14M30 28c1-.700 2.5-1 4-1 6 0 9 4 9 11"/>'),
      fact: function (t) { return num(t.people) + ' residents'; }, places: true,
      note: ['Lists come from several DC agencies and are updated on different schedules, so a place that just opened or closed may be wrong here.', 'Residents and homes are from the 2020 Census, adding up every census block centered inside the neighborhood.'], source: ['Open Data DC and the U.S. Census Bureau', 'https://opendata.dc.gov'] }
  };
  function pct(a, b) { return b ? Math.round(a / b * 100) + '%' : 'No data'; }
  // how the same count moved across the whole city
  function change(c) { if (!c || !c.prior) return ''; var d = c.n - c.prior, p = Math.round(Math.abs(d) / c.prior * 100); return p < 1 ? 'about level' : (d > 0 ? 'up ' : 'down ') + p + '%'; }
  function wide(k, t, y, people) {
    if (!t.city || !t.city.prior) return '';
    var u = T[k].unit[1], share = t.n / t.city.n * 100, f = function (v) { return v >= 10 ? Math.round(v) : v.toFixed(1); };
    return 'Across all of DC, ' + u + ' are ' + change(t.city) + ' over the same dates (' + num(t.city.n) + ', from ' + num(t.city.prior) + ').' + (people ? ' Columbia Heights has ' + f(people / CH_CFG.dcPeople * 100) + '% of DC’s residents and ' + f(share) + '% of its ' + u + '.' : '');
  }
  function block(b) { return String(b).replace(/ BLOCK OF /, ' block of ').replace(/STREET/, 'Street').replace(/AVENUE/, 'Avenue').replace(/ROAD/, 'Road').replace(/PLACE/, 'Place').replace(/ - /, '–').replace(/(\d)(ST|ND|RD|TH)\b/, function (m, a, c) { return a + c.toLowerCase(); }); }
  function day(t) { return new Date(t).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric', year: 'numeric' }); }

  // one sentence about the biggest move inside a topic, written from the numbers
  function story(k, t, y) {
    var c = T[k], big = (t[c.parts || 'parts'] || []).filter(function (p) { return p.prior; /* a type with none last year is usually a new name, not a change */ }).map(function (p) { return { name: p.name, d: p.n - p.prior, n: p.n, p: p.prior }; }).sort(function (a, b) { return Math.abs(b.d) - Math.abs(a.d); })[0];
    var d = t.n - t.prior, pc = t.prior ? Math.round(Math.abs(d) / t.prior * 100) : 0, u = c.unit[1];
    var U = u.charAt(0).toUpperCase() + u.slice(1);
    var head = !d || pc < 2 ? U + ' are about level with ' + (y - 1) : U + ' are ' + (d > 0 ? 'up ' : 'down ') + pc + '%';
    var body = num(t.n) + (over(y) ? ' ' + when(t, y) : ' this year') + ', compared with ' + num(t.prior) + (t.whole ? ' in ' : over(y) ? ' on the same dates in ' : ' by this point in ') + (y - 1) + '.';
    if (k === 'streets') body += ' ' + num(t.injured.n) + ' people were hurt, compared with ' + num(t.injured.prior) + '.';
    else if (k !== 'greener' && big && big.d) body += ' Biggest change: ' + (/[A-Z]/.test(big.name.slice(1)) ? big.name : big.name.toLowerCase()) + ', from ' + num(big.p) + ' to ' + num(big.n) + '.';
    if (change(t.city)) body += ' All of DC: ' + change(t.city) + '.';
    return { head: head, body: body, size: pc };
  }
  root.CHTopics = { T: T, moved: moved, line: M, over: over, upTo: upTo, when: when, story: story, wide: wide, change: change, pct: pct, num: num, esc: esc, day: day };
})(window);
