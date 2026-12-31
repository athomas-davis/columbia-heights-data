/* The Language button in every dashboard's top bar. Each dashboard loads this one file from the hub:
 *   <script src="https://columbiaheightsdata.com/js/language-bar.js" defer></script>
 * It puts the button in the page's .hubbar. The hub's own menu is js/language.js; both share the choice through one cookie.
 * Google's translator is loaded only after someone picks a language, so nothing goes to Google when a page is read in English. */
(function () {
  if (window.chLanguageBar) return; window.chLanguageBar = true;
  // the same languages as js/config.js
  var L = [['es', 'Español', 'Spanish'], ['am', 'አማርኛ', 'Amharic'], ['zh-CN', '简体中文', 'Chinese, Simplified'], ['zh-TW', '繁體中文', 'Chinese, Traditional'], ['fr', 'Français', 'French'], ['ko', '한국어', 'Korean'], ['vi', 'Tiếng Việt', 'Vietnamese'], ['ar', 'العربية', 'Arabic'], ['tl', 'Filipino', 'Tagalog']];
  var ROOT = 'columbiaheightsdata.com', shared = location.hostname === ROOT || location.hostname.slice(-ROOT.length - 1) === '.' + ROOT, started = false, btn, menu, name;
  function saved() { var m = document.cookie.match(/(?:^|; )chlang=([\w-]+)/), c = m && m[1]; return L.some(function (l) { return l[0] === c; }) ? c : null; }
  function save(c) { document.cookie = 'chlang=' + (c || '') + ';path=/;SameSite=Lax;max-age=' + (c ? 31536000 : 0) + (shared ? ';domain=.' + ROOT : ''); }

  // the .translated- rules let longer menu words wrap onto a second line, so the logo keeps its size
  function css() {
    var s = document.createElement('style');
    s.textContent = '.hubbar{position:relative;z-index:1300}.chl{position:relative;margin-left:auto;flex:none}.chl>button{display:flex;align-items:center;gap:8px;min-height:38px;padding:0 10px;margin-right:-10px;border:0;background:none;color:#fff;font:inherit;font-weight:700;cursor:pointer}.chl>button span{padding-top:3px}.chl>button:hover span{text-decoration:underline;text-decoration-color:#f8c96f;text-underline-offset:3px}.chl button:focus-visible{outline:3px solid #f8c96f;outline-offset:-3px}' +
      '.chl .chm{display:none;position:absolute;right:-10px;top:100%;width:280px;max-width:calc(100vw - 24px);max-height:min(560px,calc(100vh - 60px));overflow:auto;background:#fff;color:#171c2e;border:1px solid #d3dbde;box-shadow:0 14px 34px #0d122640;padding:8px;text-align:left;direction:ltr}.chl.open .chm{display:block}.chm button{display:flex;justify-content:space-between;align-items:baseline;gap:12px;width:100%;min-height:42px;border:0;background:none;padding:8px 10px;font:inherit;font-size:16.5px;color:#171c2e;text-align:left;cursor:pointer}.chm button:hover,.chm button[aria-current]{background:#f0f5f6}.chm button:focus-visible{outline-color:#d2553a}.chm button span{color:#525a70;font-size:15px}.chm p{margin:6px 0 0;padding:10px 10px 6px;border-top:1px solid #d3dbde;font-size:14.5px;line-height:1.35;color:#525a70}' +
      '@media(max-width:700px){.chl>button{min-height:44px}}@media(max-width:420px){.hubbar .wrap{gap:8px}.hubbar .wrap>a,.chl>button{font-size:14px;gap:6px}}@media print{.chl{display:none}}' +
      '@media(min-width:701px){html[class*=translated-] .top :is(.wrap,.top-in)>a:first-child,html[class*=translated-] .top-in>a:first-child{flex:none}html[class*=translated-] .top nav{flex-wrap:wrap;justify-content:flex-end;min-width:0}html[class*=translated-] .top nav a{padding-top:4px;padding-bottom:4px}html[class*=translated-] .top .btn{flex:none;max-width:170px;white-space:normal}}' +
      'body{top:0!important}body>.skiptranslate,.goog-te-spinner-pos,#goog-gt-tt,#gt{display:none!important}font{font-size:inherit!important;color:inherit;background:none!important;box-shadow:none!important}.translated-rtl main,.translated-rtl footer{direction:rtl}.translated-rtl svg,.translated-rtl .leaflet-container{direction:ltr}';
    document.head.appendChild(s);
  }
  function draw(now) {
    menu.innerHTML = [['en', 'English', '']].concat(L).map(function (l) { return '<button type="button" lang="' + l[0] + '" data-lang="' + l[0] + '"' + (l[0] === (now || 'en') ? ' aria-current="true"' : '') + '><b>' + l[1] + '</b><span lang="en">' + l[2] + '</span></button>'; }).join('') + '<p>Translated by computer, by Google. It can make mistakes.</p>';
    var l = L.filter(function (x) { return x[0] === now; })[0]; name.textContent = l ? l[1] : 'Language'; btn.setAttribute('aria-label', l ? 'Language: ' + l[1] : 'Language');
  }
  function open(on) { btn.parentNode.classList.toggle('open', on); btn.setAttribute('aria-expanded', String(on)); }
  function fail() { started = false; save(null); draw(null); menu.querySelector('p').textContent = 'The translator did not load. Check your connection and try again.'; open(true); }

  /* When a page redraws words that Google has already translated, Google leaves them in English.
   * So keep each translation as it appears, and use it again for the same words. */
  var known = new Map(), filled = new Set(), waiting = [], timer;
  function learn(records) {
    var by = new Map();
    records.forEach(function (m) { if (m.type !== 'childList') return; var o = by.get(m.target) || { t: [], f: [] };
      [].forEach.call(m.removedNodes, function (n) { if (n.nodeType === 3 && n.data.trim()) o.t.push(n); }); [].forEach.call(m.addedNodes, function (n) { if (n.nodeName === 'FONT') o.f.push(n); }); by.set(m.target, o); });
    by.forEach(function (o) { if (o.f.length && o.f.length === o.t.length) o.t.forEach(function (n, i) { known.set(n.data.trim(), o.f[i]); }); });
  }
  function refill() {
    var list = waiting; waiting = [];
    list.forEach(function (root) { if (!root.isConnected) return; var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) { var k = n.data.trim(), f = known.get(k), up = n.parentNode; if (!f || filled.has(n) || up.closest('font,.notranslate,script,style')) continue; var t = f.textContent.trim(); if (!t || t === k) continue; n.chEnglish = n.data; filled.add(n); n.data = n.data.replace(k, function () { return t; }); } });
    filled.forEach(function (n) { if (!n.isConnected) filled.delete(n); });
  }
  function forget() { known.clear(); filled.forEach(function (n) { n.data = n.chEnglish; }); filled.clear(); }

  /* Google swaps each piece of text for its own <font> tags. That can break two things on these pages. */
  function protect() {
    // 1. A drop-down choice with no value of its own is read by its label, which would change with the language.
    var fix = function (root) { if (root.querySelectorAll) [].forEach.call(root.querySelectorAll('option:not([value])'), function (o) { o.setAttribute('value', o.textContent.trim()); }); if (root.nodeName === 'OPTION' && !root.hasAttribute('value')) root.setAttribute('value', root.textContent.trim()); }; fix(document);
    // Names, addresses in the lookup lists and district labels stay as they are.
    var keep = function (root) { if (root.querySelectorAll) [].forEach.call(root.querySelectorAll('[role="listbox"],.smdname,.leaflet-control-attribution,a[href^="mailto:"]'), function (e) { e.setAttribute('translate', 'no'); e.classList.add('notranslate'); }); }; keep(document);
    new MutationObserver(function (l) { learn(l); l.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n.nodeName !== 'FONT') { fix(n); keep(n); waiting.push(n); } }); }); if (waiting.length) { clearTimeout(timer); timer = setTimeout(refill, 500); } }).observe(document.body, { childList: true, subtree: true });
    // 2. Clean and Green keeps hold of its text and errors when that text has been swapped out. Point it to the replacement.
    var N = Node.prototype, rm = N.removeChild, ins = N.insertBefore, rep = N.replaceChild, val = Object.getOwnPropertyDescriptor(N, 'nodeValue'), font = function (n) { return n && n.nodeName === 'FONT' ? n : null; };
    N.removeChild = function (c) { if (c && c.nodeType === 3 && c.parentNode === this) { var f = font(c.previousSibling) || font(c.nextSibling); if (f) c.chFont = f; } if (c && c.parentNode !== this) { if (c.chFont && c.chFont.parentNode === this) { rm.call(this, c.chFont); return c; } return c; } return rm.call(this, c); };
    N.replaceChild = function (a, b) { if (font(a) && b && b.nodeType === 3) b.chFont = a; return b && b.parentNode !== this && b.chFont && b.chFont.parentNode === this ? (rep.call(this, a, b.chFont), b) : rep.call(this, a, b); };
    N.insertBefore = function (a, b) { if (b && b.parentNode !== this) b = b.chFont && b.chFont.parentNode === this ? b.chFont : null; return ins.call(this, a, b); };
    Object.defineProperty(N, 'nodeValue', { configurable: true, enumerable: true, get: val.get, set: function (v) { val.set.call(this, v); if (this.nodeType === 3 && !this.parentNode && this.chFont && this.chFont.parentNode) this.chFont.textContent = v; } });
  }
  // the hub's own menu uses these two as well
  window.chKeepTranslated = function () { if (!window.chProtected) { window.chProtected = true; protect(); } forget(); };
  function set(code) {
    if (code === 'en') {
      save(null); ['', ';domain=' + location.hostname, ';domain=.' + location.hostname, ';domain=.' + ROOT].forEach(function (d) { document.cookie = 'googtrans=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/' + d; });
      if (started) location.reload(); else draw(null); return;
    }
    save(code); draw(code); forget();
    if (!started) {
      started = true; if (!window.chProtected) { window.chProtected = true; protect(); }
      if (!document.getElementById('gt')) { var g = document.createElement('div'); g.id = 'gt'; document.body.appendChild(g); }
      window.chTranslate = function () { new google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: 'en,' + L.map(function (l) { return l[0]; }).join(), autoDisplay: false }, 'gt'); };
      var s = document.createElement('script'); s.src = 'https://translate.google.com/translate_a/element.js?cb=chTranslate'; s.onerror = fail; document.head.appendChild(s);
    }
    var tries = 0, wait = setInterval(function () {
      var box = document.querySelector('#gt select.goog-te-combo');
      if (box && box.options.length > 1) { clearInterval(wait); box.value = code; box.dispatchEvent(new Event('change')); }
      else if (++tries > 75) { clearInterval(wait); if (started) fail(); }
    }, 200);
  }
  function start() {
    var bar = document.querySelector('.hubbar .wrap'); if (!bar || bar.closest('x-dc') || bar.querySelector('.chl')) return;
    var box = document.createElement('div'); box.className = 'chl notranslate'; box.setAttribute('translate', 'no');
    box.innerHTML = '<button type="button" aria-expanded="false" aria-controls="chlangmenu"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c6 5.5 6 13.5 0 19M12 2.5c-6 5.5-6 13.5 0 19"/></svg><span></span></button><div class="chm" id="chlangmenu"></div>';
    bar.appendChild(box); btn = box.firstChild; menu = box.lastChild; name = btn.querySelector('span'); if (!window.chCss) { window.chCss = true; css(); } draw(started ? saved() : null);
    btn.addEventListener('click', function () { open(!box.classList.contains('open')); });
    menu.addEventListener('click', function (e) { var b = e.target.closest('[data-lang]'); if (!b) return; open(false); btn.focus(); set(b.dataset.lang); });
    document.addEventListener('click', function (e) { if (!box.contains(e.target)) open(false); });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { open(false); btn.focus(); } });
    if (saved() && !started) set(saved());
  }
  // Clean and Green builds its page after loading, so look again for a while in case the bar was replaced
  start(); var n = 0, t = setInterval(function () { start(); if (++n > 150) clearInterval(t); }, 200);
})();
