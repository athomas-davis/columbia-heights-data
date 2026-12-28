(function () {
  var cfg = CH_CFG, H = CHHouses, X = CHTopics, T = X.T, num = X.num, esc = X.esc, day = X.day, ORDER = CHData.TOPICS;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var api = CHData.make(cfg), thisYear = new Date().getFullYear(), year = CHData.defaultYear(cfg), main = document.getElementById('main');
  var S = {}, smds = null, busy = {};       // S[year] = { topics, errors, made }
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var get = function (k) { return S[year] && S[year].topics[k]; }, err = function (k) { return S[year] && S[year].errors && S[year].errors[k]; };
  var icon = function (k) { return '<span class="ic" style="--t:' + T[k].color + '">' + T[k].icon + '</span>'; };

  // ---- loading ----
  // Order of preference: the daily copy published with the site, a copy this browser made in the
  // last few hours, then DC directly. Older copies are shown while newer figures load.
  function keep() { try { localStorage.setItem('chdata4', JSON.stringify({ S: S, smds: smds })); } catch (e) {} }
  function kept() { try { return JSON.parse(localStorage.getItem('chdata4')); } catch (e) { return null; } }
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
        // a topic that failed keeps its older figures, if there are any
        if (v) { next.topics[k] = v; if (had) had.topics[k] = v; } else { next.errors[k] = e; if (had && had.topics[k]) next.topics[k] = had.topics[k]; }
        if (y === year) fill(k);
      });
      S[y] = next; keep();
    } catch (e) { ORDER.forEach(function (k) { if (!S[y].topics[k]) S[y].errors[k] = e.message; }); if (y === year) ORDER.forEach(fill); }
    busy[y] = 0;
  }

  // ---- drawings ----
  function heroStreet() {
    var t = get('services'), W = 740, HT = 330, base = 318, gap = 4, w = (W - 11 * gap) / 12, top = 66;
    var max = t ? Math.max.apply(0, t.months.concat(t.before).filter(function (v) { return v != null; })) : 1, k = (base - top) / max, out = '', last = t ? t.months.filter(function (v) { return v != null; }).length - 1 : -1;
    for (var i = 0; i < 12; i++) {
      var x = i * (w + gap), v = t && t.months[i];
      if (t && v == null) { out += '<path d="M' + x + ' ' + (base - 3) + 'h' + w + '" stroke="#7a1f2b" stroke-width="2" stroke-dasharray="4 5"/>'; continue; }
      var h = t ? Math.max(v * k, 14) : 120, now = i === last && !(t && t.whole);
      out += '<g class="h' + (now ? ' now' : '') + '"' + (t ? ' tabindex="0" role="img" data-tip="' + esc(FULL[i] + (now ? ' so far' : '') + ': ' + num(v) + ' requests in ' + year + ', ' + num(t.before[i]) + ' in ' + (now ? 'all of ' + FULL[i] + ' ' : '') + (year - 1)) + '" aria-label="' + esc(FULL[i] + ', ' + num(v) + ' requests') + '"' : '') + (t ? ' style="animation-delay:' + i * 35 + 'ms"' : ' opacity=".35"') + '>' +
        H.house(H.KINDS[i], x, w, h, base, { fill: now ? '#e0793f' : '#fffaf0', stroke: '#45101a', sw: 2.1, win: now ? '#ffd685' : '#f3b98f', winStroke: 1, door: now ? '#45101a' : '#7a1f2b', roof: now ? '#c8632f' : '#d98a5e', floor: 33 }) + '</g>';
    }
    if (t) {
      var pts = t.before.map(function (v, i) { return [(i * (w + gap) + w / 2).toFixed(1), (base - v * k).toFixed(1)]; }), d = 'M' + pts.map(function (p) { return p.join(' '); }).join('L');
      out += '<g pointer-events="none"><path d="' + d + '" fill="none" stroke="#ffd685" stroke-width="9" stroke-linejoin="round"/><path d="' + d + '" fill="none" stroke="#26303b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>' + pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5.5" fill="#fff" stroke="#26303b" stroke-width="3"/>'; }).join('') + '</g>';
    }
    out += '<path d="M-2000 ' + base + 'H3000" stroke="#45101a" stroke-width="3"/>';
    return '<div class="key">' + (t ? '<span>Each house is a month of 311 requests in ' + year + '</span><span><i style="width:24px;height:4px;background:#26303b;vertical-align:4px"></i>' + (year - 1) + '</span>' : '<span>' + (err('services') ? 'DC’s 311 records did not load' : 'Counting this year’s 311 requests') + '</span>') + '</div>' +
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
    out += '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="6"/><path d="' + d + '" fill="none" stroke="#26303b" stroke-width="2.5" stroke-linejoin="round"/>';
    if (!o.mini) out += pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.5" fill="#26303b" stroke="#fff" stroke-width="2"/>'; }).join('') + t.months.map(function (v, i) {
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
      return '<path data-smd="' + s.id + '" d="' + rings(s).map(function (r) { return 'M' + r.map(function (p) { return f(p).map(function (n) { return n.toFixed(1); }).join(' '); }).join('L') + 'Z'; }).join('') + '" fill="' + (o.values ? mix(o.color, a) : o.color) + '"' + (o.values ? ' tabindex="0" aria-label="' + s.id + ', ' + num(v) + (o.unit || '') + '" data-tip="' + s.id + ': ' + num(v) + (o.unit || '') + '"' : '') + (o.stroke ? ' style="stroke:' + o.stroke + ';stroke-width:' + (o.sw || 3) + '"' : '') + '/>';
    }).join('');
    if (o.labels !== false) out += smds.map(function (s) { var r = rings(s).map(function (q) { return q.map(f); })[0], c = middle(r), v = vals[s.id] || 0, dark = o.values && (hi > lo ? (v - lo) / (hi - lo) : .5) > .42; return '<text x="' + c[0].toFixed(1) + '" y="' + (c[1] + 5).toFixed(1) + '" fill="' + (dark ? '#fff' : '#26303b') + '">' + s.id + '</text>'; }).join('');
    if (o.dots) out += o.dots.map(function (d) { var p = f([d.x, d.y]); return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="8" fill="' + d.c + '" stroke="#fff" stroke-width="2" tabindex="0" data-tip="' + esc(d.name) + '" aria-label="' + esc(d.name) + '"/>'; }).join('');
    return '<svg viewBox="-3 -3 ' + (W + 6) + ' ' + (f.h + 6).toFixed(0) + '" role="group" aria-label="Map of the ten districts">' + out + '</svg>';
  }

  // ---- pictures on the dashboard cards ----
  function scene(kind) {
    var sky = { a: '#ffd685', b: '#cfe0c4', c: '#e9d3cf', d: '#27466b' }[kind], g = '', x = 0, ks = { a: ['gable', 'turret', 'cornice', 'mansard', 'porch', 'turret'], b: ['cornice', 'gable', 'turret'], c: [], d: ['mansard', 'gable', 'turret', 'cornice'] }[kind];
    var st = function (i) { if (kind === 'd') return { fill: '#3f648f', stroke: '#0f1d31', sw: 2, win: '#ffd685', winStroke: 1, door: '#0f1d31', roof: '#22405f', floor: 34 }; return { fill: ['#7a1f2b', '#c8632f', '#fffaf0', '#a94b1d', '#fffaf0', '#7a1f2b'][i], stroke: '#45101a', sw: 2, win: i === 2 || i === 4 ? '#f3b98f' : '#ffd685', winStroke: 1, door: i === 2 || i === 4 ? '#7a1f2b' : '#45101a', roof: '#5c3350', floor: 34 }; };
    ks.forEach(function (k, i) { var w = 62; g += H.house(k, 14 + x, w, [118, 158, 134, 150, 112, 164][i], 214, st(i)); x += w + 1; });
    if (kind === 'a') {
      var bub = function (x, y, w, h, f, inner) { return '<path d="M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + -(w * .5) + 'l-13 15v-15h' + -(w * .5 - 13) + 'z" fill="' + f + '" stroke="#45101a" stroke-width="2.5" stroke-linejoin="round"/>' + inner; };
      g += bub(26, 24, 84, 42, '#fff', '<path d="M38 39h60M38 51h38" stroke="#7a1f2b" stroke-width="4" stroke-linecap="round"/>') + bub(196, 14, 74, 40, '#45101a', '<path d="M208 28h50M208 40h30" stroke="#ffd685" stroke-width="4" stroke-linecap="round"/>');
    }
    if (kind === 'd') {
      g += '<path d="M52 26a20 20 0 1 0 24 26 16 16 0 0 1-24-26z" fill="#ffe9b8"/>' + [[120, 34], [214, 22], [262, 52], [372, 30]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2" fill="#fff"/>'; }).join('');
      g += [288, 352].map(function (x) { return '<circle cx="' + x + '" cy="98" r="38" fill="#ffd685" opacity=".22"/><path d="M' + x + ' 214V106M' + (x - 9) + ' 214h18" stroke="#0f1d31" stroke-width="5" stroke-linecap="round"/><path d="M' + (x - 13) + ' 107l5-23h16l5 23z" fill="#ffd685" stroke="#0f1d31" stroke-width="2.5" stroke-linejoin="round"/>'; }).join('');
    }
    if (kind === 'b') {
      var tree = function (x, s, c) { return '<path d="M' + x + ' 214v' + -78 * s + 'M' + x + ' ' + (214 - 50 * s) + 'l' + 14 * s + ' ' + -15 * s + '" stroke="#45101a" stroke-width="5" stroke-linecap="round"/><g fill="' + c + '" stroke="#24452a" stroke-width="2.5"><path d="M' + (x - 34 * s) + ' ' + (214 - 74 * s) + 'a' + 22 * s + ' ' + 22 * s + ' 0 0 1 ' + 6 * s + ' ' + -40 * s + 'a' + 27 * s + ' ' + 27 * s + ' 0 0 1 ' + 52 * s + ' ' + -6 * s + 'a' + 22 * s + ' ' + 22 * s + ' 0 0 1 ' + 14 * s + ' ' + 42 * s + 'a' + 18 * s + ' ' + 14 * s + ' 0 0 1 ' + -34 * s + ' ' + 9 * s + 'a' + 20 * s + ' ' + 14 * s + ' 0 0 1 ' + -38 * s + ' ' + -5 * s + 'z"/></g>'; };
      g += tree(248, 1.25, '#5d8f58') + tree(335, .95, '#3b6a3e') + '<path d="M279 214l-4-40h32l-4 40z" fill="#26303b"/><path d="M272 172h38" stroke="#26303b" stroke-width="6" stroke-linecap="round"/><path d="M284 182l1.5 24M297 182l-1.5 24" stroke="#cfe0c4" stroke-width="2.5"/>';
    }
    if (kind === 'c') {
      g += '<path d="M44 26h312v170H44z" fill="#fff" stroke="#45101a" stroke-width="2.5"/>';
      ORDER.slice(0, 5).forEach(function (k, i) { var y = 48 + i * 28; g += '<circle cx="72" cy="' + (y + 6) + '" r="9" fill="' + T[k].color + '"/><path d="M94 ' + (y + 6) + 'h' + [92, 70, 104, 60, 84][i] + '" stroke="#c9d0d7" stroke-width="7" stroke-linecap="round"/><path d="M222 ' + y + 'h' + [104, 48, 82, 34, 112][i] + 'v12h' + -[104, 48, 82, 34, 112][i] + 'z" fill="' + T[k].color + '"/>'; });
    }
    return '<svg viewBox="0 0 400 240" aria-hidden="true"><path fill="' + sky + '" d="M0 0h400v240H0z"/>' + g + (kind === 'c' ? '' : '<path d="M0 214h400v26H0z" fill="#26303b"/>') + '</svg>';
  }
  var BOARDS = [
    ['a', '311 request dashboard', 'Every 311 request on a map, what is overdue, how agencies do, and a grade for each district.', 'https://athomas-davis.github.io/anc1A-311/'],
    ['b', 'Clean and Green dashboard', 'Cleanup requests, adopted blocks, and a place to plan a volunteer cleanup.', 'https://athomas-davis.github.io/ANC1A-clean-green/'],
    ['d', 'Community Safety dashboard', 'Reported crimes on a map, when they happen, trends since 2018, crashes, and who to call.', 'https://athomas-davis.github.io/ANC1A-community-safety/'],
    ['c', 'Neighborhood scorecard', 'Every measure on this site in one table, this year beside last year.', '#/scorecard']];
  function boards() { return '<ul class="cards">' + BOARDS.map(function (b) { return '<li><a class="board" href="' + b[3] + '"><span class="pic">' + scene(b[0]) + '</span><span class="plate"><b>' + b[1] + '</b><span>' + b[2] + '</span></span></a></li>'; }).join('') + '</ul>'; }

  // ---- pages ----
  var SWOOSH = '<svg class="swoosh" viewBox="0 0 1440 96" preserveAspectRatio="none" aria-hidden="true"><path fill="#ffd685" d="M0 0h1440v20H0z"/><path fill="#c8632f" d="M0 0h1440v30C1120 96 720 88 420 58 250 41 110 40 0 56z"/><path fill="#7a1f2b" d="M0 0h1440v10C1100 72 740 70 430 42 260 27 110 26 0 40z"/></svg>';
  function home() {
    document.title = 'Columbia Heights Data';
    main.innerHTML = '<section class="hero"><div class="wrap"><div class="say"><h1><span class="hi">Welcome to</span>Columbia Heights Data</h1><div class="rule"></div><p>How the neighborhood is doing, in numbers anyone can check.</p></div><div class="street" data-f="street">' + heroStreet() + '</div></div></section>' + SWOOSH +
      '<section class="sec" style="padding-top:44px"><div class="wrap"><h2 class="skiphead" style="position:absolute;left:-9999px">Topics</h2><ul class="circles">' + ORDER.map(function (k) { return '<li><a href="#/' + k + '">' + icon(k) + '<b>' + T[k].name + '</b><span class="f" data-f="c-' + k + '">' + circleFact(k) + '</span></a></li>'; }).join('') + '</ul></div></section>' +
      '<section class="sec" id="dashboards" style="padding-top:20px"><div class="wrap"><h2 class="thick">Our dashboards</h2>' + boards() + '</div></section>' +
      '<section class="band"><div class="wrap"><div class="round" data-f="round">' + round() + '</div><div><h2>One neighborhood, ten districts</h2><p data-f="people">' + people() + '</p><p>DC publishes thousands of records about Columbia Heights, spread across dozens of files. This site counts the ones inside the neighborhood and puts them in one place, so a resident, a commissioner and an agency can all start from the same number.</p><p><a href="#/about">How each figure is counted</a></p></div></div></section>' +
      '<section class="sec"><div class="wrap"><h2 class="thick">What’s changed</h2><p class="lead" data-f="asof">' + asof() + '</p><ul class="news" data-f="news">' + news() + '</ul></div></section>';
  }
  function circleFact(k) { var t = get(k); return t ? T[k].fact(t) : err(k) ? 'Not available right now' : '<span class="wait">Loading</span>'; }
  function round() { return smds ? map({ color: '#7a1f2b', stroke: '#ffd685', sw: 3, labels: false }) : ''; }
  function people() { var c = get('community'); return c ? 'Columbia Heights is home to ' + num(c.people) + ' people in ' + num(c.homes) + ' homes, by the 2020 Census. Each of its ten Single Member Districts elects one Advisory Neighborhood Commissioner.' : 'Each of the ten Single Member Districts in Columbia Heights elects one Advisory Neighborhood Commissioner.'; }
  function asof() { var t = get('services'); return t && t.whole ? 'All of ' + year + ' compared with all of ' + (year - 1) + '.' : year + ' so far, compared with the same dates in ' + (year - 1) + '. Bars are this year; the line is last year.'; }
  function news() {
    return ['safer', 'streets', 'cleaner', 'greener', 'services', 'housing'].map(function (k) {
      var t = get(k); if (!t) return '<li><a href="#/' + k + '"><span class="art" style="height:150px"></span><b class="wait">' + T[k].name + '</b><small>' + (err(k) ? 'DC’s records did not load. Try again in a few minutes.' : 'Loading') + '</small></a></li>';
      var s = X.story(k, t, year);
      return '<li><a href="#/' + k + '"><span class="art">' + months(t, { mini: 1, w: 340, h: 132, color: T[k].color }) + '</span><b>' + s.head + '</b><small>' + esc(s.body) + '</small></a></li>';
    }).join('');
  }
  function yearPick() {
    var o = ''; for (var y = thisYear; y >= cfg.firstYear; y--) o += '<option' + (y === year ? ' selected' : '') + '>' + y + '</option>';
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
    if (!t) h += err(k) ? '<div class="err"><b>These figures did not load.</b> DC’s data server did not answer. <button class="btn" data-act="retry" style="margin-left:10px">Try again</button></div>' : '<p class="ctl">Counting records from Open Data DC. This usually takes under 15 seconds.</p>';
    else if (c.places) h += placesPage(t);
    else {
      h += '<div class="ctl">' + yearPick() + '<span>' + span(t) + '</span></div>';
      h += '<div class="two"><div><p class="big"><strong>' + num(t.n) + '</strong> ' + c.unit[t.n === 1 ? 0 : 1] + (t.whole ? ' in ' + year : ' so far in ' + year) + '. ' + X.line(t, year) + '.</p><div class="chart"><div class="legend"><span><i></i>' + year + '</span><span><i class="ln"></i>' + (year - 1) + '</span></div>' + months(t, { color: c.color }) + '</div></div>' +
        '<dl class="facts">' + c.facts(t, year).map(function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + f[1] + (f[2] ? '<small>' + f[2] + '</small>' : '') + '</dd></div>'; }).join('') + '</dl></div>';
      if ((t[c.parts || 'parts'] || []).length) h += '<section class="block"><h2>' + c.partsTitle + '</h2>' + table(t[c.parts || 'parts'], c.head, k) + '</section>';
      if (c.extra && (t[c.extra.key] || []).length) h += '<section class="block"><h2>' + c.extra.title + '</h2>' + (c.extra.note ? '<p>' + c.extra.note + '</p>' : '') + table(t[c.extra.key], c.extra.head, k, c.extra.single) + '</section>';
      var mp = c.map || { title: 'By district', values: function (t) { return t.smd; }, label: c.unit[1].charAt(0).toUpperCase() + c.unit[1].slice(1) }, v = mp.values(t);
      if (smds) h += '<section class="block"><h2>' + mp.title + '</h2>' + (mp.note ? '<p>' + mp.note + '</p>' : '') + '<div class="mapwrap"><div class="map">' + map({ values: v, color: c.color, unit: mp.unit }) + '</div><table><thead><tr><th>District</th><th class="barc"></th><th class="num">' + mp.label + '</th></tr></thead><tbody>' + smds.map(function (s) { return [s.id, v[s.id] || 0]; }).sort(function (a, b) { return b[1] - a[1]; }).map(function (r, i, all) { return '<tr data-smd="' + r[0] + '"><td>' + r[0] + '</td><td class="barc"><span class="b" style="width:' + (r[1] / (all[0][1] || 1) * 100).toFixed(1) + '%"></span></td><td class="num"><b>' + num(r[1]) + (mp.unit || '') + '</b></td></tr>'; }).join('') + '</tbody></table></div></section>';
      if (c.projects) h += '<section class="block"><h2>Affordable housing projects</h2><div class="scroll"><table><thead><tr><th>Project</th><th>Status</th><th>Finish date DC lists</th><th>District</th><th class="num">Affordable homes</th></tr></thead><tbody>' + t.projects.map(function (p) { return '<tr><td>' + esc(p.name) + '</td><td>' + p.status + '</td><td>' + (p.end ? new Date(p.end).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : 'Not listed') + '</td><td>' + p.smd + '</td><td class="num"><b>' + num(p.units) + '</b></td></tr>'; }).join('') + '</tbody></table></div></section>';
    }
    h += '<section class="note"><h2>About these numbers</h2>' + c.note.map(function (n) { return '<p>' + n + '</p>'; }).join('') + '<p>Source: <a href="' + c.source[1] + '">' + c.source[0] + '</a></p><div class="btns">' + (c.board ? '<a class="btn" href="' + c.board[1] + '">' + c.board[0] + '</a>' : '') + (t ? '<button class="btn" data-act="csv" data-k="' + k + '">Download these figures</button>' : '') + '</div></section>';
    h += '<div class="more" role="navigation" aria-label="Other topics">' + ORDER.filter(function (o) { return o !== k; }).map(function (o) { return '<a href="#/' + o + '">' + icon(o) + T[o].name + '</a>'; }).join('') + '</div></div></article>';
    main.innerHTML = h;
  }
  var DOTS = ['#7a1f2b', '#c8632f', '#3b6a3e', '#8fae3f', '#2c5c74', '#5fa3c4', '#d9a11f', '#5c3350'];
  function placesPage(t) {
    var dots = []; t.places.forEach(function (g, i) { g.list.forEach(function (p) { if (p.x) dots.push({ x: p.x, y: p.y, name: g.kind + ': ' + p.name, c: DOTS[i] }); }); });
    return '<div class="two pl"><div class="map">' + map({ color: '#dde5ea', dots: dots }) + '</div><div><p class="big"><strong>' + num(t.people) + '</strong> people live in Columbia Heights, in <strong>' + num(t.homes) + '</strong> homes.</p><p style="margin:12px 0 26px;color:var(--soft)">Counts are from the 2020 Census. Point to a dot to see its name.</p><div class="places">' +
      t.places.map(function (g, i) { return '<section><h3><span class="dot" style="--d:' + DOTS[i] + '"></span>' + g.kind + ' (' + g.list.length + ')</h3><ul>' + g.list.map(function (p) { return '<li>' + esc(p.name) + '<span>' + p.smd + '</span></li>'; }).join('') + '</ul></section>'; }).join('') + '</div></div></div>';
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
    if (k === 'community') { r.push(['Residents, 2020', t.people], ['Homes, 2020', t.homes]); t.places.forEach(function (g) { r.push([g.kind, g.list.length]); }); }
    return r;
  }
  function scorecard() {
    document.title = 'Scorecard | Columbia Heights Data';
    var any = get('services') || get('safer');
    main.innerHTML = '<div class="wrap plain"><h1>Neighborhood scorecard</h1><p class="lead">Every measure on this site. Where DC keeps dates, this year is set beside the same dates last year. Where it only keeps a current list, you see today’s count.</p><div class="ctl" style="margin-top:16px">' + yearPick() + (any ? '<button class="btn" data-act="csv">Download the table</button>' : '') + '</div><div class="scroll"><table class="score"><thead><tr><th>Measure</th><th class="num">' + year + '</th><th class="num">' + (any && any.whole ? year - 1 : 'Same dates, ' + (year - 1)) + '</th><th class="num">Change</th></tr></thead>' + ORDER.map(function (k) {
      var t = get(k), h = '<tbody><tr><th colspan="4"><a href="#/' + k + '" style="color:' + T[k].color + '">' + T[k].name + '</a></th></tr>';
      if (!t) return h + '<tr><td colspan="4" class="wait">' + (err(k) ? 'DC’s records did not load.' : 'Loading') + '</td></tr></tbody>';
      return h + measures(k, t).map(function (m) {
        var two = m[2] != null, d = two ? Math.round((m[1] - m[2]) * 10) / 10 : 0, u = m[3] || '';
        return '<tr><td>' + esc(m[0]) + '</td><td class="num"><b>' + num(m[1]) + u + '</b></td><td class="num">' + (two ? num(m[2]) + u : '') + '</td><td class="num">' + (two ? (d > 0 ? '+' : d < 0 ? '−' : '') + num(Math.abs(d)) + (u ? ' points' : m[2] >= 20 && d ? ' (' + Math.round(Math.abs(d) / m[2] * 100) + '%)' : '') : '') + '</td></tr>';
      }).join('') + '</tbody>'; }).join('') + '</table></div></div>';
  }
  function about() {
    document.title = 'About the data | Columbia Heights Data'; var s = S[year];
    main.innerHTML = '<div class="wrap plain"><h1>About the data</h1><p class="lead">Every figure is counted from records DC publishes. Nothing is estimated.</p>' +
      '<h2>What counts as Columbia Heights</h2><p>The ten Single Member Districts of Advisory Neighborhood Commission 1A, using the lines in effect since 2023. A record belongs to the neighborhood if its map point falls inside those lines, or exactly on them. Crime reports are the exception: MPD assigns each one to an ANC, and its label is used.</p>' +
      '<h2>Comparing two years</h2><p>During the year, each count runs from January 1 to the newest record DC has posted, and is set beside the same dates a year earlier. Each January the site stays on the year that just ended until February, because a few days is too little to compare.</p><p>A higher or lower number is not marked as good or bad. More tree plantings is plainly good and more crashes is plainly not, but more 311 requests can mean more problems or more neighbors speaking up.</p>' +
      '<h2>When figures update</h2><p data-f="made">' + (s && s.made ? 'The figures you are looking at were counted on ' + day(s.made) + ' from DC’s live records.' : 'Figures are being counted now.') + ' Agencies post on their own schedules, so some topics run a few days behind others.</p>' +
      '<h2>Sources</h2><div class="scroll"><table><thead><tr><th>Topic</th><th>Source</th><th>Newest record</th></tr></thead><tbody>' + ORDER.map(function (k) { var t = get(k); return '<tr><td><a href="#/' + k + '">' + T[k].name + '</a></td><td><a href="' + T[k].source[1] + '">' + T[k].source[0] + '</a></td><td>' + (t && t.through ? (t.whole ? 'Full year' : day(t.through)) : k === 'community' ? 'Varies by list' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<h2>Not here yet</h2><p>Police and fire response times, homelessness counts, and Metro and bus ridership are not included. Gunshot sensor records are left out because the newest one was three months old when this site was built in December 2026.</p></div>';
  }
  function route(quiet) {
    var k = location.hash.replace(/^#\/?/, '') || 'home', y = window.scrollY;
    if (T[k]) topic(k); else if (k === 'scorecard') scorecard(); else if (k === 'about') about(); else home();
    $$('nav#nav > a').forEach(function (a) { var h = a.getAttribute('href').slice(2); if (h === (k === 'home' ? '' : k)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (quiet === true) window.scrollTo(0, y);
    else if (k === 'dashboards') $('#dashboards').scrollIntoView(); else { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, 0); document.documentElement.style.scrollBehavior = ''; }
    close(); tip();
  }
  // one topic's figures arrived: update only what is on screen
  function fill(k) {
    var p = location.hash.replace(/^#\/?/, '') || 'home', set = function (f, h) { var e = $('[data-f="' + f + '"]'); if (e) e.innerHTML = h; };
    if (p === k || p === 'scorecard' || p === 'about') return route(true);
    if (T[p]) return;
    set('c-' + k, circleFact(k)); if (k === 'services') { set('street', heroStreet()); set('asof', asof()); } if (k === 'community') set('people', people()); set('news', news());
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
  function close() { $('.drop').classList.remove('open'); $('.drop>button').setAttribute('aria-expanded', 'false'); $('#nav').classList.remove('open'); $('.burger').setAttribute('aria-expanded', 'false'); }
  $('#topicmenu').innerHTML = ORDER.map(function (k) { return '<a href="#/' + k + '">' + icon(k) + T[k].name + '</a>'; }).join('');
  $('.drop>button').onclick = function () { var o = this.parentNode.classList.toggle('open'); this.setAttribute('aria-expanded', o); };
  $('.burger').onclick = function () { var o = $('#nav').classList.toggle('open'); this.setAttribute('aria-expanded', o); };
  document.addEventListener('click', function (e) { if (!e.target.closest('.drop')) { $('.drop').classList.remove('open'); $('.drop>button').setAttribute('aria-expanded', 'false'); } if (e.target.closest('a[href="' + location.hash + '"]')) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(); tip(); } });
  main.addEventListener('change', function (e) { if (e.target.dataset.act === 'year') { year = +e.target.value; route(true); if (!S[year] || !Object.keys(S[year].topics).length) live(year); } });
  main.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'retry') { S[year].errors = {}; live(year); route(true); }
    if (b.dataset.act === 'csv') csv(b.dataset.k);
  });
  function csv(k) {
    var rows = [['Topic', 'Measure', String(year), 'Same dates ' + (year - 1), 'Through']];
    (k ? [k] : ORDER).forEach(function (q) {
      var t = get(q); if (!t) return; var th = t.through ? day(t.whole ? t.through - 1 : t.through) : '';
      measures(q, t).forEach(function (m) { rows.push([T[q].name, m[0], m[1], m[2] == null ? '' : m[2], th]); });
      if (k) { (t.parts || []).forEach(function (p) { if (q !== 'cleaner') rows.push([T[q].name, p.name, p.n, p.prior, th]); }); (t.months || []).forEach(function (v, i) { rows.push([T[q].name, FULL[i], v == null ? '' : v, t.before[i], '']); }); Object.keys(t.smd || {}).sort().forEach(function (s) { rows.push([T[q].name, 'District ' + s, t.smd[s], (t.smdPrior || {})[s] || 0, th]); }); if (q === 'community') t.places.forEach(function (g) { g.list.forEach(function (p) { rows.push([g.kind, p.name, '', '', p.smd]); }); }); }
    });
    var text = rows.map(function (r) { return r.map(function (v) { v = String(v); if (/^[=+@\-]/.test(v) && isNaN(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv' })); a.download = 'columbia-heights-' + (k || 'scorecard') + '-' + year + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  addEventListener('hashchange', route);
  boot();
})();
