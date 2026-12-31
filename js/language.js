/* The Language menu. Google's translator is loaded only after someone picks a language,
 * so nothing is sent to Google when the site is read in English. */
(function () {
  var L = CH_CFG.languages, menu = document.getElementById('langmenu'), name = document.getElementById('langname'), started = false;
  // the choice is kept in one cookie, so it follows people to the dashboards (js/language-bar.js)
  var ROOT = 'columbiaheightsdata.com', on = location.hostname === ROOT ? ';domain=.' + ROOT : '';
  function save(c) { document.cookie = 'chlang=' + (c || '') + ';path=/;SameSite=Lax;max-age=' + (c ? 31536000 : 0) + on; }
  function saved() {
    try { var old = localStorage.getItem('chlang'); if (old) { localStorage.removeItem('chlang'); save(old); } } catch (e) { /* nothing was kept the old way */ }
    var m = document.cookie.match(/(?:^|; )chlang=([\w-]+)/); return m && L.some(function (l) { return l[0] === m[1]; }) ? m[1] : null;
  }
  function draw(now) {
    menu.innerHTML = [['en', 'English', '']].concat(L).map(function (l) { return '<button type="button" lang="' + l[0] + '" data-lang="' + l[0] + '"' + (l[0] === (now || 'en') ? ' aria-current="true"' : '') + '><b>' + l[1] + '</b><span lang="en">' + l[2] + '</span></button>'; }).join('') + '<p id="langnote">Translated by computer, by Google. It can make mistakes.</p>';
    var l = L.filter(function (x) { return x[0] === now; })[0]; name.textContent = l ? l[1] : 'Language'; name.parentNode.classList.toggle('notranslate', !!l);
  }
  function fail() { draw(null); save(null); document.getElementById('langnote').innerHTML = 'The translator did not load. Check your connection and try again.'; }
  function set(code) {
    if (code === 'en') {
      save(null);
      ['', ';domain=' + location.hostname, ';domain=.' + location.hostname].forEach(function (d) { document.cookie = 'googtrans=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/' + d; });
      if (started) location.reload(); else draw(null);
      return;
    }
    save(code); draw(code); if (window.chKeepTranslated) window.chKeepTranslated();
    if (!started) {
      started = true;
      window.chTranslate = function () { new google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: 'en,' + L.map(function (l) { return l[0]; }).join(), autoDisplay: false }, 'gt'); };
      var s = document.createElement('script'); s.src = 'https://translate.google.com/translate_a/element.js?cb=chTranslate'; s.onerror = function () { started = false; fail(); }; document.head.appendChild(s);
    }
    var tries = 0, wait = setInterval(function () {
      var box = document.querySelector('#gt select.goog-te-combo');
      if (box && box.options.length > 1) { clearInterval(wait); box.value = code; box.dispatchEvent(new Event('change')); }
      else if (++tries > 60) { clearInterval(wait); if (started) { started = false; fail(); } }
    }, 200);
  }
  menu.addEventListener('click', function (e) { var b = e.target.closest('[data-lang]'); if (!b) return; set(b.dataset.lang); var d = menu.parentNode; d.classList.remove('open'); d.querySelector('button').setAttribute('aria-expanded', 'false'); });
  // Google translates what is in view when the page scrolls, so give it a nudge after each page change
  addEventListener('hashchange', function () { if (saved()) [150, 600, 1500].forEach(function (t, i) { setTimeout(function () { scrollBy(0, i % 2 ? -1 : 1); dispatchEvent(new Event('scroll')); }, t); }); });
  draw(null); if (saved()) set(saved());
})();
