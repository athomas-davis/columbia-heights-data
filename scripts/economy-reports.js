/* Reads the reports DC puts out as documents, for scripts/economy-data.js.
     wards     DOES, unemployment by ward. Monthly PDF with real text
     trend     CFO Economic and Revenue Trends. Monthly PDF whose pages are pictures, so each table is read three times
               and a number counts only if two readings agree and the table's own arithmetic works out
     forecast  CFO revenue estimate letter. Four a year, PDF with real text
     ratings   dcbonds.com, general obligation bonds
   Each parse function takes text and gives figures or throws. Nothing here saves anything.   */
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], M = MONTH.join('|');
const must = (ok, why) => { if (!ok) throw new Error(why); };
const ym = (name, y) => y + '-' + String(MONTH.findIndex(m => m.toLowerCase() === name.toLowerCase()) + 1).padStart(2, '0');
const said = t => MONTH[+t.slice(5) - 1] + ' ' + t.slice(0, 4), year0 = t => (+t.slice(0, 4) - 1) + t.slice(4);
const n = s => { s = s.replace(/^(.+\.\d)\.$/, '$1').replace(/(\d,?)\/(?=\d)/, '$17'); return /^[−–-]?\$?\d[\d,]*(\.\d+)?$/.test(s) ? +s.replace(/[$,]/g, '').replace(/[−–]/, '-') : null; };   // a picture's 7 can read as a slash. The table's arithmetic catches a wrong guess
const links = (html, base, re) => [...new Set([...html.matchAll(/href="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, '&')).filter(u => re.test(u) && !/readspeaker/.test(u)).map(u => new URL(u, base).href))];

// ---- ward unemployment. Gives [labor force, unemployed, a year earlier: labor force, unemployed] for wards 1 to 8
function wards(text) {
  const parts = {}, L = text.split('\n'); let at = null, order = [];
  for (const l of L) {
    const h = l.match(new RegExp('^\\s*(' + M + ')\\s+(20\\d\\d)\\s*(\\([prb]\\))?\\s*$', 'i')); if (h) { at = ym(h[1], h[2]); order.push(at); parts[at] = []; continue; }
    const r = l.match(/^\s*([1-8])\s+([\d,]+)\s+([\d,]+)\s+([\d,]+)\s+([\d.]+)\s*%?\s*$/); if (r && at) parts[at].push(r.slice(1).map(n));
  }
  must(order.length > 1, 'The ward file does not name its months'); const month = order.slice().sort().pop(), then = year0(month); must(order[0] === month, 'The ward file’s first table is not its newest month'); must(parts[then], 'The ward file has no figures for ' + then);
  for (const m of [month, then]) { must(parts[m].length === 8 && parts[m].every((r, i) => r[0] === i + 1), 'The ward file does not list wards 1 to 8 for ' + m);
    parts[m].forEach(r => { must(r[1] > 15000 && r[1] < 150000 && Math.abs(r[1] - r[2] - r[3]) <= 2, 'Ward ' + r[0] + ' does not add up for ' + m); must(Math.abs(r[3] / r[1] * 100 - r[4]) < .06, 'Ward ' + r[0] + '’s rate does not match its counts for ' + m); }); }
  return { month, wards: parts[month].map((r, i) => [r[1], r[3], parts[then][i][1], parts[then][i][3]]) };
}

// ---- the trend report. readings: [[page text, ...], ...], the same pages read more than once
const agree = (list, what) => { const c = {}; list.filter(v => v != null).forEach(v => { const k = JSON.stringify(v); c[k] = (c[k] || 0) + 1; }); const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; must(best && best[1] > 1, 'Two readings of ' + what + ' did not agree'); return JSON.parse(best[0]); };
const cols = (lists, i, what) => agree(lists.map(l => l && l[i] !== undefined ? l[i] : null), what);
const row = (page, re) => { const l = page && page.split('\n').find(x => re.test(x)); return l ? l.replace(re, '').trim().split(/\s+/).map(n) : null; };
const pages = (readings, re) => readings.map(r => r.find(p => re.test(p)));
function trend(readings) {
  const month = agree(readings.map(r => { const m = r[0].match(new RegExp('Trends:?\\s+(' + M + ')\\s+(20\\d\\d)', 'i')); return m ? ym(m[1], m[2]) : null; }), 'the report’s month');
  const r = { month, missed: [] }; for (const [k, f] of [['office', office], ['hotel', hotel], ['taxYears', taxYears]]) try { r[k] = f(readings, month); } catch (e) { r.missed.push([k, e.message]); }   // one bad table does not hold back the others
  return r;
}
function office(readings) {   // Table 12. A row is: quarter, buildings, inventory, change, occupied, change, vacant, percent vacant, rent ...
  const P = pages(readings, /DC commercial office space/i), rows = P.map(p => { const o = {}; (p || '').split('\n').forEach(l => { const m = l.match(/^\W*(20\d\d)\s?q([1-4])\s+(.*)$/); if (m && !o[m[1] + ' q' + m[2]]) { const t = m[3].split(/\s+/).map(n); if (t.length > 6) o[m[1] + ' q' + m[2]] = t; } }); return o; });
  const q = agree(rows.map(o => Object.keys(o).sort().pop()), 'the newest office quarter'), y = +q.slice(0, 4), one = k => { const l = rows.map(o => o[k]), g = i => cols(l, i, 'office space in ' + k), r = { all: g(1), used: g(3), empty: g(5), rate: g(6) };
    must(r.all > 100 && r.all < 250 && Math.abs(r.all - r.used - r.empty) < .16, 'Office space for ' + k + ' does not add up'); must(Math.abs(r.empty / r.all * 100 - r.rate) < .11, 'The office rate for ' + k + ' does not match its own space'); return r.rate; };
  const now = one(q), prose = agree(P.map(p => { const m = (p || '').match(/vacancy rate[^%]{0,40}?(\d\d\.\d)%/i); return m ? +m[1] : null; }), 'the office sentence'); must(prose === now, 'The report’s sentence says ' + prose + '% vacant and its table says ' + now + '%');
  let old = null; for (const k of rows.flatMap(o => Object.keys(o)).filter((k, i, a) => a.indexOf(k) === i).sort()) { if (+k.slice(0, 4) > y - 3) break; try { old = [k, one(k)]; break; } catch (e) {} }
  return { quarter: q, now, before: one((y - 1) + q.slice(4)), old };
}
function hotel(readings, month) {   // Table 17. A row is: this month, 12 months, then fiscal years, newest first
  const P = pages(readings, /Hospitality industry/i), end = agree(P.map(p => { const m = (p || '').match(new RegExp('Hospitality industry:?\\s+(' + M + ')\\s+(20\\d\\d)', 'i')); return m ? ym(m[1], m[2]) : null; }), 'the hotel table’s month');
  must(end < month && (+month.slice(0, 4) - +end.slice(0, 4)) * 12 + +month.slice(5) - +end.slice(5) < 4, 'The hotel table’s month does not fit the report');
  const years = agree(P.map(p => { const l = (p || '').split('\n').find(x => /^Indicat\w+\b.*Units.*FY/.test(x)); return l ? [...l.matchAll(/FY ?(20\d\d)/g)].map(m => +m[1]) : null; }), 'the hotel table’s years'); must(years.length > 1 && years.every((v, i) => !i || v === years[i - 1] - 1), 'The hotel table’s years are out of order');
  const get = (re, i, what) => cols(P.map(p => { const r = row(p, re); return r && r.length === years.length + 2 ? r : null; }), i, what);   // a split number would shift the columns, so the count must be right
  const occ = i => get(/^.*Occupancy rate\s*%?\s*/i, i, 'rooms filled'), sold = i => get(/^.*Hotel room-days sold\s+\(\S+\s*/i, i, 'rooms sold'), rate = get(/^.*Average room rate\s*[$¢§S]\s*/, 1, 'the room rate'), money = get(/^.*Room revenue \(\$?M\)\s*/i, 1, 'room revenue');
  const r = { month: end, now: occ(1), last: [occ(0), money], years: [[years[0], occ(2)], [years[1], occ(3)]] }, all = [r.now, r.years[0][1], r.years[1][1]]; must(all.every(v => v > 30 && v < 95), 'The hotel figures look wrong');
  if (end.slice(5) === '09' && years[0] === +end.slice(0, 4)) must(r.now === r.years[0][1], 'The hotel table’s year ending in September does not match its fiscal year'); must(Math.abs(money / rate / sold(1) - 1) < .04, 'Hotel revenue, room rate and rooms sold do not fit together'); must(Math.abs((sold(1) / r.now) / (sold(2) / all[1]) - 1) < .15, 'Hotel rooms sold and rooms filled do not fit together'); return r;
}
function taxYears(readings) {   // Table 20, whole fiscal years. The parts must add up to the total
  const P = pages(readings, /Tax collections: /i), years = agree(P.map(p => { const l = (p || '').split('\n').find(x => /^\W*\(?\$ ?millions\)?.*FY/.test(x)); return l ? [...l.matchAll(/FY ?(20\d\d)(?! ?to ?date)/g)].map(m => +m[1]) : null; }), 'the tax table’s years');
  const get = (re, i, what) => cols(P.map(p => row(p, re)), i, what), out = {}, first = 2;
  for (const j of [0, 1]) { const v = i => re => get(re, i, 'a tax line for fiscal ' + years[j]), g = v(first + j), total = g(/^Total taxes\s+/i), parts = [/^Real Property\s+/i, /^General sales\s+/i, /^Individual income\s+/i, /^Corporate franchise\s+/i, /^Unincorporated bus\.?\s+/i, /^Deed Taxes\W*\s+/i, /^Other taxes\s+/i].map(g);
    must(total > 5000 && total < 25000 && Math.abs(parts.reduce((s, x) => s + x, 0) - total) < 1.1, 'The taxes for fiscal ' + years[j] + ' do not add up to the total'); out[years[j]] = total; }
  return out;
}

// ---- the revenue letter. had: the forecast on the page now
function forecast(text, had) {
  const d = text.match(new RegExp('^\\s*(' + M + ') (\\d{1,2}), (20\\d\\d)\\s*$', 'm')), re = text.match(new RegExp('Re:\\s+(' + M + ') (20\\d\\d) Revenue Estimate', 'i')); must(d && re, 'The revenue letter has no date or title'); const name = re[1] + ' ' + re[2], date = ym(d[1], d[3]) + '-' + d[2].padStart(2, '0');
  const next = new Date(Date.parse(date + 'T12:00:00Z') + 864e5), fy = next.getUTCFullYear() + (next.getUTCMonth() > 8 ? 1 : 0);   // the fiscal year under way, or starting the next day
  const L = text.split('\n'), nums = l => (l.match(/\(?-?\$?\d[\d,]*(\.\d+)?\)?/g) || []).map(x => (/^\(|-/.test(x) ? -1 : 1) * +x.replace(/[^\d.]/g, '')), at = q => L.findIndex(l => q.test(l));
  const i = at(/^\s*LOCAL FUND REVENUE\s+\d+,\d{3},\d{3}/);   // Table 1, in thousands. A letter that changes nothing can come without it
  if (i < 0) { const same = text.slice(0, 6000).replace(/\s+/g, ' ').match(new RegExp('unchanged from the (' + M + ') (20\\d\\d)', 'i')); must(same && had && had.year === fy && ym(same[1], same[2]) === had.set, 'The ' + name + ' letter has no table that can be read'); return { said: date, set: ym(re[1], re[2]), year: had.year, next: had.next, now: had.now }; }
  let y = null; for (let k = i; k >= 0 && !y; k--) if (/^\s*(FY ?20\d\d\s+){4,}/.test(L[k] + ' ')) y = [...L[k].matchAll(/FY ?(20\d\d)/g)].map(m => +m[1]); must(y && y.every((v, k) => !k || v === y[k - 1] + 1), 'The revenue letter’s years cannot be read');
  const get = q => nums(L[at(q)] || ''), v = nums(L[i]), gross = get(/^\s*GROSS REVENUE\s+\d+,/), other = get(/^\s*OTHER FUNDS\s+\d+,/), pct = get(/^\s*LOCAL FUND REVENUE\s+-?\d+\.\d%/); must([v, gross, other, pct].every(q => q.length === y.length), 'The revenue letter’s table has a gap');
  v.forEach((q, k) => { must(Math.abs(gross[k] - q - other[k]) < 5, 'The revenue letter’s table does not add up'); if (k) must(Math.abs((q / v[k - 1] - 1) * 100 - pct[k]) < .06, 'The revenue letter’s table does not match its own yearly change'); });
  const c = y.indexOf(fy); must(c > 0, 'The revenue letter does not cover fiscal ' + fy + ' and the year before'); must(v[c] > 5e6 && v[c] < 25e6 && Math.abs(v[c] / v[c - 1] - 1) < .25, 'The revenue letter’s figures look wrong'); const mil = q => Math.round(q / 100) / 10;
  return { said: date, set: ym(re[1], re[2]), year: fy, next: mil(v[c]), now: mil(v[c - 1]) };
}

function ratings(html) {
  const t = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&(rsquo|#8217|#x2019|#39);/g, '’').replace(/\s+/g, ' ');
  const m = t.match(/General Obligation Bonds\s+Moody[’']s\s+(Aaa|(?:Aa|A|Baa|Ba|B)[123])\s+S&P\s+([AB]{1,3}[+-]?)\s+Fitch\s+([AB]{1,3}[+-]?)\s/); must(m, 'The bond ratings are not in the usual place'); return [['Moody’s', m[1]], ['S&amp;P', m[2]], ['Fitch', m[3]]];
}

// ---- tools. Ubuntu's own packages, installed only on a day with a new report to read
function tool(cmd, pkg) { try { cp.execSync('command -v ' + cmd, { stdio: 'ignore', shell: '/bin/bash' }); } catch (e) { must(process.env.GITHUB_ACTIONS, cmd + ' is not installed'); cp.execSync('sudo apt-get update -qq && sudo apt-get install -y -qq ' + pkg, { stdio: 'ignore' }); } }
function pdfText(buf) { tool('pdftotext', 'poppler-utils'); must(buf.slice(0, 5).toString() === '%PDF-', 'That is not a PDF'); return cp.execFileSync('pdftotext', ['-layout', '-', '-'], { input: buf, maxBuffer: 5e7 }).toString(); }
function pdfPictures(buf) {   // three readings of the pages that matter, at three sizes
  tool('pdftoppm', 'poppler-utils'); tool('tesseract', 'tesseract-ocr'); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'report-')), file = path.join(dir, 'r.pdf'), read = f => cp.execFileSync('tesseract', [f, '-', '--psm', '6'], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 5e7 }).toString();
  try { fs.writeFileSync(file, buf); const out = [], want = [];
    [200, 300, 400].forEach((dpi, k) => { cp.execFileSync('pdftoppm', ['-r', String(dpi), '-gray', '-png', file, path.join(dir, 'p' + k)]); const f = fs.readdirSync(dir).filter(x => x.startsWith('p' + k + '-')).sort(); must(f.length > 5 && f.length < 40, 'The report has an unusual number of pages');
      out.push(f.map((x, i) => { if (k && !want[i]) return ''; const t = read(path.join(dir, x)); if (!k) want[i] = !i || /commercial office|hospitality|tax collections/i.test(t); return t; })); }); return out;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
module.exports = { wards, trend, office, hotel, taxYears, forecast, ratings, links, pdfText, pdfPictures, ym, said, MONTH };
