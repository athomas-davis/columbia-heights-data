/* Food inspections: look up a restaurant or shop and see what DC Health found.
   Reads data/food.json, which scripts/food-inspections.js makes from DC Health's inspection site. */
(function (root) {
  var X = root.CHTopics, esc = X.esc, num = X.num, D = null, V = null, failed = false, box = null, want = { q: '', type: '', smd: '' }, STEP = 25, shown = STEP;
  var SITE = 'https://dc.healthinspections.us/', RULES = 'https://dchealth.dc.gov/service/understanding-food-establishment-inspections';
  var report = function (id) { return D.link.replace('{id}', id); };
  var ICON = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="var(--k,#fff)" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6v36M9 6v10c0 4 2.500 6 6 6s6-2 6-6V6M34 27v15M34 27c-5 0-6-4-6-9 0-7 3-12 6-12z"/></svg>';
  var day = function (d) { var p = d.split('-'); return new Date(+p[0], p[1] - 1, +p[2]).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };
  var short = function (d) { return day(d).replace(/^(\w{3})\w+/, '$1'); };
  var KINDS = [['p', 'priority'], ['pf', 'priority foundation'], ['c', 'core']];
  // A follow-up looks only at what was marked before, and a complaint visit may look at one thing.
  var whole = function (v) { return !/follow|complaint|incident|other/i.test(v.kind); };
  var total = function (v, i) { return KINDS.reduce(function (s, k) { return s + v[k[0]][i]; }, 0); };
  var list = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
  // rules cited without a line on the form, named after their section of DC's food code (25-A DCMR)
  var OTHER = { 4300: 'License to operate: license requirement', 4306: 'License to operate: posting and notice requirements', 4310: 'License to operate: responsibilities of the license holder', 4408: 'Imminent health hazard: ceasing operations and emergency reporting' };
  function found(v) {
    if (!v.p) return 'Its counts have not been read yet. DC Health’s report has them.';
    var n = total(v, 0), fixed = total(v, 1), again = total(v, 2);
    if (!n) return /follow/i.test(v.kind) ? 'Nothing was marked. A follow-up checks only what was marked before.' : 'No violations were marked.';
    return list(KINDS.filter(function (k) { return v[k[0]][0]; }).map(function (k) { return num(v[k[0]][0]) + ' ' + k[1]; })) + (n === 1 ? ' violation' : ' violations') + '. ' + (fixed === n ? (n === 1 ? 'It was' : 'All were') + ' fixed during the visit.' : fixed ? num(fixed) + (fixed === 1 ? ' was' : ' were') + ' fixed during the visit.' : 'None fixed during the visit.') + (again ? ' ' + num(again) + (again === 1 ? ' was a repeat.' : ' were repeats.') : '');
  }
  function marked(v) {
    if (!v.items || !v.items.length) return '';
    var K = { P: 'Priority', Pf: 'Priority foundation', C: 'Core' };
    return '<h3>Rules not met on ' + day(v.date) + '</h3><ul>' + v.items.map(function (i) {
      return '<li>' + esc((D.titles[i[0]] || OTHER[String(i[3]).slice(0, 4)] || 'Another food code rule' + (i[3] ? ', section ' + i[3] : '')).replace(/\bRTE\b/, 'ready-to-eat')) + '<span>' + [K[i[1]], i[2] === 0 ? 'fixed during the visit' : i[2] ? 'due within ' + i[2] + ' days' : ''].filter(Boolean).join(', ') + '</span></li>'; }).join('') + '</ul>';
  }
  function place(p) {
    var v = p.visits[0], full = p.visits.filter(whole)[0], open = full && full.p && total(full, 0) > total(full, 1), later = full && p.visits.some(function (o) { return /follow/i.test(o.kind) && o.date >= full.date; });
    var show = v === full || !full ? [v] : [v, full];
    return '<details class="eat"><summary><b translate="no">' + esc(p.name) + '</b><span class="at"><span translate="no">' + esc(p.address) + '</span>, district ' + p.smd + '. ' + esc(p.type) + '</span><span class="last"><strong>' + esc(v.kind) + ', ' + day(v.date) + '.</strong> ' + found(v) + '</span></summary><div class="in">' +
      (full && full !== v ? '<p>The last full inspection was ' + day(full.date) + ' (' + esc(full.kind.toLowerCase()) + '). ' + found(full) + '</p>' : '') +
      (open && !later ? '<p>DC Health has not posted a follow-up since then. Its reports can take a week or more to appear.</p>' : '') + show.map(marked).join('') +
      '<h3>Every inspection posted</h3><div class="scroll"><table><thead><tr><th>Date</th><th>Kind</th><th>Report</th><th class="num">Priority</th><th class="num">Priority foundation</th><th class="num">Core</th><th class="num">Fixed during visit</th></tr></thead><tbody>' + p.visits.map(function (o) {
        return '<tr><td class="when">' + short(o.date) + '</td><td>' + esc(o.kind) + '</td><td><a href="' + report(o.id) + '" aria-label="DC Health’s report on ' + esc(p.name) + ', ' + day(o.date) + '">Report</a></td>' + (o.p ? KINDS.map(function (k) { return '<td class="num"><b>' + num(o[k[0]][0]) + '</b></td>'; }).join('') + '<td class="num">' + num(total(o, 1)) + '</td>' : '<td colspan="4">Not read yet</td>') + '</tr>'; }).join('') + '</tbody></table></div></div></details>';
  }
  function hits() {
    var w = want.q.toLowerCase().replace(/[’']/g, '').split(/\s+/).filter(Boolean);
    return D.places.filter(function (p) { var s = [p.name, p.address, p.type, p.smd].join(' ').toLowerCase().replace(/[’']/g, ''); return (!want.type || p.type === want.type) && (!want.smd || p.smd === want.smd) && w.every(function (x) { return s.indexOf(x) >= 0; }); });
  }
  function results() {
    var h = hits();
    return '<p class="fine" role="status">' + (h.length === D.places.length ? num(h.length) + ' places, most recently inspected first' : h.length ? num(h.length) + ' of ' + num(D.places.length) + ' places' : 'No match. Try part of the name, or a street such as “Park Road.” DC may list a business under its company name.') + '</p>' + h.slice(0, shown).map(place).join('') +
      (h.length > shown ? '<p class="morelist"><button type="button" class="btn" data-food-more>Show ' + num(Math.min(STEP, h.length - shown)) + ' more</button> <span class="fine">' + num(shown) + ' of ' + num(h.length) + ' shown</span></p>' : '');
  }
  function pick(id, label, key, values) { return '<label for="' + id + '">' + label + '<select id="' + id + '" data-food="' + key + '"><option value="">All</option>' + values.map(function (v) { return '<option' + (want[key] === v ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select></label>'; }
  function uniq(key) { return D.places.map(function (p) { return p[key]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort(); }
  function body() {
    if (failed) return '<div class="err"><b>The inspections did not load.</b> You can search <a href="' + SITE + '">DC Health’s inspection site</a> directly.</div>';
    if (!D) return '<p class="ctl">Loading inspections.</p>';
    var n = D.places.reduce(function (s, p) { return s + p.visits.length; }, 0), newest = D.places.reduce(function (m, p) { return p.visits[0].date > m ? p.visits[0].date : m; }, '');
    return (D.sample ? '<div class="err"><b>Preview.</b> This shows ' + D.places.length + ' places copied by hand to check the design. The full list fills in when the collector first runs.</div>' : '') +
      '<div class="two"><div><p class="big"><strong>' + num(D.places.length) + '</strong> places to eat and shop for food, with <strong>' + num(n) + '</strong> inspections posted since ' + day(D.from) + '. The newest is from ' + day(newest) + '.</p>' +
      '<form class="eats" data-form="food" role="search"><label for="foodq">Name, street or kind of place</label><input id="foodq" type="search" data-food="q" value="' + esc(want.q) + '" placeholder="Park Road" autocomplete="off"><div>' + pick('foodt', 'Kind', 'type', uniq('type')) + pick('foods', 'District', 'smd', uniq('smd')) + '</div></form><div id="foodlist">' + results() + '</div></div>' +
      '<aside class="help"><h2>What the words mean</h2><dl><div><dt>Priority</dt><dd>Bears directly on whether food can make someone sick. DC gives up to 5 days to fix it.</dd></div><div><dt>Priority foundation</dt><dd>Supports a priority rule, such as having a thermometer or test strips. Also 5 days.</dd></div><div><dt>Core</dt><dd>Everything else, such as labels, upkeep and storage. Up to 14 days.</dd></div><div><dt>Follow-up</dt><dd>A return visit that checks only what was marked before.</dd></div></dl><p class="fine">DC does not give a score or letter grade, so none is shown here. <a href="' + RULES + '">DC Health’s guide to inspections</a></p><p class="fine"><button type="button" class="aslink" data-food-to>Buying from a cart or truck? What DC requires</button></p></aside></div>' + carts() +
      '<section class="note"><h2>About these inspections</h2><p>An inspection is what one inspector saw on one day. DC Health visits higher-risk kitchens more often, so a longer list of visits is not a bad sign by itself.</p>' +
      '<p>DC Health’s site can only be searched by ward, so this page takes its lists for Ward 1 and the wards around it and keeps the businesses whose street address DC’s own address list puts in ANC 1A. ' + (D.unmatched ? num(D.unmatched) + ' Ward 1 ' + (D.unmatched === 1 ? 'address was' : 'addresses were') + ' not on that list, so a business here could be missing. ' : '') + 'A place is also missing if DC Health has posted no inspection of it in that time, even if it is open and licensed. Food trucks and carts are not in this list. DC Health files them by a business address, which is not where they sell.</p>' +
      '<p>“Kind” is DC Health’s own label. When a business changes owners it gets a new record, so older inspections may sit under an earlier name. DC Health says that reports may be incomplete, and that a report allowing a place to reopen can be posted late. Check its report before relying on anything here.</p>' +
      '<p>Source: <a href="' + SITE + '">DC Health, Food and Hygiene Facility Inspections</a>. Last checked ' + new Date(D.made).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }) + '.</p></section>';
  }
  // counts from data/vending.json, which scripts/vending.js makes
  function vending() {
    if (!V) return '';
    var L = V.licenses, S = V.sites, wait = (S.by.waiting || 0) + (S.by.inspect || 0), top = S.streets[0], my = function (d) { return day(d).replace(/ \d+,/, ''); };
    var fact = function (name, n, small) { return '<div><dt>' + name + '</dt><dd>' + num(n) + '<small>' + small + '</small></dd></div>'; };
    return '<h3>Vending in numbers</h3><dl class="facts across">' +
      fact('Street vending licenses in effect across DC', L.active, num(L.fresh) + ' of them first issued in the past 12 months') +
      fact('Of those, registered to a Columbia Heights address', L.here, 'Where the business is registered, not where it sells') +
      fact('Applications for a sidewalk spot in Columbia Heights', S.n, (top[1] === S.n ? 'All are on ' : num(top[1]) + ' are on ') + esc(nice(top[0])) + '. Sent between ' + my(S.first) + ' and ' + my(S.last)) + '</dl>' +
      '<p>These count every kind of street vendor, not only those who sell food. An application is not a permit. The city’s map still shows ' + num(wait) + ' of the ' + num(S.n) + ' as waiting' + (S.inspected ? ', and its latest inspection date here is ' + day(S.inspected) : '') + ', so it may be behind on what has been decided.</p>' +
      '<p class="fine">Counted from Open Data DC’s <a href="https://opendata.dc.gov/datasets/DCGIS::street-vendors">Street Vendors</a> map and DLCP’s business licenses on ' + new Date(V.made).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }) + '.</p>';
  }
  var nice = function (s) { return s.toLowerCase().replace(/(^|\s)([a-z])/g, function (m, b, c) { return b + c.toUpperCase(); }).replace(/\bNw\b/, 'NW'); };
  function carts() {
    var row = function (name, who, text) { return '<li><b>' + name + '</b><span><strong>' + who + '.</strong> ' + text + '</span></li>'; };
    return '<section class="carts" id="carts" tabindex="-1"><h2>Food carts and street vendors</h2><p>A cart or truck that sells food needs approval from two agencies: DC Health for the food, and the Department of Licensing and Consumer Protection (DLCP) for the business.</p><ul class="go">' +
      row('Health inspection certificate', 'DC Health', 'The cart or truck has to pass an inspection first. DC’s vending rules say a certificate lasts six months or until the next inspection.') +
      row('Food protection manager certificate', 'DC Health', 'The owner has passed a food safety course and exam.') +
      row('Class A vending license', 'DLCP', 'The license for selling food on the street. DLCP’s steps include applying to DC Health for the health certificate.') +
      row('Vending site permit', 'DLCP', 'Says where the vendor may set up.') +
      row('Propane permit', 'Fire and EMS', 'Needed only when cooking with propane or an open flame.') +
      row('Home kitchen permit', 'DC Health', 'A DC resident may cook at home and sell in an approved street vending zone after a food safety exam and a home inspection. DC Health lists Columbia Heights as one of the approved zones.') + '</ul>' +
      '<p>DLCP’s handbook says vendors must show their license, site permit and health papers when asked. Carts that sell only whole, uncut fruit and vegetables do not need the water tanks and sinks that other food carts do.</p>' +
      vending() + '<p>DC’s public records do not say which vendors sell food, so there is no list of them here. DC Health posts inspections of some trucks and carts. To look for one, choose “Mobile Vending” as the type on <a href="' + SITE + '?a=Inspections">DC Health’s search page</a>.</p>' +
      '<p>These rules may change. On December 15, 2026, the Council passed a bill that would create separate licenses for sidewalk and mobile vendors and one online portal for vending. It still needed the mayor’s review, a review by Congress, and funding when this was checked. <a href="https://lims.dccouncil.gov/Legislation/B26-0332">Follow Bill 26-332</a></p>' +
      '<p class="fine">Sources: <a href="https://dlcp.dc.gov/page/vending-steps-licensing-0">DLCP, vending steps to licensing</a>; <a href="https://dlcp.dc.gov/sites/default/files/dc/sites/DLCP/publication/attachments/Updated%202022%20Vending%20Handbook.pdf">DLCP, 2022 vending handbook</a>; <a href="https://dchealth.dc.gov/sites/default/files/dc/sites/doh/publication/attachments/DC%20Health%20Mobile%20Food%20Vending%20Application_final%20fillable.pdf">DC Health, mobile food vending application (2018)</a>; <a href="https://dchealth.dc.gov/page/microenterprise-home-kitchen-program">DC Health, home kitchen program</a>; <a href="https://code.dccouncil.gov/us/dc/council/code/sections/37-131.06b">DC Code 37-131.06b</a>; DC’s vending rules, Title 24, Chapter 5, section 517. Requirements checked December 30, 2026.</p></section>';
  }
  function paint() {
    box.innerHTML = '<article style="--t:#922f67"><header class="thead"><div class="wrap"><span class="ic">' + ICON + '</span><div><h1>Food inspections</h1><p>What DC Health found at restaurants, groceries, and other places that sell food in Columbia Heights</p></div></div></header><div class="wrap">' + body() +
      '<div class="more" role="navigation" aria-label="Related pages"><a href="#/economy">Local economy</a><a href="#/health">Health</a><a href="#/">Home</a></div></div></article>';
  }
  async function show(main) {
    document.title = 'Food inspections | Columbia Heights Data'; box = main; paint();
    if (D) return;
    try { var v = await fetch('data/vending.json', { cache: 'no-cache' }); if (v.ok) V = await v.json(); } catch (e) { V = null; }   // the page works without these counts
    try { var r = await fetch('data/food.json', { cache: 'no-cache' }); if (!r.ok) throw 0; D = await r.json(); D.places.sort(function (a, b) { return a.visits[0].date < b.visits[0].date ? 1 : a.visits[0].date > b.visits[0].date ? -1 : a.name < b.name ? -1 : 1; }); failed = false; } catch (e) { failed = true; }
    if (location.hash === '#/food') paint();
  }
  function change(e) { var k = e.target.getAttribute && e.target.getAttribute('data-food'); if (!k || !D) return; want[k] = e.target.value; shown = STEP; document.getElementById('foodlist').innerHTML = results(); }
  function click(e) {
    var t = e.target.closest ? e.target.closest('[data-food-more],[data-food-to]') : null; if (!t || !D) return;
    if (t.hasAttribute('data-food-to')) { var to = document.getElementById('carts'); to.scrollIntoView(); to.focus({ preventScroll: true }); return; }
    var from = shown, box = document.getElementById('foodlist'), open = [].map.call(box.querySelectorAll('.eat'), function (d) { return d.open; }); shown += STEP; box.innerHTML = results();
    var all = box.querySelectorAll('.eat'); open.forEach(function (o, i) { all[i].open = o; }); if (all[from]) all[from].querySelector('summary').focus();
  }
  document.addEventListener('click', click);
  document.addEventListener('input', change);
  root.CHFood = { show: show, link: '<section class="block"><h2>Food inspections</h2><p>Look up a restaurant, grocery or bakery and see what DC Health found on its last visits.</p><a class="btn" href="#/food">Look up a business</a></section>' };
})(window);
