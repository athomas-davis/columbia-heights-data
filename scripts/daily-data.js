/* Counts every figure and saves data/saved.json, so the page opens instantly.  node scripts/daily-data.js */
const fs = require('fs'), path = require('path'), cfg = require('../js/config.js'), D = require('../js/data.js');
const out = path.join(__dirname, '../data/saved.json');
// the last good CDC estimates, which are the same whichever year is being viewed
function lastGood(k) {
  let S = {}; try { S = JSON.parse(fs.readFileSync(out)).S; } catch (e) { /* first run */ }
  return Object.keys(S).sort().reverse().map(y => S[y].topics[k]).find(t => t && t.est && t.est.length);
}
(async () => {
  const api = D.make(Object.assign({}, cfg, { timeoutMs: 45000, tries: 8, slow: true })), now = new Date().getFullYear(), S = {};
  const last = {}; Object.keys(cfg.estimates).forEach(k => { last[k] = lastGood(k); });
  const smds = (await api.start()).map(s => ({ id: s.id, feature: s.feature }));
  // in January the site is still on the year that ended, so the two it shows are saved as well as the new one
  for (let y = now; y >= Math.max(cfg.firstYear, D.defaultYear(cfg) - 1); y--) {
    const r = await api.build(y), bad = Object.keys(r.errors);
    // a day-old complete file is better than a new one with holes; early January may have no new-year file yet
    if (bad.length) { console.log(y, r.errors); if (y === D.defaultYear(cfg)) process.exit(1); continue; }
    for (const k of Object.keys(cfg.estimates)) {
      const got = r.topics[k]; r.topics[k] = D.keepEstimates(cfg, k, got, last[k]);
      if (JSON.stringify(got.est) !== JSON.stringify(r.topics[k].est)) console.log('::warning::' + y + ' ' + k + ': CDC estimates missing or incomplete, kept the last good ones');
    }
    S[y] = { topics: r.topics, errors: {}, made: Date.now(), daily: true };
    console.log(y, Object.keys(r.topics).map(k => k + ' ' + (r.topics[k].n || r.topics[k].people)).join(', '));
  }
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ S, smds }));
})().catch(e => { console.error(e); process.exit(1); });
