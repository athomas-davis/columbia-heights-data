/* Reads the DC economy page's self-updating figures and saves data/economy.js.   node scripts/economy-data.js
   Each source is kept on its own: if one is down or looks wrong, its saved figures stay and the others still update.
     taxes    CFO Monthly Cash Report (Tableau Public), checked against the Census Bureau's quarterly count
     gdp      Bureau of Economic Analysis, through FRED
     prices   Bureau of Labor Statistics, Washington area
     pay      Bureau of Labor Statistics, private jobs in DC
     permits  Open Data DC (Department of Buildings), beside the Census Bureau's count of homes approved, through FRED */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), out = path.join(__dirname, '../data/economy.js'), HEAD = 'window.CHEconomy = ', FROM = 2019;
const today = new Date().toISOString().slice(0, 10), year = +today.slice(0, 4);
let old = {}; try { old = JSON.parse(fs.readFileSync(out, 'utf8').slice(HEAD.length).replace(/;\s*$/, '')); } catch (e) {}

async function get(url, opt) {
  for (let i = 1; ; i++) try {
    const r = await fetch(url, Object.assign({ signal: AbortSignal.timeout(60000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; daily figures)' } }, opt));
    if (!r.ok) throw new Error(r.status + ' from ' + new URL(url).host); return Buffer.from(await r.arrayBuffer());
  } catch (e) { if (i === 4) throw e; await new Promise(f => setTimeout(f, i * 5000)); }
}
const must = (ok, why) => { if (!ok) throw new Error(why); };
async function fred(id) {   // [['2026-07', 147008.2], ...]
  const L = (await get('https://fred.stlouisfed.org/graph/fredgraph.csv?id=' + id + '&cosd=' + FROM + '-01-01')).toString().trim().split(/\r?\n/);
  must(L[0] === 'observation_date,' + id, id + ' is not in the usual form'); return L.slice(1).map(l => l.split(',')).filter(r => r[1] !== '' && !isNaN(r[1])).map(r => [r[0].slice(0, 7), +r[1]]);
}
async function bls(ids) {   // their open service allows ten years and 25 series a call
  const j = JSON.parse(await get('https://api.bls.gov/publicAPI/v1/timeseries/data/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ seriesid: ids, startyear: String(year - 3), endyear: String(year) }) })), o = {};
  must(j.status === 'REQUEST_SUCCEEDED', 'BLS: ' + (j.message || []).join(' ')); j.Results.series.forEach(s => { o[s.seriesID] = s.data.filter(r => /^M(0\d|1[0-2])$/.test(r.period) && !isNaN(r.value)).map(r => [r.year + '-' + r.period.slice(1), +r.value]).reverse(); }); return o;
}
const back = (ym, months) => { const t = +ym.slice(0, 4) * 12 + +ym.slice(5) - 1 - months; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
const recent = (rows, days, what) => must(rows.length && Date.parse(today) - Date.parse(rows[rows.length - 1][0] + '-01') < days * 864e5, what + ' has no recent figures');

const BOOK = 'onlinecashreport_16492701662020';
async function period() {   // the CSV does not say which month it covers. The workbook does, in its saved filters.
  const b = await get('https://public.tableau.com/workbooks/' + BOOK + '.twb'); let x = b.toString();
  if (b.slice(0, 2).toString() === 'PK') for (let i = b.indexOf('PK\x01\x02', 0, 'latin1'); i >= 0; i = b.indexOf('PK\x01\x02', i + 46, 'latin1')) {
    if (!/\.twb$/.test(b.slice(i + 46, i + 46 + b.readUInt16LE(i + 28)).toString())) continue;
    const at = b.readUInt32LE(i + 42), s = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28), raw = b.slice(s, s + b.readUInt32LE(i + 20)); x = (b.readUInt16LE(i + 10) ? zlib.inflateRawSync(raw) : raw).toString(); break;
  }
  const m = x.match(/function='member' level='\[mn:Month:ok\]' member='(\d+)'/), y = x.match(/function='member' level='\[none:Calendar Year:nk\]' member='&quot;(20\d\d)&quot;'/);
  must(m && y, 'The cash report does not say which month it covers'); return y[1] + '-' + m[1].padStart(2, '0');
}
async function taxes() {
  const month = await period(), t = (await get('https://public.tableau.com/views/' + BOOK + '/Dashboard1.csv?:showVizHome=no')).toString(), v = {};
  t.trim().split(/\r?\n/).slice(1).forEach(l => { const r = l.match(/^(\d{4}),(.*?),([^,"]+|"[^"]*"),"?(-?[\d.,]+)"?$/); if (r) { must(r[1] === month.slice(0, 4), 'The cash report’s year does not match'); (v[r[3].replace(/"/g, '')] = v[r[3].replace(/"/g, '')] || {})[r[2]] = +r[4].replace(/,/g, ''); } });
  const row = k => { const q = v[k]; must(q, 'No “' + k + '” in the cash report'); const a = ['This Month Collections $000s', 'Last Year Collections $000s', 'FY YTD', 'Previous FY YTD'].map(c => { must(!isNaN(q[c]), 'No “' + c + '” for ' + k); return Math.round(q[c] / 1e4) / 100; }); return a; };   // $ millions
  // "Sales & Use" already includes the "Selective Sales" line
  const r = { month, all: row('Total Tax Revenue (gross)'), income: row('Income/Franchise Tax (gross)'), sales: row('Sales & Use Tax (gross)'), property: row('Property Tax (gross)') };
  const rest = ['Gross Receipts Tax (gross)', 'Other Tax (gross)'].map(row); r.other = r.all.map((_, i) => Math.round(rest.reduce((s, q) => s + q[i], 0) * 100) / 100);
  r.all.forEach((n, i) => must(Math.abs(n - r.income[i] - r.sales[i] - r.property[i] - r.other[i]) < 1, 'The cash report’s taxes do not add up to its total'));
  must(r.all[2] > 100 && r.all[2] < 20000 && Math.abs(r.all[2] / r.all[3] - 1) < .5, 'The cash report’s totals look wrong');
  const had = old.taxes; if (had) must(month >= had.month, 'The cash report went back to ' + month); return r;
}
async function census() { const q = await fred('QTAXTOTALQTAXCAT3DCNO'); recent(q, 300, 'Census tax count'); must(q.every(r => r[1] > 500 && r[1] < 9000), 'The Census tax count looks wrong'); return { quarters: q }; }
async function gdp() { const q = await fred('DCRQGSP'); recent(q, 300, 'GDP'); must(q.every(r => r[1] > 90000 && r[1] < 300000), 'GDP looks wrong'); return { quarters: q }; }
async function prices() {
  const o = await bls(['CUURS35ASA0', 'SMU11000000500000003']), cpi = o.CUURS35ASA0, pay = o.SMU11000000500000003; recent(cpi, 150, 'Prices'); recent(pay, 120, 'Pay');
  const f = await fred('SMU11000000500000003'), a = pay[pay.length - 1], b = f.find(r => r[0] === a[0]); if (b) must(b[1] === a[1], 'BLS and FRED disagree on pay for ' + a[0]);
  const pair = (l, what) => { const n = l[l.length - 1], p = l.find(r => r[0] === back(n[0], 12)); must(p, 'No ' + what + ' a year earlier'); must(Math.abs(n[1] / p[1] - 1) < .2, what + ' look wrong'); return { month: n[0], now: n[1], before: p[1] }; };
  return { cpi: pair(cpi, 'prices'), pay: pair(pay, 'pay') };
}
async function permits() {   // twelve full months, ending with the newest month the Census Bureau has, against the twelve before
  const c = (await fred('DCBPPRIV')); recent(c, 120, 'Census homes count'); const end = c[c.length - 1][0], start = back(end, 11), start0 = back(end, 23), upto = back(end, -1);
  const homes = (a, b) => { const l = c.filter(r => r[0] >= a && r[0] < b); must(l.length === 12, 'A month is missing from the Census homes count'); return l.reduce((s, r) => s + r[1], 0); };
  const base = 'https://maps2.dcgis.dc.gov/dcgis/rest/services/FEEDS/DCRA/MapServer', layers = JSON.parse(await get(base + '?f=json')).layers, count = async (a, b) => {
    let n = 0; for (let y = +a.slice(0, 4); y <= +b.slice(0, 4); y++) {
      if (y + '-01' >= b) continue; const l = layers.find(q => q.name === 'Building Permits - ' + y); must(l, 'No ' + y + ' permits on Open Data DC');
      const w = "PERMIT_TYPE_NAME='CONSTRUCTION' AND PERMIT_SUBTYPE_NAME='NEW BUILDING' AND ISSUE_DATE >= DATE '" + a + "-01' AND ISSUE_DATE < DATE '" + b + "-01'", j = JSON.parse(await get(base + '/' + l.id + '/query?f=json&returnCountOnly=true&where=' + encodeURIComponent(w)));
      must(j.count >= 0, 'Open Data DC did not count ' + y + ' permits'); console.log('  new-building permits in the ' + y + ' file: ' + j.count); n += j.count; } return n; };
  const r = { end, start, buildings: [await count(start, upto), await count(start0, start)], homes: [homes(start, upto), homes(start0, start)] };
  must(r.buildings.every(n => n > 30 && n < 3000) && r.homes.every(n => n > 100), 'The permit counts look wrong'); return r;
}

(async () => {
  const d = { checked: today, seen: Object.assign({}, old.seen) }, jobs = { taxes, census, gdp, prices, permits }; let stuck = false;
  for (const k of Object.keys(jobs)) {
    try { d[k] = await jobs[k](); d.seen[k] = today; console.log(k + ' ' + JSON.stringify(d[k]).slice(-420)); }
    catch (e) { if (old[k]) d[k] = old[k]; console.log('::warning::' + k + ' did not update, so the saved figures stay. ' + e.message); if (!d.seen[k] || Date.parse(today) - Date.parse(d.seen[k]) > 14 * 864e5) stuck = true; }
  }
  fs.writeFileSync(out, HEAD + JSON.stringify(d) + ';\n');
  if (stuck) process.exitCode = 1;   // one bad day is quiet, since tomorrow's run tries again. Two weeks of them is not.
})();
