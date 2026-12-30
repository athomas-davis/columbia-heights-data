/* Draws every version of the logo into img/. Run: node scripts/logo.js path/to/text.json
 * text.json holds the wordmark's letter outlines, so the files need no font installed. */
const fs = require('fs'), path = require('path'), { house } = require('../js/houses.js');
const T = JSON.parse(fs.readFileSync(process.argv[2])), dir = path.join(__dirname, '../img');
// Brand guide colors. "houses" lists the seven houses left to right.
const N = '#1e2747', W = '#fff', GAP = 19;
const SKINS = {
  color: { houses: [N, '#1c8c8a', N, '#922f67', '#d2553a', N, '#1c8c8a'], name: N, data: '#c4472c', line: '#f0a83a', paper: W },
  reversed: { houses: [W, '#4fb5b1', W, '#d06fa6', '#ea7358', W, '#4fb5b1'], name: W, data: '#f0a83a', line: '#f0a83a', paper: '#161d38' },
  ink: { houses: Array(7).fill(N), name: N, data: N, line: N, paper: W }
};
// kind, width, height.
const ROW = [['cottage', 26, 34], ['cornice', 25, 52], ['gable', 26, 66], ['flats', 30, 50], ['turret', 29, 86], ['mansard', 27, 62], ['cornice', 25, 76]];
function mark(k, x0, base) {
  const s = SKINS[k]; let x = x0, houses = '', pts = [];
  ROW.forEach(([kind, w, h], i) => {
    const fill = s.houses[i];
    houses += house(kind, x, w, h, base, { fill, stroke: fill, sw: .6, win: s.paper, detail: s.paper, floor: 17 });
    pts.push([x + (kind === 'turret' ? w * .25 : w / 2), base - h - 13]); x += w + 2.5;
  });
  const d = 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
  return { w: x - x0 - 2.5, svg: houses + `<path d="${d}" fill="none" stroke="${s.line}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>` +
    pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4.3" fill="${s.paper}" stroke="${s.line}" stroke-width="3"/>`).join('') };
}
const word = (t, x, y, size, fill) => `<path transform="translate(${x} ${y}) scale(${size / 100})" d="${T[t].d}" fill="${fill}"/>`;
const wrap = (w, h, inner, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w.toFixed(1)} ${h}" role="img" aria-label="Columbia Heights Data, Washington, DC">${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ''}${inner}</svg>`;
for (const k of Object.keys(SKINS)) {
  const s = SKINS[k], base = 108, sz = 50;
  // The name is three words. GAP is the space before Data, a little tighter than a normal one.
  const pair = (first, x, y, size) => word(first, x, y, size, s.name) + word('Data', x + (T[first].w + GAP) * size / 100, y, size, s.data);
  const wide = (first, size) => (T[first].w + GAP + T.Data.w) * size / 100;
  // main: the name on one line, houses to the right, like a street running off the end of the words
  const m = mark(k, 0, base), w1 = wide('Columbia Heights', 46) + 18;
  fs.writeFileSync(`${dir}/logo-${k}.svg`, wrap(w1 + m.w + 6, 121, pair('Columbia Heights', 0, 66, 46) + word('Washington, DC', 1, 107, 30, s.name) + mark(k, w1, base).svg));
  // stacked: Columbia over Heights Data
  const w2 = Math.max(T.Columbia.w * sz / 100, wide('Heights', sz)) + 16;
  fs.writeFileSync(`${dir}/logo-${k}-stacked.svg`, wrap(w2 + m.w + 6, 158, word('Columbia', 0, 52, sz, s.name) + pair('Heights', 0, 103, sz) + word('Washington, DC', 1, 146, 30, s.name) + mark(k, w2, 146).svg));
  fs.writeFileSync(`${dir}/mark-${k}.svg`, wrap(m.w + 12, 116, mark(k, 6, 110).svg));
}
// browser-tab icon: three houses and the line, readable at 16 pixels
const s = SKINS.color; let ic = '';
[['gable', 6, 17, 30], ['turret', 24, 18, 44], ['cornice', 43, 15, 24]].forEach(([kd, x, w, h], i) => { const f = i === 1 ? '#f0a83a' : '#fff'; ic += house(kd, x, w, h, 58, { fill: f, stroke: f, sw: .5, win: '#1e2747', detail: f, floor: 14 }); });
fs.writeFileSync(`${dir}/favicon.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#1e2747"/>${ic}</svg>`);
