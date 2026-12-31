/* The DC economy page (#/dc-economy). Everything here is about the whole city, so it is kept apart
 * from the ten neighborhood topics.
 *
 * ALMOST EVERYTHING UPDATES ITSELF. scripts/economy-data.js runs once a day and writes data/economy.js (E below). It reads the
 * figures that DC and federal offices publish as data, and it opens the ward file, the CFO trend report, the CFO revenue letter
 * and the bond ratings page when a new one is posted. A figure it cannot read stays as it was, and the page says a newer report is out.
 * The figures in D that E replaces are only a fallback for a missing data/economy.js.
 *
 * BY HAND, ONCE A YEAR, from the Annual Comprehensive Financial Report (about the end of January): D.reserves and D.budget, with
 * their links, and the $257 million in the notes. Also D.cfoLoss, a sentence from a CFO letter that keeps its own date. */
(function (root) {
  var D = {
    checked: '2026-12-30', from: 2019,
    // jobs, rate, residents and federal are a copy from December 30, 2026, used only if data/economy.js is missing.
    // Thousands of jobs located in DC, seasonally adjusted, one row a year from January. fred.stlouisfed.org/data/DCNA
    jobs: [
      [793.2, 796.6, 798.1, 797.3, 796.4, 797.3, 797.1, 797.0, 797.5, 798.4, 799.2, 799.9],
      [803.8, 805.4, 800.8, 722.0, 717.1, 717.7, 722.2, 729.3, 728.1, 725.0, 724.8, 722.9],
      [720.7, 720.8, 722.6, 725.1, 726.2, 730.8, 736.3, 739.7, 744.2, 752.5, 754.5, 757.7],
      [755.6, 755.8, 758.8, 758.1, 758.4, 755.6, 761.9, 761.3, 761.2, 759.5, 761.3, 762.2],
      [765.2, 765.2, 765.5, 767.2, 768.1, 768.8, 766.0, 764.6, 766.9, 768.3, 768.0, 767.2],
      [771.9, 771.0, 770.0, 769.2, 768.9, 769.1, 768.8, 767.3, 768.9, 767.6, 767.2, 767.2],
      [765.5, 762.2, 760.6, 760.0, 758.4, 756.9, 753.9, 746.9, 745.7, 728.1, 726.9, 725.6],
      [720.1, 720.1, 720.8, 720.7, 718.5, 720.7, 721.1, 719.8, 718.8, 719.4, 717.8]],
    // Percent of DC residents in the labor force, seasonally adjusted. null: no survey that month. fred.stlouisfed.org/data/DCUR
    rate: [
      [5.9, 5.9, 5.9, 5.7, 5.6, 5.5, 5.4, 5.3, 5.2, 5.2, 5.2, 5.4],
      [5.5, 5.7, 5.8, 11.3, 8.8, 8.6, 8.7, 8.5, 8.6, 8.3, 8.0, 7.8],
      [7.3, 7.0, 7.0, 7.0, 7.1, 7.2, 7.1, 7.0, 6.6, 6.5, 6.3, 6.1],
      [5.9, 5.5, 5.2, 4.9, 4.6, 4.4, 4.2, 4.0, 4.2, 4.3, 4.5, 4.7],
      [4.8, 4.8, 4.8, 4.8, 4.8, 4.7, 4.8, 4.8, 4.9, 5.0, 5.0, 5.1],
      [5.1, 5.1, 5.1, 5.2, 5.2, 5.3, 5.4, 5.4, 5.4, 5.4, 5.5, 5.6],
      [5.7, 5.9, 6.0, 6.1, 6.1, 6.2, 6.3, 6.5, 6.6, null, 6.7, 6.7],
      [6.7, 6.5, 6.3, 6.2, 6.1, 6.0, 5.9, 5.7, 5.6, 5.4, 5.2]],
    // DC residents, newest month and the same month a year earlier
    residents: { force: [404600, 408900], employed: [383600, 381300], out: [21000, 27600] },
    federal: [162900, 171400],          // not seasonally adjusted, same two months
    cfoLoss: { all: 45600, federal: 28000, span: 'January 2025 to August 2026', said: 'September 30, 2026' },
    office: { quarter: '2026 q3', now: 19.1, before: 18.5, old: ['2021 q3', 14.6] },
    hotel: { month: '2026-10', now: 70.6, years: [[2026, 70.3], [2025, 69.3]] },
    // Unemployment rate by ward, not seasonally adjusted: [labor force, unemployed] newest month, then a year earlier
    wardsMonth: '2026-11',
    wards: [[59039, 2013, 59659, 3232], [56433, 1880, 56838, 2858], [48268, 1645, 48732, 2599], [46287, 2054, 46734, 2966], [51040, 2794, 51786, 4047], [75850, 2746, 76311, 3974], [33691, 2817, 34522, 3972], [33916, 3111, 34668, 4186]],
    // Share of workers who live in each place and work for any government. 2020-2024 survey.
    government: { here: 20, ward: 22, dc: 26 },
    census: { years: '2020 to 2024', unemployed: 7.3, give: 2.5 },
    ratings: [['Moody’s', 'Aa1'], ['S&amp;P', 'AA+'], ['Fitch', 'AA+']],
    // millions of dollars, by fiscal year: [year, set aside, still needed]
    reserves: [[2023, 1552.3, 322.5], [2024, 1572.0, 401.8], [2025, 2236.6, 27.4]],
    budget: { year: 2025, revenue: [12870.094, 13001.382], spending: [13168.812, 13053.252] },
    taxYears: { 2025: 11045.4, 2026: 10887.2 },   // all taxes by fiscal year, CFO, $ millions
    forecast: { said: '2026-09-30', year: 2027, next: 11041.8, now: 11301.3 }
  };
  var L = {
    bls: 'https://www.bls.gov/news.release/laus.nr0.htm', jobs: 'https://fred.stlouisfed.org/series/DCNA', rate: 'https://fred.stlouisfed.org/series/DCUR',
    residents: 'https://fred.stlouisfed.org/series/LASST110000000000006', industry: 'https://fred.stlouisfed.org/series/SMU11000009091000001',
    wards: 'https://does.dc.gov/sites/default/files/dc/sites/does/documents/DC%20Ward%20Data%20Nov26-Oct26-Nov25_0.pdf',
    trends: 'https://ora-cfo.dc.gov/publication/economic-and-revenue-trend-report-november-2026', letter: 'https://ora-cfo.dc.gov/sites/default/files/dc/sites/ora-cfo/documents/Revenue_Estimate_Letter_SEP2026.pdf',
    ratings: 'https://www.dcbonds.com/the-district-of-columbia-dc/bond-ratings/i192', moodys: 'https://cfo.dc.gov/release/moodys-removes-negative-outlook-districts-debt-rating-citing-strong-fiscal-governance-and',
    reserves: 'https://cfo.dc.gov/sites/default/files/dc/sites/ocfo/release_content/attachments/FY%202025%20ACFR%20Presentation.pdf',
    budget: 'https://cfo.dc.gov/sites/default/files/dc/sites/ocfo/page_content/attachments/FY%202025%20ACFR%20021826_ADA%20Compliant_Management%20Discussion%20and%20Analysis.pdf',
    census: 'https://opendata.dc.gov/search?q=acs%20economic%20characteristics%20tract', profile: 'https://community.columbiaheightsdata.com/'
  };
  L.cash = 'https://ora-cfo.dc.gov/page/monthly-cash-reports'; L.qtax = 'https://fred.stlouisfed.org/series/QTAXTOTALQTAXCAT3DCNO'; L.gdp = 'https://fred.stlouisfed.org/series/DCRQGSP'; L.homes = 'https://fred.stlouisfed.org/series/DCBPPRIV';
  L.cpi = 'https://www.bls.gov/regions/mid-atlantic/news-release/consumerpriceindex_washingtondc.htm'; L.pay = 'https://fred.stlouisfed.org/series/SMU11000000500000003'; L.permits = 'https://opendata.dc.gov/search?q=building%20permits';
  var E = root.CHEconomy || {}, X = root.CHTopics, num = X.num, day = X.day, MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var flat = function (r) { return [].concat.apply([], r); }, a = function (k, t) { return '<a href="' + L[k] + '">' + t + '</a>'; };
  if (E.work) { D.jobs = [E.work.jobs]; D.rate = [E.work.rate]; D.federal = E.work.federal; D.residents = E.work; }
  if (E.wards) { D.wards = E.wards.wards; D.wardsMonth = E.wards.month; L.wards = E.wards.url; }
  if (E.trend) { D.office = E.trend.office; D.hotel = E.trend.hotel; D.taxYears = E.trend.taxYears; L.trends = E.trend.url; }
  L.loss = L.letter; if (E.forecast) { D.forecast = E.forecast; L.letter = E.forecast.url; }
  var rated = D.ratings.map(function (r) { return r[1]; }).join(); if (E.ratings) D.ratings = E.ratings.list;
  var asRated = D.ratings.map(function (r) { return r[1]; }).join() === rated, date = function (t) { return MONTH[+t.slice(5, 7) - 1] + ' ' + +t.slice(8) + ', ' + t.slice(0, 4); }, months3 = function (q) { return MONTH[q.slice(-1) * 3 - 3] + ' to ' + MONTH[q.slice(-1) * 3 - 1] + ' ' + q.slice(0, 4); };
  // a newer report is out and the daily update could not read it
  var unread = function (k, part) { var u = (E.unread || {})[k] || (part && E.trend && (E.trend.missed || []).indexOf(part) >= 0 ? E.trend : null); return u ? ' <a href="' + u.url + '">A newer report is out</a>, but this figure has not been updated from it yet.' : ''; };
  var J = flat(D.jobs), R = flat(D.rate), last = J.length - 1, name = function (i) { return MONTH[i % 12] + ' ' + (D.from + Math.floor(i / 12)); }, k1000 = function (v) { return num(Math.round(v * 1000)); };
  var pc = function (v) { return v.toFixed(1) + '%'; }, bn = function (m) { return '$' + (m / 1000).toFixed(2) + ' billion'; }, near = function (v) { return num(Math.round(Math.abs(v) / 100) * 100); };
  var moved = function (d, up, down) { return d > 0 ? up : down; }, share = function (n, of) { return n / of * 100; };
  var total = D.wards.reduce(function (s, w) { return s.map(function (v, i) { return v + w[i]; }); }, [0, 0, 0, 0]);

  var ym = function (t) { return MONTH[+t.slice(5) - 1] + ' ' + t.slice(0, 4); }, gone = function (now, then) { return (now / then - 1) * 100; };
  var change = function (p, up, down, same) { return Math.abs(p) < .05 ? same : Math.abs(p).toFixed(1) + '% ' + moved(p, up, down); };
  var quarter = function (t) { var m = +t.slice(5) - 1; return MONTH[m] + ' to ' + MONTH[m + 2] + ' ' + t.slice(0, 4); };
  // one line over time. o: {lo, hi, step, show(value), tip(value)}, and for quarters {per: 4, name(i)}
  function line(v, o, label) {
    var per = o.per || 12, called = o.name || name, small = innerWidth < 700, W = small ? 380 : 700, H = small ? 210 : 230, l = small ? 46 : 58, r = small ? 10 : 14, t = 24, b = 26, n = v.length;
    var x = function (i) { return l + (W - l - r) * i / (n - 1); }, y = function (q) { return H - b - (q - o.lo) / (o.hi - o.lo) * (H - b - t); }, out = '', d = '', gap = true, slot = (W - l - r) / (n - 1);
    for (var g = o.lo; g <= o.hi + .001; g += o.step) out += '<path d="M' + l + ' ' + y(g).toFixed(1) + 'H' + W + '" stroke="' + (g === o.lo ? '#55616f' : '#e3e7eb') + '"/><text x="' + (l - 8) + '" y="' + (y(g) + 5).toFixed(1) + '" text-anchor="end">' + o.show(g) + '</text>';
    for (var i = 0; i < n; i += per) { var yr = i / per, tight = small && yr % 2; if (!tight) out += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (i ? 'middle' : 'start') + '">' + (D.from + yr) + '</text>'; }
    v.forEach(function (q, i) { if (q == null) { gap = true; return; } d += (gap ? 'M' : 'L') + x(i).toFixed(1) + ' ' + y(q).toFixed(1); gap = false; });
    out += '<path d="' + d + '" fill="none" stroke="var(--t)" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
    var tail = v.slice(-Math.max(4, Math.ceil(o.tip(v[n - 1]).length * 10 / slot) + 1)).filter(function (q) { return q != null; }), end = v[n - 1], above = Math.max.apply(0, tail) - end < end - Math.min.apply(0, tail);
    out += '<circle cx="' + x(n - 1).toFixed(1) + '" cy="' + y(v[n - 1]).toFixed(1) + '" r="5" fill="var(--t)" stroke="#fff" stroke-width="2"/><text class="end" x="' + W + '" y="' + (above ? y(Math.max.apply(0, tail)) - 12 : y(end) + 24).toFixed(1) + '" text-anchor="end">' + o.tip(v[n - 1]) + '</text>';
    out += v.map(function (q, i) { return '<rect class="slot" x="' + (x(i) - slot / 2).toFixed(1) + '" y="' + t + '" width="' + slot.toFixed(1) + '" height="' + (H - b - t) + '" data-tip="' + called(i) + ': ' + (q == null ? 'no survey that month' : o.tip(q)) + '"/>'; }).join('');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto" role="img" aria-label="' + label + '">' + out + '</svg>';
  }
  // the same figures as a table: each January, then the newest month
  function numbers() {
    var at = []; for (var i = 0; i < J.length; i += 12) at.push(i); if (at[at.length - 1] !== last) at.push(last);
    return '<details class="nums"><summary>See these figures as a table</summary><div class="scroll"><table><thead><tr><th>Month</th><th class="num">Jobs in DC</th><th class="num">Unemployment rate</th></tr></thead><tbody>' + at.map(function (i) { return '<tr><td>' + name(i) + '</td><td class="num">' + k1000(J[i]) + '</td><td class="num">' + (R[i] == null ? 'No survey' : pc(R[i])) + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
  }
  var fact = function (f) { return '<div><dt>' + f[0] + '</dt><dd>' + f[1] + '<small>' + f[2] + '</small></dd></div>'; };

  function growth() {
    var G = E.gdp && E.gdp.quarters, P = E.prices, B = E.permits; if (!G || !P || !B) return '';
    var v = G.map(function (q) { return q[1] / 1000; }), n = v.length - 1, now = G[n][0], g = function (x) { return '$' + x.toFixed(1) + ' billion'; }, lo = Math.floor((Math.min.apply(0, v) - 1) / 5) * 5, hi = Math.ceil((Math.max.apply(0, v) + 1) / 5) * 5;
    var py = gone(v[n], v[n - 4]), pq = gone(v[n], v[n - 1]), up = gone(P.cpi.now, P.cpi.before), pay = gone(P.pay.now, P.pay.before), real = P.pay.month === P.cpi.month ? gone(P.pay.now / P.pay.before, P.cpi.now / P.cpi.before) : null, span = 'the 12 months through ' + ym(B.end);
    return '<section class="block"><h2>The size of the economy</h2><p>From ' + quarter(now) + ', DC produced goods and services at a pace of <b>' + g(v[n]) + '</b> a year, after adjusting for inflation. That is ' + change(py, 'more', 'less', 'about the same') + (Math.abs(py) < .05 ? ' as' : ' than') + ' a year earlier, and ' + change(pq, 'more', 'less', 'about the same') + (Math.abs(pq) < .05 ? ' as' : ' than') + ' the quarter before.</p><div class="two close"><div><div class="chart"><h2>Real gross domestic product, DC</h2>' +
      line(v, { per: 4, name: function (i) { return quarter(G[i][0]); }, lo: lo, hi: hi, step: hi - lo > 30 ? 10 : 5, show: function (x) { return '$' + x + 'b'; }, tip: g }, 'Real gross domestic product of DC by quarter, ' + quarter(G[0][0]) + ' to ' + quarter(now) + '. ' + g(v[0]) + ' at the start, ' + g(v[n]) + ' at the end.') +
      '<p class="fine">Yearly pace, in 2017 dollars. The scale starts at $' + lo + ' billion, not zero. ' + a('gdp', 'Bureau of Economic Analysis, ' + quarter(now)) + '</p></div></div><dl class="facts">' + [
        ['Prices in the Washington area', (up > 0 ? '+' : '−') + pc(Math.abs(up)), 'From ' + ym((+P.cpi.month.slice(0, 4) - 1) + P.cpi.month.slice(4)) + ' to ' + ym(P.cpi.month) + '. Covers DC and its suburbs. ' + a('cpi', 'Bureau of Labor Statistics')],
        ['Average hourly pay in DC', '$' + P.pay.now.toFixed(2), change(pay, 'more', 'less', 'about the same') + (Math.abs(pay) < .05 ? ' as' : ' than') + ' a year earlier' + (real == null ? '' : ', or ' + change(real, 'more', 'less', 'about the same') + ' after higher prices are counted') + '. Private jobs located in DC. ' + a('pay', 'Bureau of Labor Statistics, ' + ym(P.pay.month))],
        ['Permits for new buildings', num(B.buildings[0]), 'In ' + span + '. It was ' + num(B.buildings[1]) + ' in the 12 months before. ' + a('permits', 'Open Data DC')],
        ['New homes approved', num(B.homes[0]), 'In ' + span + '. It was ' + num(B.homes[1]) + ' in the 12 months before. One building can hold many homes. ' + a('homes', 'Census Bureau')]
      ].map(fact).join('') + '</dl></div></section>';
  }
  function taxes() {
    var T = E.taxes; if (!T) return '';
    var y = +T.month.slice(0, 4), m = +T.month.slice(5), fy = m > 9 ? y + 1 : y, months = (m === 10 ? 'October ' : 'October ' + (m > 9 ? '' : fy - 1 + ' ') + (m === 11 ? 'and ' : 'to ') + MONTH[m - 1] + ' ') + y;
    var h = '<h3 class="sub">Taxes collected ' + (m === 9 ? 'in' : 'so far in') + ' fiscal ' + fy + '</h3><p>' + months + ', beside the same ' + (m === 10 ? 'month' : 'months') + ' a year earlier. In millions of dollars.</p><div class="scroll"><table><thead><tr><th>Tax</th><th class="num">This year</th><th class="num">Year before</th><th class="num">Difference</th></tr></thead><tbody>' +
      [['All taxes', T.all], ['Income and business', T.income], ['Sales', T.sales], ['Property', T.property], ['Everything else', T.other]].map(function (r) { var n = r[1][2], b = r[1][3], d = Math.round(n) - Math.round(b), money = function (q) { return (q < -.5 ? '−' : '') + '$' + num(Math.round(Math.abs(q))); };
        return '<tr><td>' + r[0] + '</td><td class="num"><b>' + money(n) + '</b></td><td class="num">' + money(b) + '</td><td class="num">' + (d > 0 ? '+' : '') + money(d) + (n > 0 && b > 50 ? '<span class="pct">' + (d < 0 ? '−' : '+') + Math.abs(gone(n, b)).toFixed(1) + '%</span>' : '') + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="fine">The newest months are preliminary, and the CFO revises them. Property tax is mostly due in March and September, so it is small in other months. It can fall below zero when refunds or corrections are larger than payments. “Everything else” includes taxes on utilities, insurance, property sales and estates. ' + a('cash', 'CFO Monthly Cash Report, ' + ym(T.month)) + '</p>';
    var q = E.census && E.census.quarters, sum = function (f) { var l = q.filter(function (r) { return r[0] >= (f - 1) + '-10' && r[0] <= f + '-07'; }); return l.length === 4 ? l.reduce(function (s, r) { return s + r[1]; }, 0) : null; };
    if (q) { var f = +q[q.length - 1][0].slice(0, 4), c, c0, t = D.taxYears; if (sum(f) == null) f--; c = sum(f); c0 = sum(f - 1);
      if (c && c0) { var pcen = gone(c, c0); h += '<p class="here">For all of fiscal ' + f + ', the Census Bureau counted ' + bn(c) + ' in DC taxes, ' + change(pcen, 'more', 'less', 'about the same') + (Math.abs(pcen) < .05 ? ' as' : ' than') + ' the year before. ' + (t[f] && t[f - 1] ? 'The CFO’s own count was ' + bn(t[f]) + ', ' + change(gone(t[f], t[f - 1]), 'more', 'less', 'the same as the year before') + '. The two offices count some taxes differently. ' + (E.trend && E.trend.month < f + 1 + '-01' ? 'The CFO still adjusts a year’s total after the year ends. ' : '') : '') + a('qtax', 'Census Bureau') + (t[f] ? ', ' + a('trends', 'CFO') : '') + '</p>'; } }
    return h;
  }

  function page() {
    var wnow = ym(D.wardsMonth), wthen = MONTH[+D.wardsMonth.slice(5) - 1] + ' ' + (+D.wardsMonth.slice(0, 4) - 1), wall = R[(+D.wardsMonth.slice(0, 4) - D.from) * 12 + +D.wardsMonth.slice(5) - 1], now = name(last), then = name(last - 12), dj = J[last] - J[last - 12], dr = R[last] - R[last - 12], q = D.residents, B = D.budget, F = D.forecast, res = D.reserves[D.reserves.length - 1], full = function (r) { return Math.round(r[1] / (r[1] + r[2]) * 100) + '%'; };
    var jlo = 660 - 40 * Math.ceil(Math.max(0, 680 - Math.min.apply(0, J)) / 40), start = J.slice(0, 72).length, df = q.force[0] - q.force[1], de = q.employed[0] - q.employed[1], du = q.out[0] - q.out[1], fc = share(F.next - F.now, F.now);
    var h = '<div class="ctl"><span>These figures cover all of DC, not just Columbia Heights. Last checked ' + day((E.checked || D.checked) + 'T12:00:00-05:00') + '.</span></div>';
    h += '<div class="two"><div><p class="big">DC had <strong>' + k1000(J[last]) + '</strong> jobs in ' + now + ', ' + k1000(Math.abs(dj)) + moved(dj, ' more', ' fewer') + ' than a year earlier. Over the same year, unemployment among DC residents ' + moved(dr, 'rose', 'fell') + ' from ' + pc(R[last - 12]) + ' to <strong>' + pc(R[last]) + '</strong>.</p>' +
      '<p class="wide">The Chief Financial Officer counts ' + num(D.cfoLoss.all) + ' jobs lost from ' + D.cfoLoss.span + ', about ' + num(D.cfoLoss.federal) + ' of them federal. ' + a('loss', 'CFO letter, ' + D.cfoLoss.said) + '</p>' +
      '<div class="chart"><h2>Jobs located in DC</h2>' + line(J, { lo: jlo, hi: 820 + 40 * Math.ceil(Math.max(0, Math.max.apply(0, J) - 815) / 40), step: 40, show: function (v) { return num(v) + 'k'; }, tip: function (v) { return k1000(v); } }, 'Jobs located in DC by month, ' + name(0) + ' to ' + now + '. ' + k1000(J[0]) + ' at the start, ' + k1000(J[start]) + ' in ' + name(start) + ', ' + k1000(J[last]) + ' at the end.') + '<p class="fine">The scale starts at ' + num(jlo) + ',000, not zero, so small changes look larger. ' + a('jobs', 'Bureau of Labor Statistics, through ' + now) + '</p></div>' +
      '<div class="chart"><h2>Unemployment rate, DC residents</h2>' + line(R, { lo: 0, hi: Math.max(12, Math.ceil(Math.max.apply(0, R) / 3) * 3), step: 3, show: function (v) { return v + '%'; }, tip: pc }, 'Unemployment rate of DC residents by month, ' + name(0) + ' to ' + now + '. ' + pc(R[0]) + ' at the start, ' + pc(Math.max.apply(0, R)) + ' at its highest in ' + name(R.indexOf(Math.max.apply(0, R))) + ', ' + pc(R[last]) + ' at the end.') + '<p class="fine">There was no survey in October 2025, during the federal shutdown. ' + a('rate', 'Bureau of Labor Statistics, through ' + now) + '</p></div>' + numbers() + '</div>' +
      '<dl class="facts">' + [
        ['Federal jobs in DC', num(D.federal[0]), num(D.federal[1]) + ' a year earlier. ' + a('industry', 'Bureau of Labor Statistics, ' + now)],
        ['Office space that is vacant', pc(D.office.now), pc(D.office.before) + ' a year earlier' + (D.office.old ? ' and ' + pc(D.office.old[1]) + ' in ' + D.office.old[0].slice(0, 4) : '') + '. Covers the whole city. ' + a('trends', 'CFO, using CoStar data, ' + months3(D.office.quarter)) + unread('trend', 'office')],
        ['Hotel rooms filled', pc(D.hotel.now), 'Over the 12 months through ' + ym(D.hotel.month) + '. It was ' + D.hotel.years.map(function (y) { return pc(y[1]) + ' in fiscal ' + y[0]; }).join(' and ') + '. ' + a('trends', 'CFO, using CoStar data') + unread('trend', 'hotel')],
        ['Unemployment in Ward 1', pc(share(D.wards[0][1], D.wards[0][0])), 'In ' + wnow + '. It was ' + pc(share(D.wards[0][3], D.wards[0][2])) + ' a year earlier. Counted differently from the citywide rate.' + unread('wards') + ' <a href="#/dc-economy" data-act="wards">See every ward</a>']
      ].map(fact).join('') + '</dl></div>';
    if (dj < 0 && dr < 0) h += '<section class="block"><h2>How can unemployment fall while DC loses jobs?</h2><p>The two numbers count different people. Jobs are counted where the work is, so they include people who commute in from Maryland and Virginia. Unemployment counts only people who live in DC, wherever they work.</p>' +
      '<p>Someone who stops looking for work, or moves away, is no longer counted as unemployed. From ' + then + ' to ' + now + ', the number of unemployed residents fell by about ' + near(du) + '. Over that year, about ' + near(de) + moved(de, ' more', ' fewer') + ' residents had jobs, and the labor force, which is everyone working or looking, ' + moved(df, 'grew', 'shrank') + ' by about ' + near(df) + '. ' + a('residents', 'Bureau of Labor Statistics, ' + now) + '</p></section>';
    h += growth() + '<section class="block"><h2>The city’s finances</h2><dl class="facts across">' + [
        ['Bond ratings', '<span class="grades">' + D.ratings.map(function (r) { return '<span>' + r[1] + '<i>' + r[0] + '</i></span>'; }).join('') + '</span>', (asRated ? 'One step below the top grade at each agency. Moody’s lowered its rating in April 2025, and moved its outlook from negative to stable in April 2026. ' : 'For general obligation bonds, which are backed by DC’s taxes. ') + a('ratings', 'DC bond ratings') + (asRated ? ', ' + a('moodys', 'CFO, April 2026') : '')],
        ['Required savings', bn(res[1]), full(res) + ' of what the law calls for, on September 30, ' + res[0] + '. It was ' + D.reserves.slice(0, -1).reverse().map(function (r) { return full(r) + ' in ' + r[0]; }).join(' and ') + '. ' + a('reserves', 'CFO, February 2026')],
        ['Local revenue expected in fiscal ' + F.year, bn(F.next), Math.abs(fc).toFixed(1) + '% ' + moved(fc, 'more', 'less') + ' than the ' + bn(F.now) + ' for fiscal ' + (F.year - 1) + '. ' + a('letter', 'CFO estimate, ' + date(F.said)) + unread('forecast')]
      ].map(fact).join('') + '</dl>' + taxes() + '<h3 class="sub">Final budget beside what happened, fiscal ' + B.year + '</h3><div class="scroll"><table><thead><tr><th>General Fund</th><th class="num">Final budget</th><th class="num">Actual</th><th class="num">Difference</th></tr></thead><tbody>' +
      [['Money coming in', B.revenue], ['Money spent', B.spending]].map(function (r) { var d = r[1][1] - r[1][0]; return '<tr><td>' + r[0] + '</td><td class="num">' + bn(r[1][0]) + '</td><td class="num"><b>' + bn(r[1][1]) + '</b></td><td class="num">' + (d > 0 ? '+' : '−') + '$' + Math.round(Math.abs(d)) + ' million<span class="pct">' + share(Math.abs(d), r[1][0]).toFixed(1) + '%</span></td></tr>'; }).join('') +
      '</tbody></table></div><p class="fine">The year ran from October 1, ' + (B.year - 1) + ' to September 30, ' + B.year + '. Spending was about $' + Math.round(B.spending[1] - B.revenue[1]) + ' million more than money coming in, and DC covered the gap with savings from earlier years. The final budget had planned for a gap of about $' + Math.round(B.spending[0] - B.revenue[0]) + ' million. ' + a('budget', 'Annual Comprehensive Financial Report, fiscal ' + B.year) + '</p></section>';
    var top = Math.max.apply(0, D.wards.map(function (w) { return share(w[1], w[0]); }));
    h += '<section class="block" id="wards"><h2>Closer to home</h2><p>Ward 1 includes Columbia Heights and other neighborhoods. DC does not publish a monthly rate for Columbia Heights alone.</p><div class="scroll"><table><thead><tr><th>Unemployment rate</th><th class="barc"></th><th class="num">' + wnow + '</th><th class="num">' + wthen + '</th></tr></thead><tbody>' + D.wards.concat([total]).map(function (w, i) {
      var v = share(w[1], w[0]); return '<tr' + (i ? '' : ' class="mine"') + '><td>' + (i < 8 ? 'Ward ' + (i + 1) : 'All of DC') + '</td><td class="barc"><span class="b" style="width:' + (v / top * 100).toFixed(1) + '%' + (i === 0 ? '' : ';opacity:.45') + '"></span></td><td class="num"><b>' + pc(v) + '</b></td><td class="num">' + pc(share(w[3], w[2])) + '</td></tr>'; }).join('') +
      '</tbody></table></div><p class="fine">These rates are not adjusted for the season, which is why all of DC shows ' + pc(share(total[1], total[0])) + ' here and ' + pc(wall) + ' for the same month in the chart above. ' + a('wards', 'Department of Employment Services, ' + wnow) + '</p>' +
      '<p class="here">About <b>' + D.government.here + '%</b> of workers who live in Columbia Heights work for a government, compared with ' + D.government.ward + '% in Ward 1 and ' + D.government.dc + '% across DC. That counts federal, DC and other governments together. These are Census estimates from surveys taken ' + D.census.years + '. ' + a('census', 'Open Data DC') + '</p>' +
      '<p class="here">For what is happening on our own blocks, see <a href="#/economy">Local economy</a>, which counts business licenses in Columbia Heights.</p></section>';
    return h;
  }
  var note = [
    'Each figure has a link to its source beside it.',
    'Job and unemployment figures for the newest month are preliminary. The Bureau of Labor Statistics revises them the next month and again each year. The jobs total is adjusted for the season. The federal jobs count and the ward rates are not, so compare them only with the same month a year earlier. People who are self-employed are not in the jobs count.',
    'Office and hotel figures reach the CFO from CoStar, a private firm. Vacant office space includes space offered for sublease and space not being offered for lease. The CFO also reports a higher rate for downtown alone, which is not used here.',
    'This page looks for new figures once a day, and adds each one after its source publishes it. Office and hotel figures come from a CFO report whose pages are pictures, so a computer reads each number three times and uses it only when the readings agree and the table adds up. The required savings and the yearly budget comparison are updated by hand when the annual report comes out.',
    'Average pay can rise because people earn more, or because lower-paid jobs are lost. It covers private jobs located in DC, including those held by people who live elsewhere.',
    'Permits for new buildings are counted by the date DC issued them. The Census Bureau counts new homes instead, using its own survey of permit offices. Compare the direction of the two, not their size.',
    'Required savings are four reserve funds set by federal and local law. The CFO reports the dollars set aside and the dollars still needed. The percentages for 2023 and 2024 are worked out from those.',
    'The budget comparison uses the final budget, after changes made during the year. Counted against the budget first approved, local revenue came in $257 million higher.',
    'The Census’s own unemployment estimate for Columbia Heights is ' + D.census.unemployed + '%, give or take ' + D.census.give + ' points, averaged over ' + D.census.years + '. It covers a different period from the monthly rates above. See the ' + '<a href="' + L.profile + '">Neighborhood Profile</a>.'
  ];
  X.T['dc-economy'] = {
    name: 'DC economy', color: '#2a4f96', ask: 'Jobs, offices, hotels and the city’s finances, for all of DC', citywide: true, page: 'dc-economy', render: page, note: note,
    source: ['DC Office of the Chief Financial Officer, Economic and Revenue Trends', 'https://cfo.dc.gov/page/economic-and-revenue-trends'],
    newest: name(last), csv: function () {
      var r = [['Measure', 'Period', 'Value', 'Source']], put = function (m, p, v, s) { r.push([m, p, v, L[s]]); };
      J.forEach(function (v, i) { put('Jobs located in DC, seasonally adjusted', name(i), Math.round(v * 1000), 'jobs'); }); R.forEach(function (v, i) { put('Unemployment rate, DC residents, seasonally adjusted, %', name(i), v == null ? '' : v, 'rate'); });
      put('Federal jobs in DC', name(last), D.federal[0], 'industry'); put('Federal jobs in DC', name(last - 12), D.federal[1], 'industry');
      put('Office space vacant, %', months3(D.office.quarter), D.office.now, 'trends'); put('Hotel rooms filled, %', '12 months through ' + ym(D.hotel.month), D.hotel.now, 'trends'); D.hotel.years.forEach(function (y) { put('Hotel rooms filled, %', 'Fiscal ' + y[0], y[1], 'trends'); });
      D.wards.concat([total]).forEach(function (w, i) { var n = 'Unemployment rate, ' + (i < 8 ? 'Ward ' + (i + 1) : 'all wards') + ', not seasonally adjusted, %'; put(n, ym(D.wardsMonth), share(w[1], w[0]).toFixed(1), 'wards'); put(n, 'A year before ' + ym(D.wardsMonth), share(w[3], w[2]).toFixed(1), 'wards'); });
      D.ratings.forEach(function (q) { put('General obligation bond rating, ' + q[0].replace('&amp;', '&'), 'As of ' + (E.checked || D.checked), q[1], 'ratings'); });
      D.reserves.forEach(function (q) { put('Required reserves set aside, $ millions', 'September 30, ' + q[0], q[1], 'reserves'); put('Required reserves still needed, $ millions', 'September 30, ' + q[0], q[2], 'reserves'); });
      [['revenue', 'Revenue'], ['spending', 'Spending']].forEach(function (q) { put('General Fund ' + q[1].toLowerCase() + ', final budget, $ millions', 'Fiscal ' + D.budget.year, D.budget[q[0]][0], 'budget'); put('General Fund ' + q[1].toLowerCase() + ', actual, $ millions', 'Fiscal ' + D.budget.year, D.budget[q[0]][1], 'budget'); });
      put('Local revenue expected, $ millions', 'Fiscal ' + (D.forecast.year - 1), D.forecast.now, 'letter'); put('Local revenue expected, $ millions', 'Fiscal ' + D.forecast.year, D.forecast.next, 'letter');
      if (E.gdp) E.gdp.quarters.forEach(function (q) { put('Real gross domestic product, yearly pace, millions of 2017 dollars', quarter(q[0]), q[1], 'gdp'); });
      if (E.census) E.census.quarters.forEach(function (q) { put('DC taxes, Census Bureau count, $ millions', quarter(q[0]), q[1], 'qtax'); });
      if (E.taxes) [['all', 'All taxes'], ['income', 'Income and business income taxes'], ['sales', 'Sales taxes'], ['property', 'Property taxes'], ['other', 'Other taxes']].forEach(function (q) { var v = E.taxes[q[0]], t = E.taxes.month; put(q[1] + ', fiscal year to date, $ millions', 'Through ' + ym(t), v[2], 'cash'); put(q[1] + ', fiscal year to date, $ millions', 'Through ' + ym((+t.slice(0, 4) - 1) + t.slice(4)), v[3], 'cash'); });
      if (E.prices) [['cpi', 'Consumer price index, Washington area'], ['pay', 'Average hourly pay, private jobs in DC, $']].forEach(function (q) { var v = E.prices[q[0]]; put(q[1], ym(v.month), v.now, q[0]); put(q[1], ym((+v.month.slice(0, 4) - 1) + v.month.slice(4)), v.before, q[0]); });
      if (E.permits) [['buildings', 'Permits for new buildings', 'permits'], ['homes', 'New homes approved', 'homes']].forEach(function (q) { var t = E.permits.end; put(q[1], '12 months through ' + ym(t), E.permits[q[0]][0], q[2]); put(q[1], '12 months through ' + ym((+t.slice(0, 4) - 1) + t.slice(4)), E.permits[q[0]][1], q[2]); });
      return r;
    }, icon: X.T.housing.icon.replace(/>.*<\/svg>$/, '><path d="M6 19L24 8l18 11zM11 19v15M20 19v15M28 19v15M37 19v15M9 34h30M6 41h36"/></svg>')
  };
})(window);
