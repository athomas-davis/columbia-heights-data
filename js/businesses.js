/* The business map on the Local economy page. Reads data/businesses.json, which scripts/businesses.js rebuilds every day. */
var CHBiz = (function () {
  var D, box, map, layer, member, loading, cat = -1, smd = '', words = '', sel = -1, dots = [], edges = {};
  var COLOR = ['#c23b10', '#5f9a45', '#1d4e9e', '#dd6fa8', '#00737d', '#c98f00', '#737a8c', '#5b2d91'];
  var ART = ['<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M16 21V3c-2 1-3 4-3 7 0 2 1 3 3 3"/>', '<path d="M4 9h16l-2 11H6zM8 9l3-6M16 9l-3-6"/>', '<path d="M5 8h14l1 13H4zM9 8V6a3 3 0 0 1 6 0v2"/>', '<circle cx="6.5" cy="18" r="2.7"/><circle cx="17.5" cy="18" r="2.7"/><path d="M8 16l9-13M16 16L7 3"/>', '<path d="M9.5 3.500h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/>', '<path d="M3 9l9-6 9 6zM6 10v8M12 10v8M18 10v8M3 20.500h18"/>', '<path d="M3 8h18v12H3zM9 8V5h6v3M3 13h18"/>', '<circle cx="8" cy="8" r="3.2"/><circle cx="17" cy="9" r="2.6"/><path d="M2.5 20c0-9 11-9 11 0M15 14c4-1 6.5 2 6.5 6"/>'];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }, many = function (n, a, b) { return n + ' ' + (n === 1 ? a : b); };
  var nice = function (s) { return s.split(' ').map(function (w) { return /^\d+(ST|ND|RD|TH)$/.test(w) ? w.toLowerCase() : w.charAt(0) + w.slice(1).toLowerCase(); }).join(' '); }, ll = function (rs) { return rs.map(function (r) { return r.map(function (p) { return [p[1], p[0]]; }); }); };
  var icon = function (c) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ART[c] + '</svg>'; }, plain = function (s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, ''); };
  function fits(p, any) { return (any || cat < 0 || p.c === cat) && (!smd || p.s === smd) && (!words || plain(p.n + ' ' + p.a + ' ' + p.k.join(' ')).indexOf(plain(words)) >= 0); }

  var TITLE = 'Where businesses are';
  function shell() {
    var opt = function (v, t) { return '<option value="' + v + '">' + t + '</option>'; };
    box.innerHTML = '<section class="block biz"><h2>' + TITLE + '</h2><p>Storefronts and offices in Columbia Heights, from DC’s license, health inspection, pharmacy, bank and child care records. Select a dot, or a name in the list, for details.</p>' +
      '<div class="pfilters"><label>District<select data-b="smd">' + opt('', 'All ten districts') + D.edge.map(function (s) { return s.id; }).sort().map(function (s) { return opt(s, s); }).join('') + '</select></label><label>Kind of business<select data-b="cat">' + opt(-1, 'All kinds') + D.cats.map(function (c, i) { return opt(i, c); }).join('') + '</select></label><label>Name or street<input type="search" data-b="words" autocomplete="off"></label></div>' +
      '<div class="pmap"><div class="pstick"><div class="pcanvas" role="region" aria-label="Map of businesses in Columbia Heights. The list beside it has the same information."></div></div><div class="ppanel" aria-live="polite"></div></div>' +
      '<p class="bnote">Not on the map: ' + D.left.home + ' licenses registered to a home or held by one person, such as a contractor or salesperson, and ' + D.left.vendor + ' street vending licenses, which have no fixed address. Rental housing is left out too. Some open businesses are missing because DC has no current license for them at this address, and a place that closed can stay until its license ends. A few names are the company’s and not the one on the sign. Updated ' + new Date(D.made).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }) + '.</p></section>';
    box.onchange = function (e) { var b = e.target.dataset.b; if (b === 'smd') { smd = e.target.value; sel = -1; draw(); fit(); } if (b === 'cat') { cat = +e.target.value; sel = -1; draw(); } };
    box.oninput = function (e) { if (e.target.dataset.b === 'words') { words = e.target.value.trim(); sel = -1; draw(); } };
    box.onclick = function (e) { var b = e.target.closest('[data-biz],[data-kind]'); if (!b) return; if (b.dataset.biz) choose(+b.dataset.biz, true); else { cat = cat === +b.dataset.kind ? -1 : +b.dataset.kind; box.querySelector('[data-b=cat]').value = cat; sel = -1; draw(); } };
  }
  function start() {
    var el = box.querySelector('.pcanvas'); map = L.map(el, { scrollWheelZoom: false, zoomSnap: .25, zoomDelta: .75, minZoom: 13.5, maxZoom: 19, zoomControl: false }); L.control.zoom({ zoomInTitle: 'Zoom in', zoomOutTitle: 'Zoom out' }).addTo(map);
    [['mask', 340], ['edge', 350], ['marks', 360]].forEach(function (n) { var p = map.createPane(n[0]); p.style.zIndex = n[1]; p.style.pointerEvents = 'none'; });
    L.tileLayer('https://maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/DC_Basemap_LightGray_WebMercator/MapServer/tile/{z}/{y}/{x}', { attribution: 'Street map: DC GIS', maxZoom: 20, maxNativeZoom: 19 }).addTo(map); map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    var world = [[[38.85, -77.15], [38.85, -76.9], [39, -76.9], [39, -77.15]]]; L.polygon(world.concat.apply(world, D.edge.map(function (s) { return ll(s.rings); })), { pane: 'mask', stroke: false, fillColor: '#f4f2ec', fillOpacity: .6, interactive: false }).addTo(map);
    D.edge.forEach(function (s) { edges[s.id] = L.polygon(ll(s.rings), { pane: 'edge', color: '#525a70', weight: 1.2, opacity: .6, fill: true, fillOpacity: 0, interactive: false }).addTo(map); });
    layer = L.layerGroup().addTo(map); D.edge.forEach(function (s) { s.spot = open(s, D.places.filter(function (p) { return p.s === s.id; }).map(function (p) { return [p.x, p.y]; })); }); fit(); number(D.edge, map);
    var back = L.control({ position: 'topright' }); back.onAdd = function () { var b = L.DomUtil.create('button', 'pwhole'); b.type = 'button'; b.textContent = 'Whole neighborhood'; L.DomEvent.disableClickPropagation(b); L.DomEvent.on(b, 'click', function () { smd = ''; sel = -1; box.querySelector('[data-b=smd]').value = ''; map.closePopup(); draw(); fit(); }); return b; }; back.addTo(map);
    map.on('click', function () { map.scrollWheelZoom.enable(); }); map.on('mouseout', function () { map.scrollWheelZoom.disable(); }); map.on('zoomend', paint);
  }
  // the roomiest place in a district for its number: wide enough for the text, and away from the dots where it can be
  function open(s, pts) {
    var KX = 86600, KY = 110990, r = s.rings[0].map(function (p) { return [p[0] * KX, p[1] * KY]; }), xs = r.map(function (p) { return p[0]; }), ys = r.map(function (p) { return p[1]; }), x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys), best = { v: -1e9 };
    var own = pts.map(function (p) { return [p[0] * KX, p[1] * KY]; }), W = 2.3, H = .8;
    var within = function (x, y) { var on = false; for (var i = 0, k = r.length - 1; i < r.length; k = i++) if ((r[i][1] > y) !== (r[k][1] > y) && x < (r[k][0] - r[i][0]) * (y - r[i][1]) / (r[k][1] - r[i][1]) + r[i][0]) on = !on; return on; };
    var room = function (x, y, h) { for (var i = -4; i <= 4; i++) for (var j = -1; j <= 1; j++) if (!within(x + i / 8 * W * h, y + j / 2 * H * h)) return false; return true; };
    for (var x = x0; x <= x1; x += 12) for (var y = y0; y <= y1; y += 12) { if (!within(x, y)) continue; var h = 20; while (h < 80 && room(x, y, h + 6)) h += 6; var hit = own.filter(function (p) { return Math.abs(p[0] - x) < W * h / 2 + 15 && Math.abs(p[1] - y) < H * h / 2 + 15; }).length, v = h / (1 + hit * .35) - Math.sqrt(Math.pow(x - (x0 + x1) / 2, 2) + Math.pow(y - (y0 + y1) / 2, 2)) * .04; if (v > best.v) best = { v: v, h: h, at: [y / KY, x / KX] }; }
    return best;
  }
  // faint district numbers under everything else. One size at every zoom, and never redrawn, so they hold still; the parks map uses them too
  function number(edge, to) {
    edge.forEach(function (s) { s.mark = L.marker(s.spot.at, { pane: 'marks', interactive: false, keyboard: false, icon: L.divIcon({ className: 'bmark', html: '<span translate="no" aria-hidden="true">' + s.id + '</span>', iconSize: [0, 0] }) }).addTo(to); });
  }
  function fit() { map.fitBounds(smd ? edges[smd].getBounds() : L.latLngBounds([].concat.apply([], D.edge.map(function (s) { return ll(s.rings)[0]; }))), { padding: smd ? [30, 30] : [6, 6], animate: false }); }
  // Many storefronts share a building, so dots that would overlap push each other apart until each one shows
  function spread(l, gap) {
    var q = l.map(function (p, i) { var c = map.project([p.y, p.x]); return { x: c.x + Math.cos(i * 2.4) * .6, y: c.y + Math.sin(i * 2.4) * .6, a: c }; });
    for (var t = 0; t < 140; t++) { var hit = false; for (var i = 0; i < q.length; i++) for (var j = i + 1; j < q.length; j++) { var dx = q[j].x - q[i].x, dy = q[j].y - q[i].y, d = Math.sqrt(dx * dx + dy * dy) || .01; if (d < gap) { var m = (gap - d) / 2 / d * .9; q[i].x -= dx * m; q[i].y -= dy * m; q[j].x += dx * m; q[j].y += dy * m; hit = true; } } if (!hit) break; if (t < 100) q.forEach(function (o) { o.x += (o.a.x - o.x) * .03; o.y += (o.a.y - o.y) * .03; }); }
    return q.map(function (o) { return map.unproject(L.point(o.x, o.y)); });
  }
  function paint() {
    layer.clearLayers(); dots = []; var z = map.getZoom(), size = z >= 17.5 ? 30 : z >= 16.2 ? 23 : z >= 15.4 ? 11 : 7, l = D.places.filter(function (p) { return fits(p); }), at = spread(l, size + (size > 20 ? 1 : .5));
    l.forEach(function (p, i) { var k = D.places.indexOf(p), m = L.marker(at[i], { title: p.n, alt: p.n + ', ' + D.cats[p.c], zIndexOffset: k === sel ? 1000 : 0, icon: L.divIcon({ className: 'bdot' + (size > 20 ? ' big' : '') + (k === sel ? ' on' : ''), html: '<i style="background:' + COLOR[p.c] + '">' + (size > 20 ? icon(p.c) : '') + '</i>', iconSize: [size, size] }) }).addTo(layer); m.on('click', function (e) { L.DomEvent.stopPropagation(e); choose(k); }); dots[k] = m; });
    box.querySelector('.pcanvas').classList.toggle('whole', !smd && z < 15.5);
    D.edge.forEach(function (s) { s.mark.getElement().classList.toggle('dim', !!smd && smd !== s.id); });
    D.edge.forEach(function (s) { edges[s.id].setStyle(s.id === smd ? { weight: 3, opacity: 1, color: '#161d38', fillOpacity: .06 } : { weight: 1.2, opacity: .6, color: '#525a70', fillOpacity: 0 }); });
  }
  // the main license only. Side licenses (tobacco, medicine, packaged food, general business) show when there is nothing else, and shops keep "general business"
  var SIDE = /^(General business|Packaged food|Over-the-counter medicine|Tobacco sales)$/, LISTS = { 'Bank': 'DC’s list of banks', 'Credit union': 'DC’s list of credit unions', 'Hotel or inn': 'DC’s list of hotels', 'Full-service grocery': 'DC’s list of grocery stores' };
  function filed(p) {
    var seen = p.k.indexOf('Health inspections') >= 0, l = p.k.filter(function (k) { return k !== 'Health inspections' && !LISTS[k]; }), main = l.filter(function (k) { return !SIDE.test(k) || p.c === 2 && k === 'General business'; }); if (main.length) l = main;
    l = l.filter(function (k) { return !/^Liquor/.test(k); }).concat(l.filter(function (k) { return /^Liquor/.test(k); }));
    if (!l.length) { var on = p.k.filter(function (k) { return LISTS[k]; })[0]; return on ? 'On ' + LISTS[on] : ''; }
    return seen ? 'From DC’s health inspections: ' + l.join('; ') : (l.length > 1 ? 'DC licenses: ' : 'DC license: ') + l.map(function (k) { return k.replace('Liquor license (', 'Liquor ('); }).join('; ');
  }
  function choose(k, move) {
    var p = D.places[k]; sel = k; if (move) { map.closePopup(); map.setView([p.y, p.x], Math.max(17.75, map.getZoom()), { animate: false }); if (window.innerWidth < 940) box.querySelector('.pfilters').scrollIntoView({ block: 'start' }); }
    paint(); var who = member ? member(p.s) : null;
    L.popup({ className: 'ppop', maxWidth: 300, offset: [0, -6] }).setLatLng(dots[k].getLatLng()).setContent('<b translate="no">' + esc(p.n) + '</b><p>' + esc(D.cats[p.c]) + '<br><span translate="no">' + esc(nice(p.a)) + ' NW</span></p><p>District ' + p.s + (typeof who === 'string' ? ', Commissioner <span translate="no">' + esc(who) + '</span>' : '') + '</p><p><small>' + esc(filed(p)) + '</small></p>').openOn(map);
  }
  function panel() {
    var l = D.places.filter(function (p) { return fits(p); }), narrow = cat >= 0 || smd || words, h = '<h3>' + many(l.length, 'business', 'businesses') + (smd ? ' in district ' + smd : ' in Columbia Heights') + '</h3>';
    if (!l.length) h += '<p>Nothing matches these choices. Try another district or kind of business.</p>';
    D.cats.forEach(function (c, i) { var g = l.filter(function (p) { return p.c === i; }); if (!g.length) return;
      h += '<details class="bgroup"' + (narrow && l.length <= 40 || cat === i ? ' open' : '') + '><summary><span class="bkey" style="background:' + COLOR[i] + '">' + icon(i) + '</span><span class="bname">' + esc(c) + '</span> <b>' + g.length + '</b></summary><ul>' + g.map(function (p) { return '<li><button type="button" translate="no" data-biz="' + D.places.indexOf(p) + '">' + esc(p.n) + '</button> <span translate="no">' + esc(nice(p.a)) + '</span></li>'; }).join('') + '</ul></details>'; });
    box.querySelector('.ppanel').innerHTML = h;
  }
  function draw() { map && map.closePopup(); panel(); paint(); }
  function need() {
    return loading = loading || Promise.all([window.CH_BIZ || fetch('data/businesses.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }), window.L || new Promise(function (ok, no) { var c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'css/leaflet.css'; document.head.appendChild(c); var s = document.createElement('script'); s.src = 'js/leaflet.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); })]).then(function (a) { D = a[0]; });
  }
  // the page redraws itself when newer figures arrive, so the map is built once and put back in place
  function show(spot, who) {
    member = who; if (!spot) return; if (box) { spot.replaceWith(box); if (map) map.invalidateSize(); return; }
    var say = function (t) { return '<section class="block"><h2>' + TITLE + '</h2><p>' + t + '</p></section>'; }; box = document.createElement('div'); box.innerHTML = say('Loading the map'); spot.replaceWith(box);
    need().then(function () { shell(); start(); draw(); }).catch(function () { loading = null; box.innerHTML = say('The map did not load. Refresh the page to try again.'); box = null; });
  }
  return { show: show, filed: filed, open: open, number: number };
})();
