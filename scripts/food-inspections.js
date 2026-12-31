/* Makes data/food.json from DC Health's public inspection site.  node scripts/food-inspections.js [most reports to read]
   1. Ask the site for every inspection of the last three years in Ward 1, and in the wards around it, since DC Health files some businesses under the wrong ward.
   2. Keep the businesses whose street address DC's address list puts in this ANC.
   3. Read the reports not read before, one at a time with a pause between them.
   Names, phone numbers and emails on the reports are never saved. */
const fs = require('fs'), path = require('path'), cfg = require('../js/config.js'), { getJson } = require('../js/data.js');
const SITE = 'https://dc.healthinspections.us/', WARD = 'Ward 1', NEAR = ['Ward 2', 'Ward 4', 'Ward 5', 'Ward 6'], PAUSE = 2000, AGAIN = 14;   // reports newer than AGAIN days are read again, in case DC Health corrects them
const OUT = path.join(__dirname, '../data/food.json');
const wait = ms => new Promise(r => setTimeout(r, ms)), iso = d => d.toISOString().slice(0, 10);

// ---- reading pages ----
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', deg: '°', rsquo: '’', ndash: '–', mdash: '-' };
const plain = h => String(h).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ')
  .replace(/&(#x?[\da-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] || ' ').replace(/\s+/g, ' ').trim();
const attr = (tag, name) => { const m = tag.match(new RegExp('\\b' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i')); return m ? (m[2] ?? m[3] ?? m[4] ?? '').replace(/&amp;/g, '&') : null; };

// fill in the site's own search form, whatever its fields are called
function searchForm(html, from, to, want = WARD) {
  const form = (html.match(/<form[\s\S]*?<\/form>/gi) || []).find(f => f.includes(WARD)); if (!form) throw new Error('The search form was not found.');
  const f = new URLSearchParams(); let dates = 0, ward = false;
  for (const m of form.matchAll(/<select[\s\S]*?<\/select>|<input[^>]*>/gi)) {
    const t = m[0], name = attr(t, 'name'), kind = (attr(t, 'type') || 'text').toLowerCase(); if (!name) continue;
    if (/^<select/i.test(t)) {
      const opts = [...t.matchAll(/(<option[^>]*>)([^<]*)/gi)].map(o => ({ v: attr(o[1], 'value') ?? plain(o[2]), t: plain(o[2]), on: /\bselected\b/i.test(o[1]) }));
      const pick = opts.find(o => o.t === want) || opts.find(o => o.on) || opts[0]; if (pick && pick.t === want) ward = true; f.append(name, pick ? pick.v : '');
    } else if (/^\d\d?\/\d\d?\/\d{4}$/.test(attr(t, 'value') || '')) f.append(name, [from, to][dates++] || attr(t, 'value'));
    else if (!/^(reset|button|image|checkbox|radio)$/.test(kind)) f.append(name, attr(t, 'value') || '');
  }
  if (!ward || dates !== 2) throw new Error('The search form has changed.');
  return { url: new URL(attr(form.match(/<form[^>]*>/i)[0], 'action') || '', SITE).href, method: (attr(form.match(/<form[^>]*>/i)[0], 'method') || 'get').toUpperCase(), fields: f };
}
const MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
function readList(html) {
  return html.split(/<h3\b/i).slice(1).map(part => {
    const id = part.match(/permitID=(\d+)[^>]*>([\s\S]*?)<\/a>/i), first = part.search(/<a[^>]*inspectionID/i); if (!id || first < 0) return null;
    const m = plain(part.slice(0, first).replace(/[\s\S]*?<\/h3>/i, '')).match(/^(.*?)\s*Ward:(.*?)Type:\s*(.*)$/i), quad = m && (m[2].match(/Quad:\s*([NS][EW])/i) || [])[1];
    const visits = [...part.matchAll(/(<a[^>]*inspectionID=(\d+)[^>]*>)([\s\S]*?)<\/a>/gi)].map(m => { const t = plain(m[3]).match(/^(.*?):\s*\w+day,\s*(\w+)\s+(\d+),\s*(\d{4})/); return t && { id: +m[2], href: new URL(attr(m[1], 'href'), SITE).href, date: t[4] + '-' + String(MON.indexOf(t[2].toLowerCase()) + 1).padStart(2, '0') + '-' + t[3].padStart(2, '0'), kind: t[1] }; }).filter(Boolean);
    return m && visits.length ? { id: +id[1], name: plain(id[2]), raw: m[1], quad, type: m[3], visits } : null;
  }).filter(Boolean);
}
function readReport(html, titles) {
  const cut = html.search(/CORRECTIVE\s+ACTIONS/i), top = plain(cut > 0 ? html.slice(0, cut) : html);
  const h = top.match(/Priority\s+Violations\s+(\d+)\s+COS\s+(\d+)\s+R\s+(\d+)\s+Priority\s+Foundation\s+Violations\s+(\d+)\s+COS\s+(\d+)\s+R\s+(\d+)\s+Core\s+Violations\s+(\d+)\s+COS\s+(\d+)\s+R\s+(\d+)/i);
  if (!h) return null;
  const n = h.slice(1).map(Number), out = { p: n.slice(0, 3), pf: n.slice(3, 6), c: n.slice(6, 9), items: [] };
  const cells = r => [...r.matchAll(/<td[^>]*>((?:(?!<\/?td\b)[\s\S])*)<\/td>/gi)].map(m => plain(m[1]));
  if (titles) { const t = cells(html.slice(0, Math.max(cut, 0))); t.forEach((x, i) => { const m = (/^\d{1,2}\.$/.test(x) ? x + (t[i + 1] || '') : x).match(/^(\d{1,2})\.\s*([A-Z].{5,})$/); if (m && +m[1] < 70) titles[m[1]] = m[2]; }); }
  if (cut > 0) for (const row of html.slice(cut).split(/<tr\b/i).slice(1)) {
    const c = cells(row), m = c.length > 2 && c[0].match(/^(\d{1,2})\.\s*-?\s*(.*)$/); if (!m) continue;
    const mark = c[2].match(/\b(Pf|P|C)\W*$/) || c[2].match(/[.:;]\s+(Pf|P|C)\s+(?=[(A-Z])/), days = m[2].match(/within\s+(\d+)\s+calendar\s+days/i);
    out.items.push([+m[1], mark ? mark[1] : 'C', /corrected\s+on\s*-?\s*site/i.test(m[2]) ? 0 : days ? +days[1] : null].concat(titles && !titles[m[1]] ? [c[1]] : []));
  }
  // the rows should add up to the counts DC Health printed at the top. If not, leave the categories off the rows.
  const tally = k => out.items.filter(i => i[1] === k).length;
  if (tally('P') !== out.p[0] || tally('Pf') !== out.pf[0] || tally('C') !== out.c[0]) out.items = out.items.map(i => [i[0], null].concat(i.slice(2)));
  return out;
}

// ---- names and addresses ----
const LONG = { ST: 'STREET', AVE: 'AVENUE', AV: 'AVENUE', RD: 'ROAD', PL: 'PLACE', TER: 'TERRACE', TERR: 'TERRACE', CT: 'COURT', DR: 'DRIVE', LN: 'LANE', SQ: 'SQUARE', NORTHWEST: 'NW' };
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] || 'TH');
function address(raw, quad) {   // written the way DC's address list writes it
  const w = raw.toUpperCase().replace(/\s*\bWASHINGTON\b.*$/, '').replace(/[^A-Z0-9 ]/g, ' ').trim().split(/\s+/);
  if (/^\d+$/.test(w[1]) && w.length > 3 && !LONG[w[2]]) w.splice(1, 1);             // 1390-1392 Kenyon St
  if (/^\d+$/.test(w[1])) w[1] = nth(+w[1]);                                            // 3100 14 St
  const end = w.indexOf('NW'), a = w.map((x, i) => i > 1 && LONG[x] || x);
  if (end > 0) return a.slice(0, end + 1).join(' ');
  return a.join(' ') + (quad && !/^[NS][EW]$/.test(a[a.length - 1]) ? ' ' + quad.toUpperCase() : '');
}
const nice = a => a.toLowerCase().replace(/(^|[\s\/(&-])([a-z])/g, (m, b, c) => b + c.toUpperCase()).replace(/\bNw\b/, 'NW');
function title(n) {
  return n.replace(/\s*\(\s*[a-z]\s*\)/gi, '').replace(/\s+/g, ' ').trim().split(' ').map(w => /^[^AEIOUY\d]{2,4}$/.test(w) && !/^(ST|MT|DR|MR|MRS)\b/.test(w) || /^[A-Z]-\d/.test(w) ? w : nice(w)).join(' ').replace(/ (Of|The|And|De|La|Y)(?= )/g, m => m.toLowerCase());
}
const TYPES = { 'Restaurant Total': 'Restaurant', 'Marine-Food (Wholesale)': 'Seafood, wholesale', 'Marine-Food Prod (Retail)': 'Seafood, retail' };

// ---- the run ----
let jar = {};
async function page(url, opt, tries = 2) {
  const r = await fetch(url, Object.assign({ redirect: 'follow', signal: AbortSignal.timeout(120000) }, opt, { headers: Object.assign({ 'user-agent': 'Mozilla/5.0 (compatible; neighborhood food inspection lookup)', cookie: Object.entries(jar).map(c => c.join('=')).join('; ') }, opt && opt.headers) }));
  (r.headers.getSetCookie ? r.headers.getSetCookie() : []).forEach(c => { const m = c.match(/^([^=]+)=([^;]*)/); if (m) jar[m[1]] = m[2]; });
  if (r.status === 403 || r.status === 429) { const e = new Error('DC Health’s site turned the request away (' + r.status + ').'); e.stop = true; throw e; }
  if (r.status >= 500 && tries) { console.log('The site is busy (' + r.status + '). Waiting before one more try.'); await wait(60000 * (3 - tries)); return page(url, opt, tries - 1); }
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}
async function main() {
  const most = +process.argv[2] || 150, now = new Date(), start = new Date(now); start.setFullYear(start.getFullYear() - 3);
  const us = d => iso(d).replace(/(\d+)-(\d+)-(\d+)/, '$2/$3/$1'), old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT)) : { places: [], titles: {} };
  const blank = await page(SITE + '?a=Inspections');
  const ask = async ward => { const s = searchForm(blank, us(start), us(now), ward); await wait(PAUSE * 5); return readList(s.method === 'POST' ? await page(s.url, { method: 'POST', body: s.fields }) : await page(s.url + '?' + s.fields)); };
  const list = await ask(WARD);
  if (list.length < 100) throw new Error('Only ' + list.length + ' Ward 1 businesses came back, so nothing was saved.');
  const home = new Set(list.map(p => address(p.raw, p.quad)));
  for (const w of NEAR) {
    const more = await ask(w); if (!more.length) throw new Error(w + ' came back empty, so nothing was saved.');
    list.push(...more.filter(p => p.quad === 'NW' && /\b200(01|09|10|11)\b/.test(p.raw) && !list.some(q => q.id === p.id)));
  }

  const shops = list.filter(p => p.type !== 'Mobile Vending'), all = [...new Set(shops.map(p => address(p.raw, p.quad)))], where = {};
  for (let i = 0; i < all.length; i += 60) {
    const j = await getJson(cfg.base + cfg.layers.addresses + '/query', { where: 'ADDRESS IN (' + all.slice(i, i + 60).map(a => "'" + a.replace(/'/g, "''") + "'").join(',') + ')', outFields: 'ADDRESS,SMD', returnGeometry: 'false' }, { timeoutMs: 45000, tries: 8 });
    j.features.forEach(f => { where[f.attributes.ADDRESS] = String(f.attributes.SMD || '').replace(/^SMD\s*/, ''); });
  }
  const lost = all.filter(a => !where[a] && home.has(a)); console.log(list.length + ' in ' + WARD + ' and nearby, ' + lost.length + ' addresses not matched:', lost.join('; '));

  const read = {}; if (!old.sample) old.places.forEach(p => p.visits.forEach(v => { if (v.p) read[v.id] = v; }));
  const titles = Object.assign({}, old.titles), fresh = iso(new Date(now - AGAIN * 864e5));
  const places = shops.filter(p => (where[address(p.raw, p.quad)] || '').startsWith(cfg.anc)).map(p => { const a = address(p.raw, p.quad);
    return { id: p.id, name: title(p.name), type: TYPES[p.type] || p.type, address: nice(a), smd: where[a], visits: p.visits.sort((a, b) => a.date < b.date ? 1 : -1).map(v => Object.assign({}, read[v.id], v)) }; });
  if (!old.sample && places.length < old.places.length * .7) throw new Error('The list shrank from ' + old.places.length + ' to ' + places.length + ', so nothing was saved.');

  // DC Health's reports open only from the full link its own pages print, so keep that link's pattern
  const pattern = v => v.href.replace(/(inspectionID=)\d+/i, '$1{id}'), links = places.length ? pattern(places[0].visits[0]) : '';
  console.log(places.length + ' places here, ' + places.reduce((n, p) => n + p.visits.length, 0) + ' reports, ' + places.reduce((n, p) => n + p.visits.filter(v => pattern(v) !== links).length, 0) + ' with another kind of link');

  // newest reports first, so a short run still brings every business up to date
  const todo = places.flatMap(p => p.visits.map((v, i) => ({ v, i }))).filter(o => !o.v.p || o.v.date >= fresh).sort((a, b) => a.i - b.i || (a.v.date < b.v.date ? 1 : -1)).slice(0, most);
  let bad = 0, ok = 0, odd = 0;
  for (const { v } of todo) {
    await wait(PAUSE);
    try { const r = readReport(await page(v.href), titles); if (!r) throw new Error('no counts found'); Object.assign(v, r); ok++; bad = 0; if (r.items.some(i => !i[1])) odd++; if (ok <= 40) console.log(v.id, v.date, [r.p, r.pf, r.c].join(' / '), r.items.length + ' rows'); }
    catch (e) { console.log(v.id, e.message); if (e.stop || ++bad === 5) { if (!ok) throw e; break; } }
  }
  const left = places.reduce((n, p) => n + p.visits.filter(v => !v.p).length, 0);
  places.forEach(p => p.visits.forEach(v => { delete v.href; }));
  fs.writeFileSync(OUT, JSON.stringify({ made: now.toISOString(), from: iso(start), link: links, unmatched: lost.length, titles, places }));
  console.log(places.length + ' places, ' + ok + ' reports read, ' + left + ' still to read, ' + odd + ' where the rows and the counts differ');
}
module.exports = { searchForm, readList, readReport, address, title, nice };
if (require.main === module) main().catch(e => { console.error(e.message || e); process.exit(1); });
