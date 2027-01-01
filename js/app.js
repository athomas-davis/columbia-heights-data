(function () {
  var cfg = CH_CFG, H = CHHouses, X = CHTopics, T = X.T, num = X.num, esc = X.esc, day = X.day, ORDER = CHData.TOPICS, PAGES = ORDER.concat(['dc-economy', 'plans']);   // PAGES: the ten topics, then the page about all of DC
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var api = CHData.make(cfg), newestYear = CHData.defaultYear(cfg), year = newestYear, main = document.getElementById('main');
  var S = {}, smds = null, busy = {};       // S[year] = { topics, errors, made }
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var get = function (k) { return S[year] && S[year].topics[k]; }, err = function (k) { return S[year] && S[year].errors && S[year].errors[k]; };
  var icon = function (k) { return '<span class="ic" style="--t:' + T[k].color + '">' + T[k].icon + '</span>'; };

  // ---- loading ----
  // Order of preference: the daily copy published with the site, a copy this browser made in the
  // last few hours, then DC directly. Older copies are shown while newer figures load.
  function keep() { try { localStorage.setItem('chdata5', JSON.stringify({ S: S, smds: smds })); } catch (e) {} }
  function kept() { try { return JSON.parse(localStorage.getItem('chdata5')); } catch (e) { return null; } }
  function hours(t) { return (Date.now() - t) / 36e5; }
  async function boot() {
    route();
    var got = null;
    try { if (cfg.savedUrl && location.protocol !== 'file:') { var r = await fetch(cfg.savedUrl, { cache: 'no-cache' }); if (r.ok) got = await r.json(); } } catch (e) {}
    var k = kept();
    if (got && got.S) take(got); if (k && k.S) take(k);
    if (S[year] || smds) route(true);
    if (!S[year] || hours(S[year].made) > (S[year].daily ? cfg.savedMaxHours : 6) || Object.keys(S[year].errors || {}).length) live(year);
  }
  function take(o) { smds = o.smds || smds; Object.keys(o.S).forEach(function (y) { if (!S[y] || o.S[y].made > S[y].made) S[y] = o.S[y]; }); }
  async function live(y) {
    if (busy[y]) return; busy[y] = 1;
    var next = { topics: {}, errors: {}, made: Date.now() }, had = S[y];
    if (!had) S[y] = next;
    try {
      smds = (await api.start()).map(function (s) { return { id: s.id, feature: s.feature }; });
      if (y === year) paintMap();
      await api.build(y, function (k, v, e) {
        v = CHData.keepEstimates(cfg, k, v, had && had.topics[k]);
        // a topic that failed keeps its older figures, if there are any
        if (v) { next.topics[k] = v; if (had) had.topics[k] = v; } else { next.errors[k] = e; if (had && had.topics[k]) next.topics[k] = had.topics[k]; }
        if (y === year) fill(k);
      });
      S[y] = next; keep();
    } catch (e) { ORDER.forEach(function (k) { if (!S[y].topics[k]) S[y].errors[k] = e.message; }); if (y === year) ORDER.forEach(fill); }
    busy[y] = 0;
  }

  // ---- drawings ----
  var GLAZE = ['#1c8c8a', '#d2553a', '#922f67'];  // teal, vermilion, plum, in turn along the street
  function heroStreet() {
    var t = get('services'), W = 740, HT = 330, base = 318, gap = 4, w = (W - 11 * gap) / 12, top = 66;
    var max = t ? Math.max.apply(0, t.months.concat(t.before).filter(function (v) { return v != null; })) : 1, k = (base - top) / max, out = '', last = t ? t.months.filter(function (v) { return v != null; }).length - 1 : -1;
    for (var i = 0; i < 12; i++) {
      var x = i * (w + gap), v = t && t.months[i];
      if (t && v == null) { out += '<path d="M' + x + ' ' + (base - 3) + 'h' + w + '" stroke="#1e2747" stroke-width="2" stroke-dasharray="4 5"/>'; continue; }
      var h = t ? Math.max(v * k, 14) : 120, now = i === last && !(t && t.whole);
      out += '<g class="h' + (now ? ' now' : '') + '"' + (t ? ' tabindex="0" role="img" data-tip="' + esc(FULL[i] + (!now ? '' : X.over(year) ? ' (through ' + X.upTo(t) + ')' : ' so far') + ': ' + num(v) + ' requests in ' + year + ', ' + num(t.before[i]) + ' in ' + (now ? 'all of ' + FULL[i] + ' ' : '') + (year - 1)) + '" aria-label="' + esc(FULL[i] + ', ' + num(v) + ' requests') + '"' : '') + (t ? ' style="animation-delay:' + i * 35 + 'ms"' : ' opacity=".35"') + '>' +
        H.house(H.KINDS[i], x, w, h, base, { fill: now ? '#d2553a' : '#fffaf0', stroke: '#1e2747', sw: 2.1, win: now ? '#f8c96f' : '#c9d3e6', winStroke: 1, door: now ? '#1e2747' : GLAZE[i % 3], roof: now ? '#b3432b' : GLAZE[i % 3], floor: 33 }) + '</g>';
    }
    if (t) {
      var pts = t.before.map(function (v, i) { return [(i * (w + gap) + w / 2).toFixed(1), (base - v * k).toFixed(1)]; }), d = 'M' + pts.map(function (p) { return p.join(' '); }).join('L');
      out += '<g pointer-events="none"><path d="' + d + '" fill="none" stroke="#f8c96f" stroke-width="9" stroke-linejoin="round"/><path d="' + d + '" fill="none" stroke="#1e2747" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>' + pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5.5" fill="#fff" stroke="#1e2747" stroke-width="3"/>'; }).join('') + '</g>';
    }
    out += '<path d="M-2000 ' + base + 'H3000" stroke="#1e2747" stroke-width="3"/>';
    return '<div class="key">' + (t ? '<span>Each house is a month of 311 requests in ' + year + '</span><span><i style="width:24px;height:4px;background:#1e2747;vertical-align:4px"></i>' + (year - 1) + '</span>' : '<span>' + (err('services') ? 'DC’s 311 records did not load' : 'Counting ' + year + '’s 311 requests') + '</span>') + '</div>' +
      '<svg viewBox="0 48 ' + W + ' ' + (HT - 60) + '"' + (t ? ' class="grow"' : '') + ' role="group" aria-label="Monthly 311 requests drawn as rowhouses">' + out + '</svg>';
  }
  function months(t, o) {
    o = o || {}; var W = o.w || 700, Hh = o.h || 270, L = o.mini ? 0 : 44, B = o.mini ? 0 : 26, top = 14, max = Math.max.apply(0, t.months.concat(t.before).map(Number).concat(4)), step = nice(max / 4), ymax = o.mini ? max : Math.ceil(max / step) * step;
    var y = function (v) { return Hh - B - v / ymax * (Hh - B - top); }, slot = (W - L) / 12, bw = Math.min(slot * .62, 30), out = '';
    if (!o.mini) for (var g = 0; g <= ymax + .001; g += step) out += '<path d="M' + L + ' ' + y(g) + 'H' + W + '" stroke="' + (g ? '#e3e7eb' : '#55616f') + '"/><text x="' + (L - 8) + '" y="' + (y(g) + 5) + '" text-anchor="end">' + num(g) + '</text>';
    t.months.forEach(function (v, i) {
      var x = L + slot * i + (slot - bw) / 2;
      if (v) { var hh = Hh - B - y(v), r = Math.min(4, hh); out += '<path d="M' + x + ' ' + (Hh - B) + 'v' + -(hh - r) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'h' + (bw - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'v' + (hh - r) + 'z" fill="' + o.color + '"/>'; }
      if (!o.mini) out += '<text x="' + (L + slot * (i + .5)) + '" y="' + (Hh - 6) + '" text-anchor="middle">' + MON[i] + '</text>';
    });
    var pts = t.before.map(function (v, i) { return [L + slot * (i + .5), y(v)]; });
    var d = 'M' + pts.map(function (p) { return p.map(function (n) { return n.toFixed(1); }).join(' '); }).join('L');
    out += '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="6"/><path d="' + d + '" fill="none" stroke="#171c2e" stroke-width="2.5" stroke-linejoin="round"/>';
    if (!o.mini) out += pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.5" fill="#171c2e" stroke="#fff" stroke-width="2"/>'; }).join('') + t.months.map(function (v, i) {
      return '<rect tabindex="0" x="' + (L + slot * i) + '" y="0" width="' + slot + '" height="' + (Hh - B) + '" fill="transparent" data-tip="' + FULL[i] + ': ' + (v == null ? 'not yet in ' + year : num(v) + ' in ' + year) + ', ' + num(t.before[i]) + ' in ' + (year - 1) + '" aria-label="' + FULL[i] + ', ' + (v == null ? 'no data yet' : num(v)) + ', a year earlier ' + num(t.before[i]) + '"/>'; }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + Hh + '" style="width:100%;height:auto" ' + (o.mini ? 'aria-hidden="true"' : 'role="group" aria-label="By month"') + '>' + out + '</svg>';
  }
  function nice(v) { var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return Math.max(1, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 && p > 1 ? 2.5 : f <= 5 ? 5 : 10) * p); }

  // ---- map of the districts ----
  function proj(W) {
    var xs = [], ys = [];
    smds.forEach(function (s) { rings(s).forEach(function (r) { r.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); }); });
    var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys), c = Math.cos(38.93 * Math.PI / 180), k = W / ((x1 - x0) * c);
    var f = function (p) { return [(p[0] - x0) * c * k, (y1 - p[1]) * k]; }; f.h = (y1 - y0) * k; return f;
  }
  function rings(s) { var g = s.feature.geometry; return (g.type === 'MultiPolygon' ? g.coordinates : [g.coordinates]).map(function (p) { return p[0]; }); }
  function middle(r) { var A = 0, x = 0, y = 0; for (var i = 0; i < r.length - 1; i++) { var c = r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; A += c; x += (r[i][0] + r[i + 1][0]) * c; y += (r[i][1] + r[i + 1][1]) * c; } return [x / 3 / A, y / 3 / A]; }
  function mix(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgb(' + [n >> 16, n >> 8 & 255, n & 255].map(function (v) { return Math.round(255 + (v - 255) * a); }).join() + ')'; }
  function map(o) {
    if (!smds) return ''; var W = 420, f = proj(W), vals = o.values || {}, vs = smds.map(function (s) { return vals[s.id] || 0; }), hi = Math.max.apply(0, vs), lo = Math.min.apply(0, vs);
    var out = smds.map(function (s) {
      var v = vals[s.id] || 0, a = o.values ? .16 + .84 * (hi > lo ? (v - lo) / (hi - lo) : .5) : 0;
      return '<path data-smd="' + s.id + '" d="' + rings(s).map(function (r) { return 'M' + r.map(function (p) { return f(p).map(function (n) { return n.toFixed(1); }).join(' '); }).join('L') + 'Z'; }).join('') + '" fill="' + (o.values ? mix(o.color, a) : o.pick === s.id ? '#f0a83a' : o.color) + '"' + (o.click ? ' tabindex="0" role="button" data-pick="' + s.id + '" aria-pressed="' + (o.pick === s.id) + '" aria-label="District ' + s.id + '"' : '') + (o.values ? ' tabindex="0" aria-label="' + s.id + ', ' + num(v) + (o.unit || '') + '" data-tip="' + s.id + ': ' + num(v) + (o.unit || '') + '"' : '') + (o.stroke ? ' style="stroke:' + o.stroke + ';stroke-width:' + (o.sw || 3) + '"' : '') + '/>';
    }).join('');
    if (o.labels !== false) out += smds.map(function (s) { var r = rings(s).map(function (q) { return q.map(f); })[0], c = middle(r), v = vals[s.id] || 0, dark = o.values && (hi > lo ? (v - lo) / (hi - lo) : .5) > .42; return '<text x="' + c[0].toFixed(1) + '" y="' + (c[1] + 5).toFixed(1) + '" fill="' + (dark ? '#fff' : '#171c2e') + '">' + s.id + '</text>'; }).join('');
    if (o.dots) out += o.dots.map(function (d) { var p = f([d.x, d.y]); return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="8" fill="' + d.c + '" stroke="#fff" stroke-width="2" tabindex="0" data-tip="' + esc(d.name) + '" aria-label="' + esc(d.name) + '"/>'; }).join('');
    return '<svg viewBox="-3 -3 ' + (W + 6) + ' ' + (f.h + 6).toFixed(0) + '" role="group" aria-label="Map of the ten districts">' + out + '</svg>';
  }

  // ---- pictures on the dashboard cards ----
  function scene(kind) {
    if (kind === 'f') return '<img src="img/card-housing.svg?v=2" alt="" width="400" height="240">';
    if (kind === 'g') return '<img src="img/card-streets.svg?v=2" alt="" width="400" height="240">';
    if (kind === 'd') return '<img src="img/card-safety.svg?v=3" alt="" width="400" height="240">';
    var sky = { a: '#f8c96f', b: '#cfe0c4', c: '#e6dbe6', e: '#f0d3e1' }[kind], g = '', x = 0, ks = { a: ['gable', 'turret', 'cornice', 'mansard', 'porch', 'turret'], c: [], e: [] }[kind];
    var st = function (i) { return { fill: ['#1c8c8a', '#d2553a', '#fffaf0', '#922f67', '#fffaf0', '#1c8c8a'][i], stroke: '#1e2747', sw: 2, win: i === 2 || i === 4 ? '#c9d3e6' : '#f8c96f', winStroke: 1, door: i === 2 || i === 4 ? '#d2553a' : '#1e2747', roof: '#1e2747', floor: 34 }; };
    if (kind === 'b') return cleanStreet(sky, st);
    ks.forEach(function (k, i) { var w = 62; g += H.house(k, 14 + x, w, [118, 158, 134, 150, 112, 164][i], 214, st(i)); x += w + 1; });
    if (kind === 'a') {
      var bub = function (x, y, w, h, f, inner) { return '<path d="M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + -(w * .5) + 'l-13 15v-15h' + -(w * .5 - 13) + 'z" fill="' + f + '" stroke="#1e2747" stroke-width="2.5" stroke-linejoin="round"/>' + inner; };
      g += bub(26, 24, 84, 42, '#fff', '<path d="M38 39h60M38 51h38" stroke="#d2553a" stroke-width="4" stroke-linecap="round"/>') + bub(196, 14, 74, 40, '#1e2747', '<path d="M208 28h50M208 40h30" stroke="#f8c96f" stroke-width="4" stroke-linecap="round"/>');
    }
    if (kind === 'e') {   // neighbors, some of them picked out by color
      [['#922f67', 40, 1.05], ['#1e2747', 92, 1.2], ['#fff', 146, .95], ['#922f67', 200, 1.25], ['#1c8c8a', 254, .78], ['#1e2747', 306, 1.1], ['#fff', 360, 1.18]].forEach(function (q) { var s = q[2], y = 214; g += '<g fill="' + q[0] + '" stroke="#1e2747" stroke-width="2.5"><circle cx="' + q[1] + '" cy="' + (y - 101 * s) + '" r="' + 15 * s + '"/><path d="M' + (q[1] - 23 * s) + ' ' + y + 'V' + (y - 58 * s) + 'c0-' + 14 * s + ' ' + 9 * s + '-' + 22 * s + ' ' + 23 * s + '-' + 22 * s + 's' + 23 * s + ' ' + 8 * s + ' ' + 23 * s + ' ' + 22 * s + 'V' + y + 'z"/></g>'; });
    }
    if (kind === 'c') {
      g += '<path d="M44 26h312v170H44z" fill="#fff" stroke="#1e2747" stroke-width="2.5"/>';
      ORDER.slice(0, 5).forEach(function (k, i) { var y = 48 + i * 28; g += '<circle cx="72" cy="' + (y + 6) + '" r="9" fill="' + T[k].color + '"/><path d="M94 ' + (y + 6) + 'h' + [92, 70, 104, 60, 84][i] + '" stroke="#c9d0d7" stroke-width="7" stroke-linecap="round"/><path d="M222 ' + y + 'h' + [104, 48, 82, 34, 112][i] + 'v12h' + -[104, 48, 82, 34, 112][i] + 'z" fill="' + T[k].color + '"/>'; });
    }
    return '<svg viewBox="0 0 400 240" aria-hidden="true"><path fill="' + sky + '" d="M0 0h400v240H0z"/>' + g + (kind === 'c' ? '' : '<path d="M0 214h400v26H0z" fill="#1e2747"/>') + '</svg>';
  }
  // Clean and Green: a DPW collection truck, and a DDOT Urban Forestry pickup carrying cones, a sapling and tools, on a tree-lined block
  function cleanStreet(sky, st) {
    var g = '', NAVY = '#1e2747';
    var tree = function (x, s, c) { var y = 138; return '<path d="M' + x + ' ' + y + 'v' + -78 * s + 'M' + x + ' ' + (y - 50 * s) + 'l' + 14 * s + ' ' + -15 * s + '" stroke="' + NAVY + '" stroke-width="4" stroke-linecap="round"/><path fill="' + c + '" stroke="#24452a" stroke-width="2" d="M' + (x - 34 * s) + ' ' + (y - 74 * s) + 'a' + 22 * s + ' ' + 22 * s + ' 0 0 1 ' + 6 * s + ' ' + -40 * s + 'a' + 27 * s + ' ' + 27 * s + ' 0 0 1 ' + 52 * s + ' ' + -6 * s + 'a' + 22 * s + ' ' + 22 * s + ' 0 0 1 ' + 14 * s + ' ' + 42 * s + 'a' + 18 * s + ' ' + 14 * s + ' 0 0 1 ' + -34 * s + ' ' + 9 * s + 'a' + 20 * s + ' ' + 14 * s + ' 0 0 1 ' + -38 * s + ' ' + -5 * s + 'z"/>'; };
    [['cornice', 82, 0], ['gable', 112, 1], ['turret', 98, 2]].forEach(function (q, i) { var o = st(q[2]); o.floor = 28; g += H.house(q[0], 5 + i * 49, 48, q[1], 138, o); });
    g += tree(352, .8, '#3b6a3e') + tree(243, .74, '#3b6a3e') + tree(304, .88, '#5d8f58');
    var shrub = function (x, q, c) { return '<path transform="translate(' + x + ' 139) scale(' + q + ')" d="M-13 0c-6-1-6-10 1-11 0-8 10-10 13-4 5-5 13-1 12 5 7 1 6 9 0 10z" fill="' + c + '" stroke="#24452a" stroke-width="' + 2 / q + '" stroke-linejoin="round"/>'; };
    g += shrub(160, .8, '#4f8a4a') + shrub(228, .95, '#5d8f58') + shrub(246, .75, '#3b6a3e') + shrub(368, 1.05, '#4f8a4a') + shrub(388, .85, '#5d8f58');
    var wheel = function (x) { return '<circle cx="' + x + '" cy="-10.5" r="10.5" fill="#12182e" stroke="#fff" stroke-width="1.6"/><circle cx="' + x + '" cy="-10.5" r="4" fill="#c6cfe5"/>'; };
    var truck = function (x) {
      return '<g transform="translate(' + x + ' 197)" stroke="' + NAVY + '" stroke-width="2" stroke-linejoin="round">' +
        '<path d="M12-18H156v8H12z" fill="#4d5a7d"/>' +
        '<path d="M26-62L12-58 1-32V-16H26z" fill="#d9661f"/><path d="M4-31h13v9H4z" fill="' + NAVY + '" stroke="none"/>' +   // hopper at the back
        '<path d="M26-64H108q6 0 6 6V-18H26z" fill="#ee7a2b"/>' +
        '<path d="M37-63V-19M103-63V-19" fill="none" stroke="#b9500f" stroke-width="2.4"/>' +
        '<text x="70" y="-34" text-anchor="middle" font-size="22" font-weight="800" fill="' + NAVY + '" stroke="none" letter-spacing=".5">DPW</text>' +
        '<path d="M119-52h31q5 0 6 5l3 18v17H119z" fill="#fff"/>' +
        '<path d="M140-46h9.500l3 16H140z" fill="#c9d3e6" stroke-width="1.6"/><path d="M124-46h11v16h-11z" fill="#c9d3e6" stroke-width="1.6"/>' +
        '<path d="M124-25h11" fill="none" stroke-width="1.6"/><path d="M127-57h12v5h-12z" fill="#f0a83a" stroke-width="1.6"/>' +
        '<path d="M154-22h5v6h-5z" fill="#f8c96f" stroke-width="1.2"/>' + wheel(37) + wheel(61) + wheel(137) + '</g>';
    };
    var star = function (x, y, q) { var d = ''; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? q * .4 : q; d += (i ? 'L' : 'M') + (x + k * Math.cos(a)).toFixed(2) + ' ' + (y + k * Math.sin(a)).toFixed(2); } return d + 'z'; };
    var flag = function (x, y) { return '<g transform="translate(' + x + ' ' + y + ')" stroke="none"><path d="M-.8-.8H27.800V17.800H-.8z" fill="' + NAVY + '"/><path d="M0 0H27V17H0z" fill="#fff"/><path d="' + star(5.500, 4, 3) + star(13.500, 4, 3) + star(21.500, 4, 3) + 'M0 8H27v3H0zM0 13H27v3H0z" fill="#d3202f"/></g>'; };
    var cone = function (x) { return '<path d="M' + (x - 5.500) + '-36L' + (x - 1.400) + '-55h2.800L' + (x + 5.500) + '-36z" fill="#f26a1b" stroke-width="1.5"/><path d="M' + (x - 3.300) + '-45.500h6.600l.9 4h-8.400z" fill="#fff" stroke="none"/>'; };
    var pickup = function (x) {
      return '<g transform="translate(' + x + ' 197)" stroke="' + NAVY + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">' +
        '<path d="M37-42L30-82M49-42L45-78" fill="none" stroke="#a8713a" stroke-width="3"/>' +   // rake and shovel
        '<path d="M23.500-81L36-84M24-81l1 6M28-82l1 6M32-83l1 6M35.500-83.800l1 6" fill="none" stroke-width="2"/>' +
        '<path d="M40-78l9.500-1.300 1-8.500q-3.500-7-7-8-4 2.500-5.500 9.500z" fill="#aab4c8" stroke-width="1.600"/>' +
        '<path d="M59-44V-76" fill="none" stroke="#7a5230" stroke-width="3"/><path d="M52-43l2-11h10l2 11z" fill="#b98a55" stroke-width="1.600"/><path d="M59-71c-11 0-12-12-5-15.500 0-11 14.500-11 14.500-1 7 5 3.500 16.500-9.500 16.500z" fill="#4f9a4a" stroke="#24452a" stroke-width="2"/>' +
        '<g transform="translate(0 -4) scale(1.080)">' + cone(8.500) + cone(21) + '</g>' +
        '<path d="M70-43V-66q0-5 5-5h34q5 0 8 4l15 24z" fill="#fff"/>' +
        '<path d="M76-46V-63q0-2.500 2.500-2.500H95v19.500zM100-65.500h8.500q2.500 0 4 2.500l10.500 17H100z" fill="#c9d3e6" stroke-width="1.700"/>' +
        '<path d="M2-45H152q8 0 9 7l1 22H2z" fill="#fff"/>' +
        '<path d="M70-44V-17M97.500-45V-17" fill="none" stroke-width="1.600"/><path d="M2-15.500H163" stroke-width="4"/><path d="M90-41h5M114-41h5" fill="none" stroke-width="2"/>' +
        '<path d="M155-37h6.500v7H155z" fill="#f8c96f" stroke-width="1.400"/><path d="M2-41h4.500v9H2z" fill="#d2553a" stroke-width="1.400"/>' +
        '<g transform="translate(71.500 -37) scale(.9)">' + flag(0, 0) + '</g><text x="39" y="-29" text-anchor="middle" font-size="13.500" font-weight="800" fill="' + NAVY + '" stroke="none">DDOT</text>' +
        '<g transform="scale(1.120)">' + wheel(24) + wheel(121) + '</g></g>';
    };
    // slatted street cans at the curb: black for litter, blue for recycling
    var can = function (x, fill, slat, front) { return '<g transform="translate(' + x + ' 145) scale(.76)"><path d="M-17.500-50H17.500L14.500 0H-14.500z" fill="' + fill + '" stroke="' + NAVY + '" stroke-width="1.6" stroke-linejoin="round"/><path d="M-13-46L-10.800-4M-6.500-46L-5.400-4M0-46V-4M6.500-46L5.400-4M13-46L10.800-4" stroke="' + slat + '" stroke-width="2" stroke-linecap="round"/><path d="M-17-52H17" stroke="' + fill + '" stroke-width="6.500" stroke-linecap="round"/>' + front + '</g>'; };
    var arrow = '<path d="M-7.250 1.600L-8.500 3.800Q-9.400 5.500-7.600 5.500H-1" fill="none" stroke="#17469e" stroke-width="3.500"/><path d="M-1.600 1.100L4.200 5.500L-1.600 9.900z" fill="#17469e"/>';
    var sign = '<g transform="translate(0 -25) scale(1.080)"><circle r="15"fill="#fff"/><g transform="translate(0 1.200) scale(-1.080 1.080)">' + [0, 120, 240].map(function (a) { return '<g transform="rotate(' + a + ')">' + arrow + '</g>'; }).join('') + '</g></g>';
    return '<svg viewBox="0 0 400 240" aria-hidden="true"><path fill="' + sky + '" d="M0 0h400v240H0z"/>' + g +
      '<path fill="#d9d5cd" d="M0 138h400v9H0z"/><path fill="#3a4568" d="M0 146h400v94H0z"/><path d="M0 146h400" stroke="' + NAVY + '" stroke-width="2"/>' +
      can(181, '#171c2e', '#cfe0c4', '') + can(214, '#2b62c4', '#a9c4f2', sign) + truck(3) + pickup(230) + '</svg>';
  }
  var BOARDS = [
    ['a', 'DC 311 Requests dashboard', 'Every 311 request on a map, what is overdue, how agencies do, and grades for each agency and district.', 'https://dc311.columbiaheightsdata.com/'],
    ['b', 'Clean and Green dashboard', 'Cleanup requests, adopted blocks, and a place to plan a volunteer cleanup.', 'https://cleanandgreen.columbiaheightsdata.com/'],
    ['d', 'Public Safety dashboard', 'Reported crimes on a map, when they happen, trends since 2018, and who to call.', 'https://publicsafety.columbiaheightsdata.com/'],
    ['g', 'Street Safety dashboard', 'Where people get hurt, what protects them at each crossing, sidewalks, cameras, bike and bus lanes, and planned work.', 'https://streets.columbiaheightsdata.com/'],
    ['e', 'Neighborhood Profile', 'Who lives here, what they earn, what it costs to live here, and what has changed, from the Census.', 'https://community.columbiaheightsdata.com/'],
    ['f', 'Housing dashboard', 'Zoning maps, rents and sale prices, rent control, code violations, evictions, and affordable homes.', 'https://housing.columbiaheightsdata.com/'],
    ['c', 'Neighborhood scorecard', 'Every measure on this site in one table, each year beside the one before.', '#/scorecard']];
  function boards() { return '<ul class="cards">' + BOARDS.map(function (b) { return '<li><a class="board" href="' + b[3] + '"><span class="pic">' + scene(b[0]) + '</span><span class="plate"><b>' + b[1] + '</b><span>' + b[2] + '</span></span></a></li>'; }).join('') + '</ul>'; }

  // ---- pages ----
  var SWOOSH = '<svg class="swoosh" viewBox="0 0 1440 96" preserveAspectRatio="none" aria-hidden="true"><path fill="#f8c96f" d="M0 0h1440v20H0z"/><path fill="#1c8c8a" d="M0 0h1440v36C1120 104 720 96 420 65 250 47 110 46 0 62z"/><path fill="#d2553a" d="M0 0h1440v23C1110 88 730 83 425 54 255 37 110 36 0 51z"/><path fill="#1e2747" d="M0 0h1440v10C1100 72 740 70 430 42 260 27 110 26 0 40z"/></svg>';
  function home() {
    document.title = 'Columbia Heights Data';
    main.innerHTML = '<section class="hero"><div class="wrap"><div class="say"><h1><span class="hi">Welcome to</span>Columbia Heights Data</h1><div class="rule"></div><p>How the neighborhood is doing, in numbers anyone can check.</p></div><div class="street" data-f="street">' + heroStreet() + '</div></div></section>' + SWOOSH +
      '<section class="sec" style="padding-top:44px"><div class="wrap"><h2 class="skiphead" style="position:absolute;left:-9999px">Topics</h2><ul class="circles">' + ORDER.map(function (k) { return '<li><a href="#/' + k + '">' + icon(k) + '<b>' + T[k].name + '</b><span class="f" data-f="c-' + k + '">' + circleFact(k) + '</span></a></li>'; }).join('') + '</ul><p class="cityline">How is the whole city doing? See <a href="#/dc-economy">DC’s economy</a>: jobs, offices, hotels, and the city’s budget.</p></div></section>' +
      '<section class="sec" id="dashboards" style="padding-top:20px"><div class="wrap"><h2 class="thick">Our dashboards</h2>' + boards() + '</div></section>' +
      finder() +
      '<section class="sec"><div class="wrap"><h2 class="thick">What’s changed</h2><p class="lead" data-f="asof">' + asof() + '</p><ul class="news" data-f="news">' + news() + '</ul></div></section>' + (cfg.showFeedback ? tellUs() : '') + questions();
  }
  function circleFact(k) { var t = get(k); return t ? T[k].fact(t) : err(k) ? 'Not available right now' : '<span class="wait">Loading</span>'; }
  function round() { return smds ? map({ color: '#f7f0e4', stroke: '#1e2747', sw: 3, pick: pick, click: true }) : ''; }
  function people() { var c = get('community'); return c ? 'Columbia Heights is home to ' + num(c.people) + ' people in ' + num(c.homes) + ' homes, by the 2020 Census. Each of its ten Single Member Districts elects one Advisory Neighborhood Commissioner.' : 'Each of the ten Single Member Districts in Columbia Heights elects one Advisory Neighborhood Commissioner.'; }
  // true once every dated topic covers its whole year. Their last records arrive at different times
  function full() { var d = ORDER.map(get).filter(function (t) { return t && t.through; }); return d.length > 0 && d.every(function (t) { return t.whole; }); }
  function asof() { return full() ? 'All of ' + year + ' compared with all of ' + (year - 1) + '.' : X.over(year) ? year + ' through the newest records DC has posted, compared with the same dates in ' + (year - 1) + '. Bars are ' + year + '; the line is ' + (year - 1) + '.' : year + ' so far, compared with the same dates in ' + (year - 1) + '. Bars are this year; the line is last year.'; }
  function news() {
    return ['safer', 'streets', 'cleaner', 'greener', 'services', 'housing'].map(function (k) {
      var t = get(k); if (!t) return '<li><a href="#/' + k + '"><span class="art" style="height:150px"></span><b class="wait">' + T[k].name + '</b><small>' + (err(k) ? 'DC’s records did not load. Try again in a few minutes.' : 'Loading') + '</small></a></li>';
      var s = X.story(k, t, year);
      return '<li><a href="#/' + k + '"><span class="art">' + months(t, { mini: 1, w: 340, h: 132, color: T[k].color }) + '</span><b>' + s.head + '</b><small>' + esc(s.body) + '</small></a></li>';
    }).join('');
  }
  function yearPick() {
    var o = ''; for (var y = newestYear; y >= cfg.firstYear; y--) o += '<option' + (y === year ? ' selected' : '') + '>' + y + '</option>';
    return '<label>Year<select data-act="year">' + o + '</select></label>';
  }
  var span = function (t) { return t.whole ? 'All of ' + year + ' compared with all of ' + (year - 1) : 'January 1 through ' + day(t.through) + ', compared with the same dates in ' + (year - 1); };
  function table(rows, head, k, single) {
    var max = Math.max.apply(0, rows.map(function (r) { return Math.max(r.n, r.prior || 0); }).concat(1)), t = get(k);
    return '<div class="scroll"><table style="--t:' + T[k].color + '"><thead><tr><th>' + head[0] + '</th><th class="barc"><span style="position:absolute;left:-9999px">Bar</span></th><th class="num">' + head[1] + (single ? '' : ', ' + year) + '</th>' + (single ? '' : '<th class="num">' + (t.whole ? year - 1 : 'Same dates, ' + (year - 1)) + '</th><th class="num">Change</th>') + '</tr></thead><tbody>' + rows.map(function (r) {
      var d = r.n - r.prior; return '<tr><td>' + esc(r.name) + '</td><td class="barc"><span class="b" style="width:' + (r.n / max * 100).toFixed(1) + '%"></span></td><td class="num"><b>' + num(r.n) + '</b></td>' + (single ? '' : '<td class="num">' + num(r.prior) + '</td><td class="num">' + (d > 0 ? '+' : d < 0 ? '−' : '') + num(Math.abs(d)) + '</td>') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function topic(k) {
    var c = T[k], t = get(k); document.title = c.name + ' | Columbia Heights Data';
    var h = '<article style="--t:' + c.color + '"><header class="thead"><div class="wrap">' + '<span class="ic">' + c.icon + '</span><div><h1>' + c.name + '</h1><p>' + c.ask + '</p></div></div></header><div class="wrap">';
    if (c.render) h += c.render();
    else if (!t) h += err(k) ? '<div class="err"><b>These figures did not load.</b> DC’s data server did not answer. <button class="btn" data-act="retry" style="margin-left:10px">Try again</button></div>' : '<p class="ctl">Counting records from Open Data DC. This usually takes under 15 seconds.</p>';
    else if (c.places) h += placesPage(t);
    else if (c.page) h += c.page === 'health' ? healthPage(t) : homelessPage(t);
    else {
      h += '<div class="ctl">' + yearPick() + '<span>' + span(t) + '</span></div>';
      h += '<div class="two"><div><p class="big"><strong>' + num(t.n) + '</strong> ' + c.unit[t.n === 1 ? 0 : 1] + ' ' + X.when(t, year) + '. ' + X.line(t, year) + '.</p>' + (t.city ? '<p class="wide">' + X.wide(k, t, year, (get('community') || {}).people) + '</p>' : '') + (c.see ? '<p class="wide">' + c.see + '</p>' : '') + '<div class="chart"><div class="legend"><span><i></i>' + year + '</span><span><i class="ln"></i>' + (year - 1) + '</span></div>' + months(t, { color: c.color }) + '</div></div>' +
        '<dl class="facts">' + c.facts(t, year).map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + f[1] + (f[2] ? '<small>' + f[2] + '</small>' : '') + '</dd></div>'; }).join('') + '</dl></div>';
      if (c.ontime && t.ontime && t.ontime.types.length) h += '<section class="block"><h2>Finished on time, by request type</h2><p>The ten types with the most due dates' + (X.over(year) ? '' : ' so far') + '. A request is on time if DC closed it by the date it set.</p><div class="scroll"><table><thead><tr><th>Request type</th><th class="barc"></th><th class="num">On time</th><th class="num">A year earlier</th><th class="num">Requests due</th></tr></thead><tbody>' + t.ontime.types.map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td class="barc"><span class="track"><span class="b" style="width:' + (r.met / r.due * 100).toFixed(1) + '%"></span></span></td><td class="num"><b>' + X.pct(r.met, r.due) + '</b></td><td class="num">' + (r.dueP >= 20 ? X.pct(r.metP, r.dueP) : 'Too few') + '</td><td class="num">' + num(r.due) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
      if (k === 'greener') h += '<div id="parkmap"></div>';
      if ((t[c.parts || 'parts'] || []).length) h += '<section class="block"><h2>' + c.partsTitle + '</h2>' + table(t[c.parts || 'parts'], c.head, k) + '</section>';
      if (c.extra && (t[c.extra.key] || []).length) h += '<section class="block"><h2>' + c.extra.title + '</h2>' + (c.extra.note ? '<p>' + c.extra.note + '</p>' : '') + table(t[c.extra.key], c.extra.head, k, c.extra.single) + '</section>';
      var mp = c.map || { title: 'By district', values: function (t) { return t.smd; }, label: c.unit[1].charAt(0).toUpperCase() + c.unit[1].slice(1) }, v = mp.values(t);
      if (smds) h += '<section class="block"><h2>' + mp.title + '</h2>' + (mp.note ? '<p>' + mp.note + '</p>' : '') + '<div class="mapwrap"><div class="map">' + map({ values: v, color: c.color, unit: mp.unit }) + '</div><table><thead><tr><th>District</th><th class="barc"></th><th class="num">' + mp.label + '</th></tr></thead><tbody>' + smds.map(function (s) { return [s.id, v[s.id] || 0]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (r, i, all) { return '<tr data-smd="' + r[0] + '"><td>' + r[0] + '</td><td class="barc"><span class="b" style="width:' + (r[1] / (all[0][1] || 1) * 100).toFixed(1) + '%"></span></td><td class="num"><b>' + num(r[1]) + (mp.unit || '') + '</b></td></tr>'; }).join('') + '</tbody></table></div></section>';
      if (k === 'economy') h += '<div id="bizmap"></div>';
      if (k === 'streets' && t.safety) h += streetSafety(t.safety);
      if (k === 'safer') h += funding();
      if (c.projects) h += '<section class="block"><h2>Affordable housing projects</h2><div class="scroll"><table><thead><tr><th>Project</th><th>Status</th><th>Finish date DC lists</th><th>District</th><th class="num">Affordable homes</th></tr></thead><tbody>' + t.projects.map(function (p) { return '<tr><td>' + esc(p.name) + '</td><td>' + p.status + '</td><td>' + (p.end ? new Date(p.end).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Not listed') + '</td><td>' + p.smd + '</td><td class="num"><b>' + num(p.units) + '</b></td></tr>'; }).join('') + '</tbody></table></div></section>';
    }
    if (k === 'economy' || k === 'health') h += CHFood.link;
    h += '<section class="note"><h2>' + (k === 'plans' ? 'About this page' : 'About these numbers') + '</h2>' + c.note.map(function (n) { return '<p>' + n + '</p>'; }).join('') + '<p>Source: <a href="' + c.source[1] + '">' + c.source[0] + '</a></p><div class="btns">' + (c.board ? '<a class="btn" href="' + c.board[1] + '">' + c.board[0] + '</a>' : '') + (t || c.csv ? '<button class="btn" data-act="csv" data-k="' + k + '">' + (k === 'plans' ? 'Download this list' : 'Download these figures') + '</button>' : '') + '</div></section>';
    h += '<div class="more" role="navigation" aria-label="Other topics">' + PAGES.filter(function (o) { return o !== k; }).map(function (o) { return '<a href="#/' + o + '">' + icon(o) + T[o].name + '</a>'; }).join('') + '</div></div></article>';
    main.innerHTML = h; if (k === 'greener') CHParks.show($('#parkmap'), function (id) { return seats()[id]; }); if (k === 'economy') CHBiz.show($('#bizmap'), function (id) { return seats()[id]; }); if (k === 'plans') CHPlans.show($('#planmap'));
  }
  function funding() {
    var f = cfg.funding;
    return '<section class="block"><h2>Who is funded for safety work</h2><p>City grants to groups that work in Columbia Heights or have their office here. DC does not say how many neighbors the wider grants reach.</p><div class="scroll"><table><thead><tr><th>Work</th><th>Group</th><th class="num">Amount</th><th>Where</th><th>When</th><th>Source</th></tr></thead><tbody>' + f.rows.map(function (r) { var s = f.sources[r[5]]; return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td><td class="num">' + (r[4] ? '<b>$' + num(r[4]) + '</b>' : 'Not published') + '</td><td>' + r[2] + '</td><td>' + (r[3] || f.year) + '</td><td><a href="' + s[1] + '">' + s[0] + '</a></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="fine">We found no city record of who holds the Ward 1 violence intervention grant today, so it is not listed. DC <a href="https://onse.dc.gov/page/fy26-group-violence-reduction-strategy-grant">reopened that grant</a> to new applicants in March 2026 and <a href="https://onse.dc.gov/page/fy27-group-violence-reduction-strategy-gvrs-grant">offered up to about $600,000</a> for the year that began in October.</p><p class="fine">DC posts these grants in separate lists and announcements. We put them together by hand on ' + day(f.checked + 'T12:00:00') + '.</p></section>';
  }
  // from the Street Safety dashboard, which counts these once a day
  function streetSafety(s) {
    var U = T.streets.board[1], st = s.busStreets.map(function (b) { return b.replace(/ ST NW$/, ' Street').toLowerCase().replace('street', 'Street'); }).sort().join(' and '), row = function (a, v, n, to, link) { return '<div><dt>' + a + '</dt><dd>' + v + '<small>' + n + ' <a href="' + U + '#' + to + '">' + link + '</a></small></dd></div>'; };
    return '<section class="block"><h2>What protects people</h2><dl class="facts across">' + row('Signals that let walkers go first', s.head + ' of ' + s.signals, num(s.audible) + ' have an audible walk signal.', 'crossings', 'See every crossing') + row('Sidewalks in poor or failed shape', s.walkBad + '%', 'By DDOT’s rating.', 'sidewalks', 'See the worst blocks') + row('Traffic cameras', num(s.live), (s.cameras > s.live ? num(s.cameras - s.live) + ' more being set up. ' : '') + num(s.humps) + ' speed humps.', 'speed', 'See speed and cameras') +
      row('Streets with bus lanes', num(s.busStreets.length), 'Parts of ' + st + '.', 'bikes', 'See bike and bus lanes') + row('Unfinished street projects', num(s.work), 'Repaving, sidewalks, crosswalks and bus priority.', 'work', 'See planned work') + row('Open requests to DDOT', num(s.open), 'Signs, signals, potholes, sidewalks and more.', 'asks', 'See requests') + '</dl></section>' +
      '<section class="block"><h2>Crossings with the most injury crashes</h2><p>Since ' + s.first + '. Busy crossings tend to have more crashes because more people use them.</p><div class="scroll"><table><thead><tr><th>Crossing</th><th class="num">Injury crashes</th><th class="num">Someone walking hurt</th><th class="num">Someone biking hurt</th><th>Walkers go first</th><th>District</th></tr></thead><tbody>' + s.top.map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td class="num"><b>' + num(r.hurt) + '</b></td><td class="num">' + num(r.walk) + '</td><td class="num">' + num(r.bike) + '</td><td>' + (!r.signal ? 'No signal' : r.head ? 'Yes' : 'No') + '</td><td>' + r.smd.join(', ') + '</td></tr>'; }).join('') + '</tbody></table></div><p class="fine"><a href="' + U + '#maps">See every injury crash on the map</a></p></section>';
  }
  var DOTS = ['#7a1f2b', '#c8632f', '#3b6a3e', '#8fae3f', '#2c5c74', '#5fa3c4', '#d9a11f', '#5c3350'];
  function placesPage(t) {
    var dots = []; t.places.forEach(function (g, i) { g.list.forEach(function (p) { if (p.x) dots.push({ x: p.x, y: p.y, name: g.kind + ': ' + p.name, c: DOTS[i] }); }); });
    return '<div class="two pl"><div class="map">' + map({ color: '#dde5ea', dots: dots }) + '</div><div><p class="big"><strong>' + num(t.people) + '</strong> people live in Columbia Heights, in <strong>' + num(t.homes) + '</strong> homes.</p><p style="margin:12px 0 26px;color:var(--soft)">Counts are from the 2020 Census. Point to a dot to see its name.</p><div class="places">' +
      t.places.map(function (g, i) { return '<section><h3><span class="dot" style="--d:' + DOTS[i] + '"></span>' + g.kind + ' (' + g.list.length + ')</h3><ul>' + g.list.map(function (p) { return '<li>' + esc(p.name) + '<span>' + p.smd + '</span></li>'; }).join('') + '</ul></section>'; }).join('') + '</div></div></div>';
  }
  // ---- health and homelessness ----
  function estTable(est, k) {
    if (!est || !est.length) return '<p>CDC’s estimates did not load. Try again in a few minutes.</p>';
    return '<div class="scroll"><table><thead><tr><th>Among adults</th><th class="barc"></th><th class="num">Columbia Heights</th><th class="num">All of DC</th></tr></thead><tbody>' + est.map(function (m) { return '<tr><td>' + m.name + '</td><td class="barc"><span class="b" style="width:' + (m.here / 40 * 100).toFixed(1) + '%"></span></td><td class="num"><b>' + m.here.toFixed(1) + '%</b></td><td class="num">' + m.dc.toFixed(1) + '%</td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function help(title, rows) { return '<aside class="help"><h2>' + title + '</h2><dl>' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>'; }).join('') + '</dl></aside>'; }
  function healthPage(t) {
    var o = cfg.overdose, a = o.nonfatal[0], d = o.nonfatal[2], cell = function (v) { return typeof v === 'number' ? num(v) : v; };
    var rows = function (l) { return l.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><b>' + cell(r[1]) + '</b></td><td class="num">' + cell(r[2]) + '</td></tr>'; }).join(''); };
    return '<div class="two"><div><p class="big">DC Health counted <strong>' + num(a[1]) + '</strong> non-fatal opioid overdoses in Columbia Heights from ' + o.latest + ', the ' + o.rank + '. The count for ' + o.year + ' was ' + num(a[2]) + '. Between the same two periods, the count for all of DC fell ' + Math.round((d[2] - d[1]) / d[2] * 100) + '%.</p>' +
      '<div class="scroll" style="margin-top:22px"><table><thead><tr><th>Non-fatal overdoses</th><th class="num">' + o.latest + '</th><th class="num">All of ' + o.year + '</th></tr></thead><tbody>' + rows(o.nonfatal) + '</tbody></table></div><div class="scroll" style="margin-top:22px"><table><thead><tr><th>Overdose deaths</th><th class="num">' + o.fatalSpan + '</th><th class="num">All of ' + o.year + '</th></tr></thead><tbody>' + rows(o.fatal) + '</tbody></table></div>' +
      '<p class="fine">The two periods share a month or more. Death counts run about 90 days behind. Read from DC Health’s dashboard, posted ' + o.posted + '.</p></div>' +
      help('Need help now?', [['Mental health or drug crisis', 'Call or text <a href="tel:988">988</a>, any hour'], ['Someone may be overdosing', 'Call <a href="tel:911">911</a>'], ['Get connected to care', 'DC’s Access HelpLine, <a href="tel:18887934357">1-888-793-4357</a>'], ['Free naloxone, picked up or delivered', 'Text LiveLongDC to <a href="sms:888811">888-811</a>']]) + '</div>' +
      '<section class="block"><h2>Health of adults who live here</h2><p>CDC estimates from ' + (t.est && t.est[0] ? t.est[0].year : 'its latest') + ' survey data. Treat small gaps as no difference.</p>' + estTable(t.est) + '</section>';
  }
  function homelessPage(t) {
    var o = cfg.homeless;
    return '<div class="two"><div><p class="big"><strong>' + num(o.total) + '</strong> people were homeless across DC on one night, ' + o.night + '. That is ' + num(o.total - o.prior) + ' more than in ' + (+o.night.slice(-4) - 1) + ' (up ' + ((o.total - o.prior) / o.prior * 100).toFixed(1) + '%). We found no published count for Columbia Heights.</p>' +
      '<div class="scroll" style="margin-top:22px"><table><thead><tr><th>Where people were that night, all of DC</th><th class="num">People</th></tr></thead><tbody>' + o.rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="num"><b>' + num(r[1]) + '</b></td></tr>'; }).join('') + '</tbody></table></div><p class="fine">' + num(o.inFamilies) + ' of them were adults and children in ' + num(o.families) + ' families.</p></div>' +
      help('Someone needs shelter?', [['Shelter Hotline', '<a href="tel:12023997093">(202) 399-7093</a>, or call <a href="tel:311">311</a>. It can send a ride to shelter.'], ['Someone’s life is in danger', 'Call <a href="tel:911">911</a>'], ['Report an encampment', '<a href="mailto:encampment.reports@dc.gov">encampment.reports@dc.gov</a> or <a href="tel:12027277973">(202) 727-7973</a>']]) + '</div>' +
      '<section class="block"><h2>Neighbors struggling with bills</h2><p>CDC estimates for adults who live in Columbia Heights, from ' + (t.est && t.est[0] ? t.est[0].year : 'recent') + ' survey data. “Housing insecurity” means not being able to pay the mortgage, rent or utility bills at some point.</p>' + estTable(t.est) + '</section>' +
      '<section class="block"><h2>Encampments</h2><p>DC listed ' + num(o.clearings) + ' encampment cleanups and closures in ' + o.clearingsYear + '. ' + (o.clearingsHere ? num(o.clearingsHere) + ' were' : 'None of the listed locations was') + ' in Columbia Heights. DC posts <a href="' + o.clearingsSource + '">each month’s schedule</a>.</p></section>';
  }

  // ---- find your district ----
  var pick = null, note = '';
  function finder() {
    return '<section class="band" id="district"><div class="wrap"><div class="pickmap" data-f="round">' + round() + '</div><div><h2>Find your district</h2><p data-f="people">' + people() + ' Type your address or choose a district on the map to see its numbers.</p>' +
      '<form class="find" data-form="find"><label for="addr">Street address</label><div><input id="addr" name="addr" autocomplete="street-address" placeholder="1400 Irving Street NW" required><button>Find</button></div></form><div data-f="pick" role="status">' + pickPanel() + '</div></div></div></section>';
  }
  function seats() { return cfg.terms.filter(function (t) { return +new Date(t.starts) <= Date.now(); }).pop().seats; }
  function rep(who) {   // a seat with no one in it sends people to the whole commission
    return who.vacant ? '<p>Commissioner: <b>vacant ' + who.vacant + '</b>. Until then, write to the full commission at <a href="mailto:1A@anc.dc.gov" translate="no">1A@anc.dc.gov</a>.</p>'
      : '<p>Commissioner <span translate="no">' + who + '</span>, <a href="mailto:' + pick + '@anc.dc.gov" translate="no">' + pick + '@anc.dc.gov</a></p>';
  }
  function pickPanel() {
    if (!pick) return note ? '<p class="found">' + note + '</p>' : '';
    var rows = ['safer', 'streets', 'services', 'cleaner', 'greener', 'housing', 'economy'].map(function (k) { var t = get(k); return t && t.smd ? '<tr><td><a href="#/' + k + '">' + T[k].unit[1].charAt(0).toUpperCase() + T[k].unit[1].slice(1) + '</a></td><td class="num"><b>' + num(t.smd[pick] || 0) + '</b></td><td class="num">' + num(t.smdPrior[pick] || 0) + '</td></tr>' : ''; }).join('');
    return '<div class="found">' + (note ? '<p>' + note + '</p>' : '') + '<h3>District ' + pick + '</h3>' + rep(seats()[pick]) + (rows ? '<table><thead><tr><th>In this district</th><th class="num">' + year + '</th><th class="num">' + (full() ? year - 1 : 'Same dates, ' + (year - 1)) + '</th></tr></thead><tbody>' + rows + '</tbody></table>' : '') + '</div>';
  }
  function choose(id, n) { pick = id; note = n || ''; var e = $('[data-f="pick"]'); if (e) e.innerHTML = pickPanel(); paintMap(); }
  // DC's own address list says which district each address is in. The address goes to DC's server and nowhere else.
  function tidyAddress(v) {
    var LONG = { ST: 'STREET', AVE: 'AVENUE', AV: 'AVENUE', RD: 'ROAD', PL: 'PLACE', TER: 'TERRACE', TERR: 'TERRACE', CT: 'COURT', DR: 'DRIVE', LN: 'LANE', SQ: 'SQUARE', NORTHWEST: 'NW' };
    v = v.toUpperCase().replace(/[^A-Z0-9 #]/g, ' ').replace(/\b(WASHINGTON|DC|D C|200\d\d)\b.*$/, '').replace(/\b(APT|UNIT|SUITE|STE|FLOOR|FL)\b.*$|#.*$/, '').replace(/\s+/g, ' ').trim();
    var w = v.split(' ').map(function (x, i) { return i > 1 && LONG[x] || x; }), end = w.indexOf('NW'); if (end > 0) w = w.slice(0, end + 1);
    return w.join(' ');
  }
  async function lookup(v) {
    var a = tidyAddress(v), e = $('[data-f="pick"]');
    if (!/^\d+ .*[A-Z0-9]/.test(a)) { pick = null; note = 'Enter a house number and street, such as 1400 Irving Street NW.'; e.innerHTML = pickPanel(); return paintMap(); }
    e.innerHTML = '<p class="found">Looking up ' + esc(a) + '</p>';
    try {
      var j = await CHData.getJson(cfg.base + cfg.layers.addresses + '/query', { where: "ADDRESS LIKE '" + a + "%'", outFields: 'ADDRESS,SMD', returnGeometry: 'false', resultRecordCount: 20 }, cfg);
      var hits = (j.features || []).map(function (f) { return { a: f.attributes.ADDRESS, d: String(f.attributes.SMD || '').replace(/^SMD\s*/, '') }; }), here = hits.filter(function (h) { return seats()[h.d]; })[0], hit = here || hits[0];
      if (!hit) { pick = null; note = 'DC’s address list has no match for ' + esc(a) + '. Check the spelling, or choose a district on the map.'; }
      else if (!here) { pick = null; note = esc(nice1(hit.a)) + ' is in district ' + hit.d + ', outside ANC 1A.'; }
      else { return choose(here.d, esc(nice1(here.a)) + ' is in this district.'); }
    } catch (x) { pick = null; note = 'DC’s address lookup did not answer. Try again, or choose a district on the map.'; }
    e = $('[data-f="pick"]'); if (e) e.innerHTML = pickPanel(); paintMap();
  }
  function nice1(a) { return a.toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }).replace(/(\d)(St|Nd|Rd|Th)\b/g, function (m, d, s) { return d + s.toLowerCase(); }).replace(/\b(Nw|Ne|Sw|Se)\b/, function (m) { return m.toUpperCase(); }); }

  // ---- tell us, and common questions ----
  function tellUs() {
    return '<section class="tell" id="feedback"><div class="wrap"><div><h2>Tell us how we’re doing</h2><p>Is a number wrong, or is something missing? Your message goes to Commissioner <span translate="no">Anthony Thomas-Davis</span>, who runs this site.</p><p>This is not for service requests. To report a problem on your block, <a href="https://311.dc.gov">use 311</a>.</p></div>' +
      '<form data-form="tell"><label for="what">What is this about?</label><select id="what" name="what"><option>A number looks wrong</option><option>Something I would like to see here</option><option>A question</option><option>Trouble using the site</option></select><label for="msg">Your message</label><textarea id="msg" name="msg" rows="5" required></textarea><button class="btn">Write the email</button><p class="fine">This opens your email app with the message filled in. You can also write to <a href="mailto:' + cfg.feedback + '" translate="no">' + cfg.feedback + '</a>.</p></form></div></section>';
  }
  var QA = [
    ['Where do these numbers come from?', 'Mostly from records DC agencies publish on <a href="https://opendata.dc.gov">Open Data DC</a>. Health estimates come from the CDC. Each topic page names its source, and the <a href="#/about">About page</a> explains how things are counted.'],
    ['How often are they updated?', 'Once a day, from whatever DC has posted. Some agencies run a few days behind. Overdose and homelessness counts are updated manually because those data are not located in Open Data DC yet, and each shows its latest entry date. The DC economy page adds most figures when their sources publish them.'],
    ['Why is a number different from one I saw somewhere else?', 'Usually because of the area or the dates. These pages cover only the ten districts of ANC 1A, while many reports use wards or ZIP codes. DC also corrects its records after posting them.'],
    ['If a number went up, does that mean things got worse?', 'Not always. More 311 requests can mean more problems, or more neighbors speaking up. Comparing with all of DC, shown on each topic page, helps you tell a local change from a citywide one.'],
    ['How do I report a problem on my block?', 'Call 311 or go to <a href="https://311.dc.gov">311.dc.gov</a>. In an emergency, call 911. This site shows requests but cannot take them. You can also <a href="#/district">contact your Commissioner</a> and share the problem with them.'],
    ['Who is my commissioner?', 'Type your address under <a href="#/district">Find your district</a>. Each of the ten districts elects one Advisory Neighborhood Commissioner.'],
    ['Can I read this in another language?', 'Yes. Choose from the Language menu at the top of any page, here or on any of our dashboards. Your choice stays with you from one to the next. Google translates the page by computer, so there may be mistakes.'],
    ['Can I download the data?', 'Yes. Every topic with yearly figures has a “Download these figures” button, and the <a href="#/scorecard">scorecard</a> downloads as one table.'],
    ['I need help using this site, or a different format. Who do I contact?', 'Write to <a href="mailto:' + cfg.feedback + '" translate="no">' + cfg.feedback + '</a>. Say what format you need and, if you use one, which assistive technology.']
  ];
  function questions() {
    return '<section class="qa" id="questions"><div class="wrap"><h2>Common questions</h2>' + QA.map(function (q) { return '<details><summary>' + q[0] + '</summary><p>' + q[1] + '</p></details>'; }).join('') + '</div></section>';
  }
  // every measure in one list: [label, this year, last year or null, note]
  function measures(k, t) {
    var r = [];
    if (T[k].unit) { var u = T[k].unit[1]; r.push([u.charAt(0).toUpperCase() + u.slice(1), t.n, t.prior]); }
    if (k === 'safer') r.push(['Violent crimes', t.violent.n, t.violent.prior], ['Property crimes', t.property.n, t.property.prior]);
    if (k === 'streets') r.push(['People hurt or killed in crashes', t.injured.n, t.injured.prior], ['People killed', t.dead.n, t.dead.prior], ['People hurt while walking', t.hurt[1].n, t.hurt[1].prior], ['People hurt while biking', t.hurt[2].n, t.hurt[2].prior], ['Bikeshare docks', t.docks], ['Bus stops', t.bus], ['Miles of street with a bike lane', t.laneMiles]);
    if (k === 'cleaner') t.parts.forEach(function (p) { r.push([p.name, p.n, p.prior]); });
    if (k === 'greener') r.push(['Street trees standing', t.standing], ['Ground shaded by trees, 2020 beside 2015', t.canopy.pct, t.canopy.pct15, '%']);
    if (k === 'services') r.push(['Open and past due today', t.overdue], ['Past due today by more than a year', t.overYear]);
    if (k === 'housing') r.push(['Affordable homes finished since 2015', t.done], ['Affordable homes planned', t.planned], ['Vacant or blighted buildings', t.vacant]);
    if (k === 'economy') r.push(['Active business licenses', t.active], ['Active liquor licenses', t.liquor]);
    if (k === 'services' && t.ontime && t.ontime.due) r.push(['Finished by DC’s due date', Math.round(t.ontime.met / t.ontime.due * 100), t.ontime.dueP ? Math.round(t.ontime.metP / t.ontime.dueP * 100) : null, '%']);
    if (k === 'health') { var o = cfg.overdose; r.push(['Non-fatal opioid overdoses, latest 12 months beside all of ' + o.year, o.nonfatal[0][1], o.nonfatal[0][2]]); }
    if (k === 'homeless') r.push(['People homeless across DC, one night in winter', cfg.homeless.total, cfg.homeless.prior]);
    if (t.est) t.est.forEach(function (m) { r.push(['Adults: ' + m.name.charAt(0).toLowerCase() + m.name.slice(1) + ', estimate', m.here, null, '%', m.dc + '%']); });
    if (T[k].unit && t.city) r[0][4] = X.change(t.city);
    if (k === 'community') { r.push(['Residents, 2020', t.people], ['Homes, 2020', t.homes]); t.places.forEach(function (g) { r.push([g.kind, g.list.length]); }); }
    return r;
  }
  function scorecard() {
    document.title = 'Scorecard | Columbia Heights Data';
    var any = get('services') || get('safer');
    main.innerHTML = '<div class="wrap plain"><h1>Neighborhood scorecard</h1><p class="lead">Every measure on this site. Where DC keeps dates, each year is set beside the same dates a year earlier. Where it only keeps a current list, you see today’s count.</p><div class="ctl" style="margin-top:16px">' + yearPick() + (any ? '<button class="btn" data-act="csv">Download the table</button>' : '') + '</div><div class="scroll"><table class="score"><thead><tr><th>Measure</th><th class="num">' + year + '</th><th class="num">' + (full() ? year - 1 : 'Same dates, ' + (year - 1)) + '</th><th class="num">Change</th><th class="num">All of DC</th></tr></thead>' + ORDER.map(function (k) {
      var t = get(k), h = '<tbody><tr><th colspan="5"><a href="#/' + k + '" style="color:' + T[k].color + '">' + T[k].name + '</a></th></tr>';
      if (!t) return h + '<tr><td colspan="5" class="wait">' + (err(k) ? 'DC’s records did not load.' : 'Loading') + '</td></tr></tbody>';
      return h + measures(k, t).map(function (m) {
        var two = m[2] != null, d = two ? Math.round((m[1] - m[2]) * 10) / 10 : 0, u = m[3] || '';
        return '<tr><td>' + esc(m[0]) + '</td><td class="num"><b>' + num(m[1]) + u + '</b></td><td class="num">' + (two ? num(m[2]) + u : '') + '</td><td class="num">' + (two ? (d > 0 ? '+' : d < 0 ? '−' : '') + num(Math.abs(d)) + (u ? ' points' : m[2] >= 20 && d ? ' (' + Math.round(Math.abs(d) / m[2] * 100) + '%)' : '') : '') + '</td><td class="num">' + (m[4] || '') + '</td></tr>';
      }).join('') + '</tbody>'; }).join('') + '</table></div></div>';
  }
  // the answer to one of the common questions, so the home page and this page always say the same thing
  function answer(start) { return QA.filter(function (q) { return q[0].indexOf(start) === 0; })[0][1]; }
  function about() {
    document.title = 'About | Columbia Heights Data'; var s = S[year], mail = '<a href="mailto:' + cfg.feedback + '" translate="no">' + cfg.feedback + '</a>';
    var ask = function (q, a) { return '<section><h3>' + q + '</h3>' + a.map(function (x) { return x.charAt(0) === '<' && !/^<(a|b|span)/.test(x) ? x : '<p>' + x + '</p>'; }).join('') + '</section>'; };
    var part = function (name, items) { return '<section class="part"><div class="wrap"><h2>' + name + '</h2><div class="asks">' + items.join('') + '</div></div></section>'; };
    main.innerHTML = '<section class="intro"><div class="wrap"><h1><span class="hi">About</span>Columbia Heights Data</h1><div class="rule"></div><p>How the neighborhood is doing, in numbers anyone can check.</p></div></section>' + SWOOSH +
      part('This site', [
        ask('Why does this site exist?', ['To make it easier to see how Columbia Heights is doing. DC publishes a lot of information, but it is spread across many agencies, and much of it covers the whole city or a whole ward.', 'This site picks out the records for our ten districts and puts them in one place, so neighbors, commissioners and agencies can start from the same numbers.']),
        ask('Who runs it?', ['This data hub is an initiative of ANC 1A. Commissioner <span translate="no">Anthony Thomas-Davis</span>, who represents District 1A06 and chairs the Commission’s planning committee, developed and maintains the site with Commission input and resident feedback. Most data come from DC agencies, but the agencies do not administer this site.']),
        ask('What can I find here?', ['Facts and figures on ten parts of neighborhood life, from safety and housing to trees and health. Most topics set each year’s count beside the one before, with a map of the ten districts and a comparison with all of DC where the records allow it. The <a href="#/scorecard">scorecard</a> puts every measure in one table. ' + 'These dashboards go further:',
          '<ul class="go">' + BOARDS.filter(function (b) { return b[0] !== 'c'; }).map(function (b) { return '<li><a href="' + b[3] + '">' + b[1] + '</a><span>' + b[2] + '</span></li>'; }).join('') + '</ul>']),
        ask('What counts as Columbia Heights?', ['The ten Single Member Districts of Advisory Neighborhood Commission 1A, using the lines in effect since 2023. A record belongs to the neighborhood if its map point falls inside those lines, or exactly on them.', 'Crime reports are the exception: MPD assigns each one to an ANC, and its label is used.'])
      ]) +
      part('The numbers', [
        ask('Where do these numbers come from?', ['Mostly from records DC agencies publish on <a href="https://opendata.dc.gov">Open Data DC</a>, counted for this neighborhood. The few figures that are estimates, or that DC adds up itself, are labeled on the page. Every source is listed at the bottom of this page.']),
        ask('How do you decide what to include?', ['A measure needs a public source that covers an area as small as Columbia Heights and gets updated. A few citywide figures, such as the yearly homelessness count, are here because no neighborhood figure exists. Those are labeled as covering all of DC. One page, <a href="#/dc-economy">DC’s economy</a>, is about the whole city on purpose, because jobs and the city budget shape what happens here.']),
        ask('How often are they updated?', [answer('How often'), '<p data-f="made">' + (s && s.made ? 'The figures you are looking at were counted on ' + day(s.made) + ' from DC’s live records.' : 'Figures are being counted now.') + '</p>']),
        ask('How are two years compared?', ['During the year, each count runs from January 1 to the newest record DC has posted, and is set beside the same dates a year earlier. Each January the site stays on the year that just ended until February, because a few days is too little to compare. DC posts the last records for that year days or weeks late, so each topic is compared only through its newest record until DC starts posting the new year.']),
        ask('How does the comparison with all of DC work?', ['Citywide changes use the same records and the same dates. Columbia Heights’ share of DC’s residents comes from the 2020 Census. For 311, a request counts as finished on time if DC closed it by the due date DC set.']),
        ask('If a number went up, does that mean things got worse?', [answer('If a number went up'), 'That is why this site does not mark changes as good or bad. Some speak for themselves, like more trees planted or more crashes, but many could go either way.']),
        ask('Why is a number different from one I saw somewhere else?', [answer('Why is a number different')]),
        ask('Where do the health and homelessness figures come from?', ['Overdose counts come from DC Health’s dashboard, and homelessness counts from DC’s yearly one-night count. They were last checked on ' + day(cfg.overdose.checked + 'T12:00:00') + '. The adult health figures are CDC estimates by census tract.']),
        ask('How can I check a number?', ['Each topic page names its source and links to it, and most let you download the figures. If DC’s records do not load, the page says so. If a number looks wrong to you, write to ' + mail + '.']),
        ask('What is missing?', ['Police and fire response times, behavioral health caseloads, ambulance calls other than overdoses, and Metro and bus ridership are not included, because DC does not publish them for areas this small in a form this site can read.', 'Gunshot sensor records are left out because the newest one was three months old when this site was built in December 2026.'])
      ]) +
      part('Using the site', [
        ask('How do I report a problem on my block?', [answer('How do I report')]),
        ask('Who is my commissioner?', [answer('Who is my commissioner')]),
        ask('Can I read this in another language?', [answer('Can I read this')]),
        ask('Can I download the data?', [answer('Can I download')]),
        ask('I need help using this site, or a different format. Who do I contact?', [answer('I need help')])
      ]) +
      '<section class="part src"><div class="wrap"><h2>Sources</h2><div class="scroll"><table><thead><tr><th>Topic</th><th>Source</th><th>Newest record</th></tr></thead><tbody>' + PAGES.map(function (k) { var t = get(k); return '<tr><td><a href="#/' + k + '">' + T[k].name + '</a></td><td><a href="' + T[k].source[1] + '">' + T[k].source[0] + '</a></td><td>' + (t && t.through ? (t.whole ? 'Full year' : day(t.through)) : k === 'community' ? 'Varies by list' : k === 'health' ? 'Overdoses through ' + cfg.overdose.latest.split(' to ')[1] : k === 'homeless' ? cfg.homeless.night : T[k].newest || '') + '</td></tr>'; }).join('') + '</tbody></table></div></div></section>' + neighbors();
  }
  // a street of neighbors to close the page
  function neighbors() {
    var g = '', kinds = ['gable', 'cornice', 'turret', 'mansard', 'porch', 'gable', 'cornice', 'turret', 'porch', 'mansard', 'gable', 'cornice', 'turret', 'mansard', 'porch', 'gable', 'cornice', 'turret'], C = ['#1c8c8a', '#fffaf0', '#d2553a', '#922f67', '#fffaf0', '#f0a83a'], P = ['#1e2747', '#922f67', '#fff', '#1c8c8a', '#d2553a'];
    kinds.forEach(function (k, i) { var f = C[i % 6], pale = f === '#fffaf0'; g += H.house(k, i * 81 - 8, 80, [150, 178, 164, 186, 138, 168, 154][i % 7], 236, { fill: f, stroke: '#1e2747', sw: 2, win: pale ? '#c9d3e6' : f === '#f0a83a' ? '#fff' : '#f8c96f', winStroke: 1, door: pale ? '#d2553a' : '#1e2747', roof: '#1e2747', floor: 38 }); });
    [40, 98, 236, 290, 330, 470, 610, 662, 800, 846, 902, 1050, 1180, 1226, 1370].forEach(function (x, i) { var q = [1, 1.1, .72, 1.06, .96, 1.12, 1, .7, 1.08, .98, .74, 1.1, .95, 1.08, 1][i], y = 252, n = function (v) { return +(v * q).toFixed(1); }; g += '<g fill="' + P[(i * 2 + (i > 6 ? 1 : 0)) % 5] + '" stroke="#1e2747" stroke-width="2.5"><circle cx="' + x + '" cy="' + (y - n(78)) + '" r="' + n(12) + '"/><path d="M' + (x - n(18)) + ' ' + y + 'V' + (y - n(44)) + 'c0-' + n(11) + ' ' + n(7) + '-' + n(17) + ' ' + n(18) + '-' + n(17) + 's' + n(18) + ' ' + n(6) + ' ' + n(18) + ' ' + n(17) + 'V' + y + 'z"/></g>'; });
    return '<div class="row" aria-hidden="true"><svg viewBox="0 0 1440 260" preserveAspectRatio="xMidYMax slice"><path fill="#cfe0e4" d="M0 0h1440v260H0z"/>' + g + '<path fill="#161d38" d="M0 251h1440v9H0z"/></svg></div>';
  }
  function route(quiet) {
    var k = location.hash.replace(/^#\/?/, '') || 'home', y = window.scrollY;
    if (T[k]) topic(k); else if (k === 'scorecard') scorecard(); else if (k === 'about') about(); else if (k === 'food') CHFood.show(main); else home();
    var jump = { dashboards: 'dashboards', district: 'district', questions: 'questions', feedback: 'feedback' }[k];
    $$('nav#nav > a').forEach(function (a) { var h = a.getAttribute('href').slice(2); if (h === (k === 'home' ? '' : k)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (quiet === true) window.scrollTo(0, y);
    else if (jump && $('#' + jump)) $('#' + jump).scrollIntoView(); else { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, 0); document.documentElement.style.scrollBehavior = ''; }
    close(); tip();
  }
  // one topic's figures arrived: update only what is on screen
  function fill(k) {
    var p = location.hash.replace(/^#\/?/, '') || 'home', set = function (f, h) { var e = $('[data-f="' + f + '"]'); if (e) e.innerHTML = h; };
    if (p === k || p === 'scorecard' || p === 'about') return route(true);
    if (T[p]) return;
    set('c-' + k, circleFact(k)); if (k === 'services') { set('street', heroStreet()); set('asof', asof()); } if (k === 'community') set('people', people() + ' Type your address or choose a district on the map to see its numbers.'); set('pick', pickPanel()); set('news', news());
  }
  function paintMap() { var e = $('[data-f="round"]'); if (e) e.innerHTML = round(); }

  // ---- interactions ----
  var tipEl = $('#tip');
  function tip(el, x, y) {
    if (!el) { tipEl.hidden = true; return; }
    tipEl.textContent = el.getAttribute('data-tip'); tipEl.hidden = false;
    if (x == null) { var b = el.getBoundingClientRect(); x = b.left + b.width / 2; y = b.top + 8; }
    var r = tipEl.getBoundingClientRect(); tipEl.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 14)) + 'px'; tipEl.style.top = Math.max(8, y - r.height - 12) + 'px';
  }
  var hot = function (id) { $$('.hot').forEach(function (e) { e.classList.remove('hot'); }); if (id) $$('[data-smd="' + id + '"]').forEach(function (e) { e.classList.add('hot'); if (e.tagName === 'path') e.parentNode.insertBefore(e, $('text', e.parentNode)); }); };
  main.addEventListener('pointermove', function (e) { var t = e.target.closest('[data-tip]'); tip(t, e.clientX, e.clientY); var s = e.target.closest('[data-smd]'), id = s && s.getAttribute('data-smd'); if (id !== hot.id) { hot.id = id; hot(id); } });
  main.addEventListener('pointerleave', function () { tip(); hot(); hot.id = null; });
  main.addEventListener('focusin', function (e) { tip(e.target.closest('[data-tip]')); }); main.addEventListener('focusout', function () { tip(); });
  addEventListener('scroll', function () { tip(); }, { passive: true });
  function shut() { $$('.drop').forEach(function (d) { d.classList.remove('open'); $('button', d).setAttribute('aria-expanded', 'false'); }); }
  function close() { shut(); $('#nav').classList.remove('open'); $('.burger').setAttribute('aria-expanded', 'false'); }
  $('#topicmenu').innerHTML = PAGES.map(function (k) { return '<a href="#/' + k + '">' + icon(k) + T[k].name + '</a>'; }).join('');
  $$('.drop>button').forEach(function (b) { b.onclick = function () { var d = b.parentNode, o = !d.classList.contains('open'); shut(); d.classList.toggle('open', o); b.setAttribute('aria-expanded', o); }; });
  $('.burger').onclick = function () { var o = $('#nav').classList.toggle('open'); this.setAttribute('aria-expanded', o); };
  document.addEventListener('click', function (e) { if (!e.target.closest('.drop')) shut(); var a = e.target.closest('a[href="' + location.hash + '"]'); if (a) { close(); if (location.hash.length > 2) route(); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(); tip(); } });
  main.addEventListener('submit', function (e) {
    var f = e.target.dataset.form; if (!f) return; e.preventDefault();
    if (f === 'find') lookup(e.target.addr.value);
    if (f === 'tell') location.href = 'mailto:' + cfg.feedback + '?subject=' + encodeURIComponent('Columbia Heights Data: ' + e.target.what.value) + '&body=' + encodeURIComponent(e.target.msg.value + '\n\nSent from ' + location.href.split('?')[0]);
  });
  main.addEventListener('keydown', function (e) { var p = e.target.closest('[data-pick]'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(p.dataset.pick); var n = $('[data-pick="' + pick + '"]'); if (n) n.focus(); } });
  main.addEventListener('click', function (e) { var p = e.target.closest('[data-pick]'); if (p) choose(p.dataset.pick); });
  main.addEventListener('change', function (e) { if (e.target.dataset.act === 'year') { year = +e.target.value; route(true); if (!S[year] || !Object.keys(S[year].topics).length) live(year); } });
  main.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'retry') { S[year].errors = {}; live(year); route(true); }
    if (b.dataset.act === 'csv') csv(b.dataset.k);
    if (b.dataset.act === 'wards') { e.preventDefault(); e.stopPropagation(); $('#wards').scrollIntoView(); }
  });
  function csv(k) {
    if (k && T[k].csv) return save(T[k].csv(), k);
    var rows = [['Topic', 'Measure', String(year), 'Same dates ' + (year - 1), 'Through', 'All of DC']];
    (k ? [k] : ORDER).forEach(function (q) {
      var t = get(q); if (!t) return; var th = t.through ? day(t.whole ? t.through - 1 : t.through) : '';
      measures(q, t).forEach(function (m) { rows.push([T[q].name, m[0], m[1], m[2] == null ? '' : m[2], th, m[4] || '']); });
      if (k) { (t.parts || []).forEach(function (p) { if (q !== 'cleaner') rows.push([T[q].name, p.name, p.n, p.prior, th]); }); (t.months || []).forEach(function (v, i) { rows.push([T[q].name, FULL[i], v == null ? '' : v, t.before[i], '']); }); Object.keys(t.smd || {}).sort().forEach(function (s) { rows.push([T[q].name, 'District ' + s, t.smd[s], (t.smdPrior || {})[s] || 0, th]); }); if (q === 'community') t.places.forEach(function (g) { g.list.forEach(function (p) { rows.push([g.kind, p.name, '', '', p.smd]); }); }); }
    });
    save(rows, (k || 'scorecard') + '-' + year);
  }
  function save(rows, name) {
    var text = rows.map(function (r) { return r.map(function (v) { v = String(v); if (/^[=+@\-]/.test(v) && isNaN(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = 'columbia-heights-' + name + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  addEventListener('hashchange', route);
  boot();
})();
