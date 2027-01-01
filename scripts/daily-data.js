/* Counts every figure and saves data/saved.json, so the page opens instantly.  node scripts/daily-data.js */
const fs = require('fs'), path = require('path'), cfg = require('../js/config.js'), D = require('../js/data.js');
const out = path.join(__dirname, '../data/saved.json');
// What was saved last time, to fall back on. CDC's estimates and the Street Safety dashboard's figures
// are the same whichever year is being viewed, so any saved year will do for those.
let saved = {}; try { saved = JSON.parse(fs.readFileSync(out)).S; } catch (e) { /* first run */ }
function lastGood(k, y) {
  const any = Object.keys(saved).sort().reverse().map(x => saved[x].topics[k]).filter(Boolean), own = saved[y] && saved[y].topics[k];
  return Object.assign({}, own, { est: (any.find(t => t.est && t.est.length) || {}).est, safety: (any.find(t => t.safety) || {}).safety });
}
(async () => {
  const api = D.make(Object.assign({}, cfg, { timeoutMs: 45000, tries: 8, slow: true })), now = new Date().getFullYear(), S = {};
  const smds = (await api.start()).map(s => ({ id: s.id, feature: s.feature }));
  // in January the site is still on the year that ended, so the two it shows are saved as well as the new one
  for (let y = now; y >= Math.max(cfg.firstYear, D.defaultYear(cfg) - 1); y--) {
    const r = await api.build(y), bad = Object.keys(r.errors);
    // a day-old complete file is better than a new one with holes; early January may have no new-year file yet
    if (bad.length) { console.log(y, r.errors); if (y === D.defaultYear(cfg)) process.exit(1); continue; }
    for (const k of Object.keys(r.topics)) r.topics[k] = D.keepGood(cfg, k, r.topics[k], lastGood(k, y), what => console.log('::warning::' + y + ' ' + k + ': ' + what + ' did not arrive whole, kept the last good figures'));
    S[y] = { topics: r.topics, errors: {}, made: Date.now(), daily: true };
    console.log(y, Object.keys(r.topics).map(k => k + ' ' + (r.topics[k].n || r.topics[k].people)).join(', '));
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ S, smds }));
})().catch(e => { console.error(e); process.exit(1); });
