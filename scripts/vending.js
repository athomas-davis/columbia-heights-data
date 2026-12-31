/* Counts street vending records and saves data/vending.json.   node scripts/vending.js
     licenses   DLCP's business licenses on Open Data DC: street vending licenses in effect, and how many are new
     sites      the city's Street Vendors map: applications to vend from a spot on a sidewalk in this ANC
   Only counts are saved. License records carry owners' names and home addresses, which never leave this script. */
const fs = require('fs'), path = require('path'), cfg = require('../js/config.js'), { getJson, locator } = require('../js/data.js');
const OUT = path.join(__dirname, '../data/vending.json'), STATUS = { 1: 'waiting', 2: 'inspect', 3: 'approved', 4: 'approved', 5: 'denied', 6: 'ended', 7: 'ended', 8: 'ended' };
const iso = t => t ? new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }) : null;
const ask = (layer, p) => getJson(cfg.base + layer + '/query', Object.assign({ where: '1=1', orderByFields: 'OBJECTID', resultRecordCount: 1000 }, p), { timeoutMs: 45000, tries: 8 });
async function rows(layer, p) {
  const out = [];
  for (;;) { const j = await ask(layer, Object.assign({ resultOffset: out.length }, p)), f = j.features || []; out.push(...f); if (f.length < 1000) return out; }
}
function licenses(list, now) {   // one per license number, so a license listed twice counts once
  const seen = new Set(), L = list.filter(r => !r.CUSTOMERNUMBER || !seen.has(r.CUSTOMERNUMBER) && seen.add(r.CUSTOMERNUMBER));
  const back = n => { const d = new Date(now); d.setFullYear(d.getFullYear() - n); return +d; }, on = L.filter(r => r.LICENSESTATUS === 'Active');
  const isNew = (a, b) => on.filter(r => r.INITIALISSUEDATE > a && r.INITIALISSUEDATE <= b).length;
  return { active: on.length, fresh: isNew(back(1), +now), here: on.filter(r => r.ANC === 'ANC ' + cfg.anc).length, asOf: iso(Math.max(...L.map(r => r.DATAREFRESHEDON || 0))) };
}
function sites(list, find) {
  const S = list.filter(f => f.geometry && !/TEST/i.test(f.attributes.VENDORLOCID || '')).map(f => Object.assign({ smd: find(f.geometry.x, f.geometry.y) }, f.attributes)).filter(r => r.smd), by = {}, on = {};
  S.forEach(r => { const k = STATUS[r.STATUS] || 'unknown', b = String(r.BLOCK_ADDRESS || '').replace(/^.*BLOCK OF /i, '') || 'Not listed'; by[k] = (by[k] || 0) + 1; on[b] = (on[b] || 0) + 1; });
  const t = S.map(r => r.APPLICATIONDATE).filter(Boolean), seen = S.map(r => r.INSPECTIONDATE).filter(Boolean);
  return { n: S.length, by, streets: Object.entries(on).sort((a, b) => b[1] - a[1]), first: iso(Math.min(...t)), last: iso(Math.max(...t)), inspected: seen.length ? iso(Math.max(...seen)) : null };
}
async function main() {
  const now = new Date(), d = await getJson(cfg.base + cfg.layers.districts + '/query', { where: "SMD_ID LIKE '" + cfg.anc + "%'", outFields: 'SMD_ID', outSR: '4326', geometryPrecision: 6, f: 'geojson' }, { timeoutMs: 45000, tries: 8 });
  const find = locator(d.features.map(f => ({ id: String(f.properties.SMD_ID).trim(), feature: { geometry: f.geometry } })));
  const lic = await rows(cfg.layers.licenses, { where: "BUSINESSACTIVITY='Street Vending Business'", outFields: 'OBJECTID,CUSTOMERNUMBER,LICENSESTATUS,INITIALISSUEDATE,ANC,DATAREFRESHEDON', returnGeometry: 'false' });
  const spots = await rows(cfg.layers.vendors, { outFields: 'OBJECTID,VENDORLOCID,STATUS,APPLICATIONDATE,INSPECTIONDATE,BLOCK_ADDRESS', returnGeometry: 'true', outSR: '4326' });
  const L = licenses(lic.map(f => f.attributes), now), S = sites(spots, find), all = spots.map(f => f.attributes.APPLICATIONDATE).filter(Boolean);
  if (L.active < 300 || !S.n) throw new Error('These counts look wrong, so nothing was saved: ' + JSON.stringify({ L, S }));
  S.lastDC = iso(Math.max(...all));
  fs.writeFileSync(OUT, JSON.stringify({ made: now.toISOString(), licenses: L, sites: S })); console.log(lic.length + ' license records', JSON.stringify({ L, S }));
}
module.exports = { licenses, sites };
if (require.main === module) main().catch(e => { console.error(e.message || e); process.exit(1); });
