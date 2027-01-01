/* Asks DC for every figure on the site and adds them up. Runs in the browser and in Node. */
(function (root) {
  // DC's server sometimes accepts a request and never answers, while the same request
  // sent again comes back in a second. So if there is no answer after backupMs, send
  // another and use whichever finishes first. Nothing can hang forever.
  function getJson(url, params, opt) {
    opt = opt || {};
    var tries = opt.tries || 5, backup = opt.backupMs || 3500, limit = opt.timeoutMs || 15000;
    var link = url + '?' + new URLSearchParams(Object.assign({ f: 'json' }, params || {}));
    return new Promise(function (resolve, reject) {
      var sent = 0, alive = 0, finished = false, timer = null, controls = [];
      function finish(fn, v) {
        if (finished) return;
        finished = true; clearTimeout(timer);
        controls.forEach(function (c) { c.abort(); });
        fn(v);
      }
      function send() {
        clearTimeout(timer);
        if (finished || sent >= tries) return;
        sent++; alive++;
        var ctl = new AbortController(), late = setTimeout(function () { ctl.abort(); }, limit);
        controls.push(ctl);
        timer = setTimeout(send, backup);
        fetch(link, { signal: ctl.signal }).then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        }).then(function (j) {
          if (j.error) throw new Error(j.error.message || 'DC GIS returned an error');
          clearTimeout(late); finish(resolve, j);
        }).catch(function (e) {
          clearTimeout(late); alive--;
          if (finished) return;
          if (sent < tries) { clearTimeout(timer); timer = setTimeout(send, 300 * sent); }
          else if (!alive) finish(reject, e && e.name === 'AbortError' ? new Error('DC GIS did not answer in time.') : e);
        });
      }
      send();
    });
  }

  function polysOf(f) { return f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]; }
  function inRing(x, y, ring) {
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var a = ring[i], b = ring[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }
  // Requests at intersections are often plotted exactly on a district line (13th and Euclid,
  // for example). Those belong to the neighborhood, so the line itself counts as inside.
  var EDGE = 1e-6;   // degrees, about 10 centimeters
  function onRing(x, y, ring) {
    for (var i = 1; i < ring.length; i++) {
      var a = ring[i - 1], b = ring[i], dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
      var t = len ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len)) : 0;
      if (Math.abs(a[0] + t * dx - x) < EDGE && Math.abs(a[1] + t * dy - y) < EDGE) return true;
    }
    return false;
  }
  function locator(smds) {
    var idx = smds.map(function (s) {
      var polys = polysOf(s.feature), xs = [], ys = [];
      polys.forEach(function (p) { p[0].forEach(function (c) { xs.push(c[0]); ys.push(c[1]); }); });
      return { id: s.id, polys: polys, x0: Math.min.apply(0, xs), x1: Math.max.apply(0, xs), y0: Math.min.apply(0, ys), y1: Math.max.apply(0, ys) };
    });
    var find = function (lng, lat) {
      for (var i = 0; i < idx.length; i++) {
        var s = idx[i];
        if (lng < s.x0 - EDGE || lng > s.x1 + EDGE || lat < s.y0 - EDGE || lat > s.y1 + EDGE) continue;
        for (var k = 0; k < s.polys.length; k++) {
          var p = s.polys[k];
          if (p.some(function (r) { return onRing(lng, lat, r); })) return s.id;
          if (inRing(lng, lat, p[0]) && !p.slice(1).some(function (h) { return inRing(lng, lat, h); })) return s.id;
        }
      }
      return null;
    };
    find.envelope = {
      xmin: Math.min.apply(0, idx.map(function (s) { return s.x0; })), ymin: Math.min.apply(0, idx.map(function (s) { return s.y0; })),
      xmax: Math.max.apply(0, idx.map(function (s) { return s.x1; })), ymax: Math.max.apply(0, idx.map(function (s) { return s.y1; }))
    };
    return find;
  }


  // ---- asking for records ----
  // Totals are always added up here from the records themselves. DC's server can count inside
  // an outline, but it returned three different totals for one crime question, so it isn't used.
  function pool(size) {
    var active = 0, queue = [];
    function next() {
      if (active >= size || !queue.length) return;
      var job = queue.shift(); active++;
      job.fn().then(job.ok, job.no).then(function () { active--; next(); });
    }
    return function (fn, first) { return new Promise(function (ok, no) { queue[first ? 'unshift' : 'push']({ fn: fn, ok: ok, no: no }); next(); }); };
  }
  function make(cfg) {
    var run = pool(cfg.concurrency), box = null, find = null, smds = null, memo = {};
    var url = function (l) { return cfg.base + l; };
    async function rows(layer, where, fields, opt) {
      opt = opt || {};
      var out = [], size = 1000, off = 0;
      var p = { where: where || '1=1', outFields: fields, outSR: '4326', returnGeometry: opt.flat ? 'false' : 'true', geometryPrecision: 6, orderByFields: opt.order || 'OBJECTID', resultRecordCount: size };
      if (!opt.everywhere) Object.assign(p, { geometry: opt.pad ? wider(opt.pad) : box, geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects' });
      var take = function (j) {
        (j.features || []).forEach(function (f) {
          var a = f.attributes, g = f.geometry || {};
          a._x = g.x !== undefined ? g.x : null; a._y = g.y !== undefined ? g.y : null; a._rings = g.rings || null; out.push(a);
        });
        return (j.features || []).length;
      };
      var page = function (o) { return run(function () { return getJson(url(layer) + '/query', Object.assign({}, p, { resultOffset: o }), cfg); }); };
      for (;;) {
        // big layers are read a few pages at a time; small ones finish on the first
        var starts = [], k = opt.wide && off ? cfg.concurrency : 1;
        for (var i = 0; i < k; i++) starts.push(off + i * size);
        var got = (await Promise.all(starts.map(page))).map(take);
        off += k * size;
        if (got.some(function (n) { return n < size; })) return out;
      }
    }
    function wider(d) { return box.split(',').map(function (v, i) { return +v + (i < 2 ? -d : d); }).join(); }
    async function newest(layer, field) {
      // a few records dated in the future exist, so only look at dates up to now
      var j = await run(function () {
        return getJson(url(layer) + '/query', { where: field + " <= CURRENT_TIMESTAMP", outStatistics: JSON.stringify([{ statisticType: 'max', onStatisticField: field, outStatisticFieldName: 'MX' }]) }, cfg);
      });
      return Object.values(j.features[0].attributes)[0];
    }
    var once = function (key, fn) { return memo[key] || (memo[key] = fn().catch(function (e) { delete memo[key]; throw e; })); };
    // every district within 20 meters of a spot
    var touching = function (x, y) {
      var mx = 111320 * Math.cos(38.93 * Math.PI / 180), my = 110990;
      return smds.filter(function (s) { return polysOf(s.feature).some(function (poly) {
        if (inRing(x, y, poly[0])) return true;
        for (var i = 1, g = poly[0]; i < g.length; i++) { var ax = (g[i - 1][0] - x) * mx, ay = (g[i - 1][1] - y) * my, dx = (g[i][0] - g[i - 1][0]) * mx, dy = (g[i][1] - g[i - 1][1]) * my, t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(ax + t * dx, ay + t * dy) <= 20) return true; }
        return false; }); }).map(function (s) { return s.id; });
    };
    var place = function (r) { r.smd = find(r._x, r._y); return r; };
    var inside = function (rs) { return rs.map(place).filter(function (r) { return r.smd; }); };

    // the center of a shape, for census blocks
    function center(r) {
      var q = r._rings && r._rings[0]; if (!q) return r;
      var A = 0, x = 0, y = 0, o = q[0];
      for (var i = 0; i < q.length - 1; i++) {
        var ax = q[i][0] - o[0], ay = q[i][1] - o[1], bx = q[i + 1][0] - o[0], by = q[i + 1][1] - o[1], c = ax * by - bx * ay;
        A += c; x += (ax + bx) * c; y += (ay + by) * c;
      }
      if (A) { r._x = o[0] + x / 3 / A; r._y = o[1] + y / 3 / A; }
      return r;
    }

    async function start() {
      return once('start', async function () {
        var j = await getJson(url(cfg.layers.districts) + '/query', { where: "SMD_ID LIKE '" + cfg.anc + "%'", outFields: 'SMD_ID', outSR: '4326', geometryPrecision: 6, f: 'geojson' }, cfg);
        smds = j.features.map(function (f) { return { id: String(f.properties.SMD_ID).trim(), feature: { geometry: f.geometry } }; }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
        if (!smds.length) throw new Error('District boundaries did not load.');
        find = locator(smds); var e = find.envelope;
        box = [e.xmin - 5e-5, e.ymin - 5e-5, e.xmax + 5e-5, e.ymax + 5e-5].join();
        return smds;
      });
    }
    function layerFor(kind, year) {
      var y = cfg.yearly[kind];
      if (y.ids[year]) return Promise.resolve(y.service + '/' + y.ids[year]);
      return once('names' + kind, function () { return getJson(url(y.service), {}, cfg); }).then(function (info) {
        var hit = info.layers.filter(function (l) { return y.name.test(l.name) && l.name.indexOf(String(year)) >= 0 && !/30 days/i.test(l.name); })[0];
        if (!hit) throw new Error('DC has not published ' + kind + ' for ' + year + ' yet.');
        return y.service + '/' + hit.id;
      });
    }

    // ---- one year of records, cached so two comparisons can share it ----
    var load = {
      requests: function (y) { return once('r' + y, async function () {
        return inside(await rows(await layerFor('requests', y), '1=1', 'OBJECTID,SERVICEREQUESTID,ADDDATE,SERVICEDUEDATE,SERVICECODEDESCRIPTION,SERVICEORDERSTATUS,RESOLUTIONDATE', { wide: true }))
          .map(function (r) { return { t: r.ADDDATE, k: String(r.SERVICECODEDESCRIPTION || 'Other').replace(/\s+/g, ' ').trim(), smd: r.smd, id: r.SERVICEREQUESTID, due: r.SERVICEDUEDATE, s: r.SERVICEORDERSTATUS, end: r.RESOLUTIONDATE }; });
      }).then(dedupe); },
      // MPD assigns every incident to one ANC. That label is used so the totals match MPD's own.
      crime: function (y) { return once('c' + y, async function () {
        var l = await layerFor('crime', y);
        return (await rows(l, "ANC IN ('" + cfg.anc + "','ANC " + cfg.anc + "')", 'OBJECTID,CCN,REPORT_DAT,OFFENSE,BLOCK,ANC')).map(place)
          .map(function (r) { return { t: r.REPORT_DAT, k: r.OFFENSE, smd: r.smd, id: r.CCN, block: r.BLOCK }; });
      }); },
      permits: function (y) { return once('p' + y, async function () {
        return inside(await rows(await layerFor('permits', y), '1=1', 'OBJECTID,PERMIT_ID,ISSUE_DATE,PERMIT_TYPE_NAME,PERMIT_SUBTYPE_NAME'))
          .map(function (r) { return { t: r.ISSUE_DATE, k: r.PERMIT_TYPE_NAME, sub: r.PERMIT_SUBTYPE_NAME, smd: r.smd, id: r.PERMIT_ID }; });
      }); },
      crashes: function (y) { return once('x' + y, async function () {
        // this layer has no usable shapes, only latitude and longitude columns
        // DC pins crashes to the middle of the street, where the district lines run. So a crash within 20 meters of a line counts, for every district it touches.
        var b = box.split(',').map(Number), pad = 3e-4, w; b = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad]; w = 'LONGITUDE>' + b[0] + ' AND LONGITUDE<' + b[2] + ' AND LATITUDE>' + b[1] + ' AND LATITUDE<' + b[3] + ' AND ' + between('REPORTDATE', y);
        var P = ['DRIVER', 'PEDESTRIAN', 'BICYCLIST'], f = ['OBJECTID', 'CRIMEID', 'REPORTDATE', 'LATITUDE', 'LONGITUDE', 'FATALPASSENGER', 'MAJORINJURIESPASSENGER', 'MINORINJURIESPASSENGER', 'FATALOTHER', 'MAJORINJURIESOTHER', 'MINORINJURIESOTHER'];
        P.forEach(function (p) { f.push('FATAL_' + p, 'MAJORINJURIES_' + p, 'MINORINJURIES_' + p); });
        return (await rows(cfg.layers.crashes, w, f.join(), { flat: true, everywhere: true })).map(function (r) {
          var on = touching(r.LONGITUDE, r.LATITUDE);
          var sum = function (a) { return a.reduce(function (s, k) { return s + (+r[k] || 0); }, 0); };
          return { t: r.REPORTDATE, smd: on[0], smds: on, id: r.CRIMEID, other: sum(['FATALOTHER', 'MAJORINJURIESOTHER', 'MINORINJURIESOTHER']),
            ped: sum(['FATAL_PEDESTRIAN', 'MAJORINJURIES_PEDESTRIAN', 'MINORINJURIES_PEDESTRIAN']), bike: sum(['FATAL_BICYCLIST', 'MAJORINJURIES_BICYCLIST', 'MINORINJURIES_BICYCLIST']),
            car: sum(['FATAL_DRIVER', 'MAJORINJURIES_DRIVER', 'MINORINJURIES_DRIVER', 'FATALPASSENGER', 'MAJORINJURIESPASSENGER', 'MINORINJURIESPASSENGER']),
            dead: sum(['FATAL_PEDESTRIAN', 'FATAL_BICYCLIST', 'FATAL_DRIVER', 'FATALPASSENGER', 'FATALOTHER']), major: sum(['MAJORINJURIES_PEDESTRIAN', 'MAJORINJURIES_BICYCLIST', 'MAJORINJURIES_DRIVER', 'MAJORINJURIESPASSENGER', 'MAJORINJURIESOTHER']) };
        }).filter(function (r) { return r.smd; });
      }); },
      trees: function () { return once('trees', async function () {
        return inside(await rows(cfg.layers.trees, "TBOX_STAT='Plant' OR DATE_PLANT >= timestamp '2024-01-01 00:00:00'", 'OBJECTID,CMMN_NM,DATE_PLANT,TBOX_STAT,CONDITION', { wide: true }))
          .map(function (r) { return { t: r.DATE_PLANT, k: r.CMMN_NM || 'Not recorded', smd: r.smd, st: r.TBOX_STAT, c: r.CONDITION }; });
      }); }
    };
    function dedupe(rs) { var seen = {}; return rs.filter(function (r) { if (!r.id) return true; if (seen[r.id]) return false; return (seen[r.id] = 1); }); }
    function between(f, y) { return f + " >= timestamp '" + y + "-01-01 05:00:00' AND " + f + " < timestamp '" + (y + 1) + "-01-01 05:00:00'"; }

    // ---- this year against the same dates a year earlier ----
    function starts(y) { var a = []; for (var m = 0; m < 13; m++) a.push(Date.UTC(y, m, 1, m > 2 && m < 11 ? 4 : 5)); return a; } // midnight in DC
    function yearAgo(t) { var d = new Date(t); d.setUTCFullYear(d.getUTCFullYear() - 1); return +d; }
    function series(now, before, y, through) {
      var a = starts(y), b = starts(y - 1), end = Math.min(through, a[12] - 1), endB = through >= a[12] ? b[12] - 1 : yearAgo(end);
      var cur = now.filter(function (r) { return r.t >= a[0] && r.t <= end; }), all = before.filter(function (r) { return r.t >= b[0] && r.t < b[12]; });
      var old = all.filter(function (r) { return r.t <= endB; });
      var months = function (rs, s) { var o = []; for (var m = 0; m < 12; m++) o.push(rs.filter(function (r) { return r.t >= s[m] && r.t < s[m + 1]; }).length); return o; };
      var last = -1; for (var m = 0; m < 12; m++) if (a[m] <= end) last = m;
      return { cur: cur, old: old, out: { n: cur.length, prior: old.length, months: months(cur, a).map(function (v, i) { return i <= last ? v : null; }), before: months(all, b), through: end, whole: through >= a[12], smd: tally(cur, 'smd'), smdPrior: tally(old, 'smd') } };
    }
    function tally(rs, k) { var o = {}; rs.forEach(function (r) { var v = typeof k === 'function' ? k(r) : r[k]; if (v != null) o[v] = (o[v] || 0) + 1; }); return o; }
    function parts(s, key, names, limit) {
      var a = tally(s.cur, key), b = tally(s.old, key);
      var ks = Object.keys(Object.assign({}, a, b)).sort(function (x, y) { return (a[y] || 0) - (a[x] || 0) || (b[y] || 0) - (b[x] || 0); });
      return ks.slice(0, limit || 99).map(function (k) { return { name: names && names[k] || k, n: a[k] || 0, prior: b[k] || 0 }; });
    }
    var top = function (rs) { var m = 0, now = Date.now(); rs.forEach(function (r) { if (r.t && r.t <= now && r.t > m) m = r.t; }); return m; };
    // Each year is compared as far as its newest record. DC posts December's last records days or weeks late,
    // so a year that just ended is called whole only once DC has posted something, anywhere in the city, from
    // the next one. latest() gives the date of that newest record; if it can't be read, the year stays open.
    async function throughFor(y, rs, latest) {
      var end = starts(y)[12];
      if (Date.now() >= starts(y + 1)[12] || Date.now() >= end && await latest().catch(function () { return 0; }) >= end) return end;
      return Math.min(top(rs) || starts(y)[0], end - 1);
    }
    // for the records DC keeps in one layer per year
    function nextYear(kind, field, y) { return function () { return once('next' + kind + y, async function () { return newest(await layerFor(kind, y + 1), field); }); }; }

    // MPD compares whole days, so run to the end of the newest day on record
    function wholeDay(t) { var D = 864e5, o = 5 * 36e5; return (t - o) % D === 0 ? t : Math.ceil((t - o) / D) * D + o - 1; }

    // ---- all of DC, for the same dates ----
    // Plain counts by date, which DC's server answers the same way every time.
    var stamp = function (t) { return "timestamp '" + new Date(t).toISOString().slice(0, 19).replace('T', ' ') + "'"; };
    async function tallyAt(layer, where) { var j = await run(function () { return getJson(url(layer) + '/query', { where: where, returnCountOnly: 'true' }, cfg); }); if (typeof j.count !== 'number') throw new Error('No count'); return j.count; }
    function spans(y, s) { var a = starts(y), b = starts(y - 1), e = Math.min(s.out.through, a[12] - 1); return [[a[0], e], [b[0], s.out.through >= a[12] ? b[12] - 1 : yearAgo(e)]]; }
    async function city(s, y, layerOf, field, more) {
      try {
        var w = spans(y, s), l = [layerOf(y), layerOf(y - 1)];
        var n = await Promise.all([0, 1].map(async function (i) { return tallyAt(await l[i], field + ' >= ' + stamp(w[i][0]) + ' AND ' + field + ' <= ' + stamp(w[i][1]) + (more ? ' AND ' + more : '')); }));
        s.out.city = { n: n[0], prior: n[1] };
      } catch (e) { s.out.city = null; }
    }
    var same = function (l) { return function () { return Promise.resolve(l); }; };

    // ---- finished by DC's own due date ----
    // Of the requests made since January 1 whose due date has passed, how many were closed by it.
    // Duplicates, canceled and transferred requests are left out.
    function onTime(s, y) {
      var w = [Math.min(s.out.through, Date.now()), 0]; w[1] = spans(y, s)[1][1];
      var pick = function (rs, end) { return rs.filter(function (r) { return r.due && r.due <= end && !/DUPLICATE|CANCEL|TRANSFER/i.test(r.s || ''); }); };
      var met = function (r) { return r.end && r.end <= r.due; }, a = pick(s.cur, w[0]), b = pick(s.old, w[1]), kinds = tally(a, 'k');
      return { due: a.length, met: a.filter(met).length, dueP: b.length, metP: b.filter(met).length,
        types: Object.keys(kinds).sort(function (p, q) { return kinds[q] - kinds[p]; }).slice(0, 10).map(function (k) {
          var p = a.filter(function (r) { return r.k === k; }), q = b.filter(function (r) { return r.k === k; });
          return { name: k, due: p.length, met: p.filter(met).length, dueP: q.length, metP: q.filter(met).length }; }) };
    }
    async function onTimeCity(s, y) {   // slow for DC's server, so only the daily job asks
      if (!cfg.slow) return undefined;
      try {
        var w = spans(y, s), out = [];
        for (var i = 0; i < 2; i++) {
          var l = await layerFor('requests', y - i), q = 'ADDDATE >= ' + stamp(w[i][0]) + ' AND ADDDATE <= ' + stamp(w[i][1]) + ' AND SERVICEDUEDATE <= ' + stamp(w[i][1]) + " AND SERVICEORDERSTATUS NOT LIKE '%Duplicate%' AND SERVICEORDERSTATUS NOT LIKE '%Cancel%' AND SERVICEORDERSTATUS NOT LIKE '%Transfer%'";
          out.push(await tallyAt(l, q), await tallyAt(l, q + ' AND RESOLUTIONDATE <= SERVICEDUEDATE'));
        }
        return { due: out[0], met: out[1], dueP: out[2], metP: out[3] };
      } catch (e) { return null; }
    }

    // ---- CDC PLACES: modeled health estimates by census tract ----
    // Each tract counts in proportion to the adults living in the part of it inside the neighborhood.
    async function plain(link, params) {
      for (var i = 0, last; i < 4; i++) { try { var r = await fetch(link + '?' + new URLSearchParams(params)); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } catch (e) { last = e; await new Promise(function (ok) { setTimeout(ok, 800 * (i + 1)); }); } }
      throw last;
    }
    function estimates() { return once('places', async function () {
      var codes = cfg.estimates.health.concat(cfg.estimates.homeless).map(function (e) { return e[0]; });
      var near = (await rows(cfg.layers.census, '1=1', 'OBJECTID,GEOID')).map(function (b) { return tract(b.GEOID); }), ids = near.filter(function (t, i) { return near.indexOf(t) === i; });
      var blocks = (await rows(cfg.layers.census, 'TRACT IN (' + ids.map(function (t) { return "'" + t.slice(5) + "'"; }).join() + ')', 'OBJECTID,GEOID,POP100', { everywhere: true })).map(center).map(place), part = {};
      blocks.forEach(function (b) { var p = part[tract(b.GEOID)] = part[tract(b.GEOID)] || [0, 0]; p[1] += b.POP100; if (b.smd) p[0] += b.POP100; });
      var data = await plain(cfg.places, { $where: "stateabbr='DC' AND measureid in(" + codes.map(function (c) { return "'" + c + "'"; }).join() + ')', $limit: '10000', $select: 'year,locationname,measureid,data_value,totalpop18plus' }), out = {};
      codes.forEach(function (c) {
        var a = [0, 0], d = [0, 0], y = '';
        data.forEach(function (r) { if (r.measureid !== c || r.data_value == null) return; var n = +r.totalpop18plus, p = part[r.locationname], share = p && p[1] ? p[0] / p[1] : 0; y = r.year; a[0] += n * share * r.data_value; a[1] += n * share; d[0] += n * r.data_value; d[1] += n; });
        if (a[1]) out[c] = { here: +(a[0] / a[1]).toFixed(1), dc: +(d[0] / d[1]).toFixed(1), year: y };
      });
      return out;
    }); }
    function tract(g) { return String(g).split('US').pop().slice(0, 11); }
    async function shares(kind) { var e = await estimates().catch(function () { return null; }); return e && cfg.estimates[kind].filter(function (m) { return e[m[0]]; }).map(function (m) { return Object.assign({ name: m[1] }, e[m[0]]); }); }

    var topics = {
      services: async function (y) {
        var r = await Promise.all([load.requests(y), load.requests(y - 1)]), s = series(r[0], r[1], y, await throughFor(y, r[0], nextYear('requests', 'ADDDATE', y)));
        s.out.parts = parts(s, 'k', null, 12); s.out.ontime = onTime(s, y);
        var far = await Promise.all([city(s, y, function (q) { return layerFor('requests', q); }, 'ADDDATE'), onTimeCity(s, y)]); s.out.ontime.city = far[1];
        // what is open today does not depend on the year being viewed: always this calendar year and last
        var cy = new Date().getFullYear(), recent = y === cy ? r : await Promise.all([load.requests(cy).catch(function (e) { if (y === cy - 1 || Date.now() < starts(cy)[1]) return []; throw e; }), load.requests(cy - 1)]);
        var now = Date.now(), open = recent[0].concat(recent[1]).filter(function (q) {
          var t = String(q.s || '').toUpperCase(); return !/DUPLICATE|CANCEL|TRANSFER|CLOSED/.test(t) && /PROGRESS|OPEN|PENDING|NEW|^$/.test(t);
        });
        s.out.open = open.length; s.out.overdue = open.filter(function (q) { return q.due && q.due < now; }).length;
        s.out.overYear = open.filter(function (q) { return q.due && now - q.due > 365 * 864e5; }).length;
        return s.out;
      },
      cleaner: async function (y) {
        var group = {}; Object.keys(cfg.cleanup).forEach(function (g) { cfg.cleanup[g].forEach(function (c) { group[c] = g; }); });
        var r = await Promise.all([load.requests(y), load.requests(y - 1)]), t = await throughFor(y, r[0], nextYear('requests', 'ADDDATE', y)), only = function (q) { return group[q.k]; };
        var s = series(r[0].filter(only), r[1].filter(only), y, t);
        s.out.parts = parts(s, function (q) { return group[q.k]; }); s.out.types = parts(s, 'k', null, 10);
        await city(s, y, function (q) { return layerFor('requests', q); }, 'ADDDATE', 'SERVICECODEDESCRIPTION IN (' + Object.keys(group).map(function (c) { return "'" + c + "'"; }).join() + ')');
        s.out.cans = (await static_('cans', function () { return rows(cfg.layers.cans, '1=1', 'OBJECTID'); })).length;
        return s.out;
      },
      safer: async function (y) {
        var r = await Promise.all([load.crime(y), load.crime(y - 1)]), s = series(r[0], r[1], y, wholeDay(await throughFor(y, r[0], nextYear('crime', 'REPORT_DAT', y))));
        var v = function (q) { return cfg.violent.indexOf(q.k) >= 0; };
        s.out.parts = parts(s, 'k', cfg.offenses);
        s.out.violent = { n: s.cur.filter(v).length, prior: s.old.filter(v).length }; s.out.property = { n: s.out.n - s.out.violent.n, prior: s.out.prior - s.out.violent.prior };
        var busiest = parts(s, 'block', null, 1)[0]; s.out.block = busiest || null;
        await city(s, y, function (q) { return layerFor('crime', q); }, 'REPORT_DAT');
        return s.out;
      },
      streets: async function (y) {
        var r = await Promise.all([load.crashes(y), load.crashes(y - 1), once('xmax', function () { return newest(cfg.layers.crashes, 'REPORTDATE'); })]);   // one layer for every year, so this is past the end of any year that is complete
        var s = series(r[0], r[1], y, wholeDay(r[2])), add = function (rs, k) { return rs.reduce(function (t, q) { return t + q[k]; }, 0); };
        var pair = function (k) { return { n: add(s.cur, k), prior: add(s.old, k) }; };
        s.out.hurt = [['People in vehicles', 'car'], ['People walking', 'ped'], ['People biking', 'bike'], ['Listed only as “other”', 'other']].map(function (a) { return Object.assign({ name: a[0] }, pair(a[1])); });
        var each = function (rs) { var o = {}; rs.forEach(function (q) { q.smds.forEach(function (id) { o[id] = (o[id] || 0) + 1; }); }); return o; }; s.out.smd = each(s.cur); s.out.smdPrior = each(s.old);
        try { var sf = await fetch(cfg.streetSummary, { cache: 'no-cache' }); if (sf.ok) s.out.safety = await sf.json(); } catch (e) { /* the page leaves that part out */ }
        s.out.injured = { n: 0, prior: 0 }; s.out.hurt.forEach(function (h) { s.out.injured.n += h.n; s.out.injured.prior += h.prior; });
        await city(s, y, same(cfg.layers.crashes), 'REPORTDATE');
        s.out.dead = pair('dead'); s.out.major = pair('major');
        var x = await Promise.all([
          static_('bike', function () { return rows(cfg.layers.bikeshare, '1=1', 'OBJECTID,NAME,CAPACITY'); }), static_('bus', busStops, true),
          once('lanes', function () { return rows(cfg.layers.bikelanes, "ANC_ID='" + cfg.anc + "'", 'OBJECTID,STREETNAME,LENGTH', { flat: true, everywhere: true }); })]);
        s.out.stations = x[0].length; s.out.docks = x[0].reduce(function (t, q) { return t + (q.CAPACITY || 0); }, 0); s.out.bus = x[1].length;
        s.out.laneMiles = Math.round(x[2].reduce(function (t, q) { return t + (q.LENGTH || 0); }, 0) / 160.934) / 10;
        return s.out;
      },
      greener: async function (y) {
        var r = await Promise.all([load.trees(), once('tmax', function () { return newest(cfg.layers.trees, 'DATE_PLANT'); }), canopy(), static_('parks', function () { return places('parks', 'NAME'); }, true)]);
        var s = series(r[0].filter(function (t) { return t.t; }), r[0].filter(function (t) { return t.t; }), y, r[1]), standing = r[0].filter(function (t) { return t.st === 'Plant'; });
        await city(s, y, same(cfg.layers.trees), 'DATE_PLANT'); s.out.standing = standing.length; s.out.standingSmd = tally(standing, 'smd');
        s.out.parts = parts(s, 'k', null, 10);
        s.out.condition = tally(standing, function (t) { return t.c || 'Not recorded'; }); s.out.species = Object.keys(tally(standing, 'k')).length;
        s.out.canopy = r[2]; s.out.parks = r[3];
        return s.out;
      },
      housing: async function (y) {
        var r = await Promise.all([load.permits(y), load.permits(y - 1), static_('aff', function () { return rows(cfg.layers.affordable, '1=1', 'OBJECTID,PROJECT_NAME,STATUS_PUBLIC,TOTAL_AFFORDABLE_UNITS,CONSTRUCTION_END_DATE,AFFORDABLE_UNITS_PRESERVED'); }),
          static_('vac', function () { return rows(cfg.layers.vacant, '1=1', 'OBJECTID,LAST_EDITED_DATE'); }), census()]);
        var s = series(r[0], r[1], y, await throughFor(y, r[0], nextYear('permits', 'ISSUE_DATE', y))), a = r[2], units = function (f) { return a.filter(f).reduce(function (t, q) { return t + (q.TOTAL_AFFORDABLE_UNITS || 0); }, 0); };
        s.out.parts = parts(s, 'k', { SUPPLEMENTAL: 'Plumbing, electrical and mechanical', CONSTRUCTION: 'Construction', 'POST CARD': 'Small jobs ("postcard" permits)', 'HOME OCCUPATION': 'Home businesses', 'SHOP DRAWING': 'Elevators and shop drawings' });
        await city(s, y, function (q) { return layerFor('permits', q); }, 'ISSUE_DATE');
        s.out.done = units(function (q) { return /^Completed/.test(q.STATUS_PUBLIC); }); s.out.building = units(function (q) { return q.STATUS_PUBLIC === 'Under Construction'; }); s.out.planned = units(function (q) { return q.STATUS_PUBLIC === 'Pipeline'; });
        s.out.projects = a.map(function (q) { return { name: q.PROJECT_NAME, status: /^Comp/.test(q.STATUS_PUBLIC) ? 'Completed' : q.STATUS_PUBLIC === 'Pipeline' ? 'Planned' : q.STATUS_PUBLIC, units: q.TOTAL_AFFORDABLE_UNITS || 0, end: q.CONSTRUCTION_END_DATE, smd: q.smd }; }).sort(function (p, q) { return q.units - p.units; });
        s.out.vacant = r[3].length; s.out.vacantSmd = tally(r[3], 'smd'); s.out.vacantDate = r[3].reduce(function (m, q) { return Math.max(m, q.LAST_EDITED_DATE || 0); }, 0);
        s.out.homes = r[4].homes;
        return s.out;
      },
      economy: async function (y) {
        var r = await Promise.all([once('lic', function () { return rows(cfg.layers.licenses, "ANC='ANC " + cfg.anc + "' AND (LICENSESTATUS='Active' OR INITIALISSUEDATE >= timestamp '2024-01-01 00:00:00')", 'OBJECTID,CUSTOMERNUMBER,INITIALISSUEDATE,LICENSESTATUS,CATEGORYSERVICETYPE,BUSINESSACTIVITY,DATAREFRESHEDON', { everywhere: true }); }),
          static_('abc', function () { return rows(cfg.layers.liquor, '1=1', 'OBJECTID,TRADE_NAME,TYPE,STATUS'); })]);
        var rent = /^(Housing and Lodging|Short Term)/, biz = dedupe(r[0].map(place).map(function (q) { return { t: q.INITIALISSUEDATE, k: q.CATEGORYSERVICETYPE || 'Not listed', act: q.BUSINESSACTIVITY, smd: q.smd, id: q.CUSTOMERNUMBER, on: q.LICENSESTATUS === 'Active' }; }));
        var shops = biz.filter(function (q) { return !rent.test(q.k); }), active = shops.filter(function (q) { return q.on; });
        var s = series(shops, shops, y, await throughFor(y, shops, function () { return once('lmax', function () { return newest(cfg.layers.licenses, 'INITIALISSUEDATE'); }); }));
        await city(s, y, same(cfg.layers.licenses), 'INITIALISSUEDATE', "CATEGORYSERVICETYPE NOT LIKE 'Housing and Lodging%' AND CATEGORYSERVICETYPE NOT LIKE 'Short Term%'");
        s.out.active = active.length; s.out.activeSmd = tally(active, 'smd'); s.out.rentals = biz.filter(function (q) { return q.on && rent.test(q.k); }).length;
        s.out.kinds = Object.entries(tally(active, 'k')).sort(function (a, b) { return b[1] - a[1]; }).map(function (e) { return { name: e[0], n: e[1] }; });
        s.out.parts = parts(s, 'k', null, 8);
        var live = r[1].filter(function (q) { return q.STATUS === 'Active'; }); s.out.liquor = live.length;
        s.out.liquorKinds = Object.entries(tally(live, function (q) { return String(q.TYPE || 'Other').replace(/\s*-\s*/g, ', ').replace('Retail,Liquor', 'Retail, Liquor'); })).sort(function (a, b) { return b[1] - a[1]; }).map(function (e) { return { name: e[0], n: e[1] }; });
        return s.out;
      },
      health: async function () { return { est: await shares('health') }; },
      homeless: async function () { return { est: await shares('homeless') }; },
      community: async function () {
        var keys = [['schools', 'NAME', 'Schools'], ['childcare', 'NAME', 'Child care'], ['parks', 'NAME', 'Parks and plazas'], ['recreation', 'NAME', 'Recreation centers'], ['clinics', 'DCGIS.PrimaryCarePt.NAME', 'Primary care clinics'], ['pharmacies', 'NAME', 'Pharmacies'], ['groceries', 'STORENAME', 'Grocery stores'], ['markets', 'NAME', 'Farmers markets']];
        var got = await Promise.all(keys.map(function (k) { return static_(k[0], function () { return places(k[0], k[1]); }, true); })), c = await census();
        return { people: c.people, homes: c.homes, places: keys.map(function (k, i) { return { kind: k[2], list: got[i] }; }) };
      }
    };
    // Stops in use. Border streets are ours on both sides, the same 20 meters allowed for crashes and the same rule as the Street Safety dashboard.
    async function busStops() {
      var rs = await rows(cfg.layers.bus, "BSTP_OPS_TCD='PRS'", 'OBJECTID,BSTP_LON,BSTP_LAT', { flat: true, pad: 3e-4 });
      return rs.filter(function (q) { return q.BSTP_LON && touching(q.BSTP_LON, q.BSTP_LAT).length; });
    }
    // things that are counted as they stand today rather than by year
    function static_(key, fn, ready) { return once('s_' + key, async function () { var r = await fn(); return ready ? r : inside(r); }); }
    async function places(key, field) {
      var r = await rows(cfg.layers[key], '1=1', field === 'NAME' || field === 'STORENAME' ? 'OBJECTID,' + field : '*', { order: field.indexOf('.') > 0 ? 'DCGIS.PrimaryCarePt.OBJECTID' : 'OBJECTID' });
      var seen = {}, out = [];
      r.forEach(function (q) {
        if (q._rings) center(q); place(q);
        var nm = tidy(q[field]);
        // home day cares are listed under the provider's own name; count them without naming the person
        if (key === 'childcare' && nm && !/(cent|school|pcs|inc\b|learning|child|montessori|inn|seals|academy|institute|early)/i.test(nm)) { if (q.smd) out.push({ name: 'Home-based provider', smd: q.smd }); return; }
        if (!q.smd || !nm || seen[nm.toLowerCase()]) return;
        seen[nm.toLowerCase()] = 1; out.push({ name: nm, smd: q.smd, x: +(+q._x).toFixed(5), y: +(+q._y).toFixed(5) });
      });
      return fixPlaces(key, out);
    }
    function fixPlaces(key, out) {
      var f = (cfg.placeFixes || {})[key] || {}, begins = function (o, n) { return Object.keys(o || {}).filter(function (k) { return n.indexOf(k) === 0; })[0]; };
      out = out.filter(function (p) { return (f.drop || []).indexOf(p.name) < 0; });
      out.forEach(function (p) { if ((f.rename || {})[p.name]) p.name = f.rename[p.name]; var m = begins(f.move, p.name); if (m) Object.assign(p, f.move[m]); });
      (f.add || []).forEach(function (n) { if (!out.some(function (p) { return p.name === n.name; })) out.push(Object.assign({}, n)); });
      return out.sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    }
    function tidy(v) {
      v = String(v || '').replace(/\s+/g, ' ').trim().replace(/^.*\bDBA\s+/i, '').replace(/\s*#\d+$/, '').replace(/^CVS\/ ?PHARMACY$/i, 'CVS Pharmacy').replace(/, Inc\.?$|, INC\.?$/, '');
      if (v === v.toUpperCase()) v = v.toLowerCase().replace(/(^|[\s\-\/(])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/\b(Del|De)\b/g, function (m) { return m.toLowerCase(); }).replace(/^Freshfarm/, 'FRESHFARM');
      return v;
    }
    function canopy() { return once('canopy', async function () {
      var r = await Promise.all([rows(cfg.layers.canopy, '1=1', 'OBJECTID,GEOID20,LAND_AC,UTC_AC,UTC_AC_15'), rows(cfg.layers.canopyCity, '1=1', '*', { flat: true, everywhere: true })]);
      var b = inside(r[0].map(center)), sum = function (rs, k) { return rs.reduce(function (t, q) { return t + (+q[k] || 0); }, 0); }, smd = {};
      smds.forEach(function (s) { var q = b.filter(function (x) { return x.smd === s.id; }); if (q.length) smd[s.id] = +(100 * sum(q, 'UTC_AC') / sum(q, 'LAND_AC')).toFixed(1); });
      var c = r[1][0] || {};
      return { pct: +(100 * sum(b, 'UTC_AC') / sum(b, 'LAND_AC')).toFixed(1), pct15: +(100 * sum(b, 'UTC_AC_15') / sum(b, 'LAND_AC')).toFixed(1), acres: +sum(b, 'UTC_AC').toFixed(1), land: +sum(b, 'LAND_AC').toFixed(1), city: c.UTC_PCT ? +(+c.UTC_PCT).toFixed(1) : null, smd: smd };
    }); }
    function census() { return once('census', async function () {
      var b = inside((await rows(cfg.layers.census, '1=1', 'OBJECTID,POP100,HU100')).map(center));
      return { people: b.reduce(function (t, q) { return t + q.POP100; }, 0), homes: b.reduce(function (t, q) { return t + q.HU100; }, 0) };
    }); }

    async function build(year, onTopic) {
      await start(); var out = {}, errors = {};
      await Promise.all(Object.keys(topics).map(async function (k) {
        try { out[k] = await topics[k](year); } catch (e) { errors[k] = e.message || String(e); out[k] = null; }
        if (onTopic) onTopic(k, out[k], errors[k]);
      }));
      return { topics: out, errors: errors };
    }
    return { start: start, build: build, topic: async function (k, y) { await start(); return topics[k](y); } };
  }
  // ---- when a source fails ----
  // now: a topic just counted. last: the same topic and year as last saved. Anything that did not arrive, or
  // arrived unusable, is taken from the last good copy, so no blank replaces it. note(what) is told each time.
  var real = function (a) { return a.every(function (v) { return typeof v === 'number' && isFinite(v) && v >= 0; }); };
  // the city's counts include the neighborhood's, so they can't be smaller
  function cityOk(t) { var c = t && t.city; return !!c && real([c.n, c.prior]) && c.n >= t.n && c.prior >= t.prior; }
  function onTimeOk(t) { var o = t && t.ontime, c = o && o.city; return !!c && real([c.due, c.met, c.dueP, c.metP]) && c.due >= o.due && c.met >= o.met && c.dueP >= o.dueP && c.metP >= o.metP; }
  function streetsOk(s) {
    return !!s && real([s.first, s.signals, s.head, s.audible, s.walkBad, s.cameras, s.live, s.humps, s.work, s.open]) && s.signals > 0 && Array.isArray(s.busStreets) && s.busStreets.length > 0 &&
      Array.isArray(s.top) && s.top.length > 0 && s.top.every(function (r) { return r && r.name && real([r.hurt, r.walk, r.bike]) && Array.isArray(r.smd); });
  }
  // everything in a topic that covers January 1 through its newest record. The rest is a count of what is there today.
  var DATED = ['n', 'prior', 'months', 'before', 'through', 'whole', 'smd', 'smdPrior', 'city', 'parts', 'types', 'ontime', 'violent', 'property', 'block', 'hurt', 'injured', 'dead', 'major'];
  function keepGood(cfg, k, now, last, note) {
    if (!now) return now;
    var out = Object.assign({}, now), told = note || function () {};
    if (cfg.estimates[k]) {   // CDC's come as a set with one survey year, so the set is never mixed
      var names = cfg.estimates[k].map(function (m) { return m[1]; }), good = function (t) { return (t && Array.isArray(t.est) ? t.est : []).filter(function (m) { return names.indexOf(m.name) >= 0 && real([m.here, m.dc]); }); };
      var fresh = good(now), old = good(last), all = old.every(function (o) { return fresh.some(function (f) { return f.name === o.name; }); }), est = all ? fresh : old;
      out.est = est.length ? est : null; if (!all) told('CDC estimates');
    }
    if ('city' in now) {
      // on-time shares for the city are only asked for by the daily job; undefined means nobody asked
      var noCity = !cityOk(now), noShare = !!now.ontime && now.ontime.city !== undefined && !onTimeOk(now);
      if (noCity) out.city = null;
      if (noShare) out.ontime = Object.assign({}, now.ontime, { city: null });
      if ((noCity || onTimeOk(last) && noShare) && cityOk(last) && last.city.prior > 0) {
        if (last.through === now.through && last.whole === now.whole) {   // the same dates, so the city's last figures still fit
          if (noCity) out.city = last.city;
          if (noShare && onTimeOk(last)) out.ontime.city = last.ontime.city;
        } else DATED.forEach(function (f) { if (f in last) out[f] = last[f]; });   // other dates: keep both sides of the comparison as they were
        told('all of DC');
      }
    }
    if (k === 'streets' && !streetsOk(now.safety)) {
      if (last && streetsOk(last.safety)) { out.safety = last.safety; told('Street Safety dashboard'); } else delete out.safety;
    }
    return out;
  }
  function defaultYear(cfg, now) { now = now || new Date(); var y = now.getFullYear(); return now.getMonth() + 1 < cfg.newYearStarts ? y - 1 : y; }
  var api = { make: make, defaultYear: defaultYear, keepGood: keepGood, locator: locator, getJson: getJson, TOPICS: ['safer', 'streets', 'cleaner', 'greener', 'services', 'housing', 'economy', 'health', 'homeless', 'community'] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CHData = api;
})(typeof window !== 'undefined' ? window : globalThis);
