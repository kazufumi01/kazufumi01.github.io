/* "Open the last CSN app again" card for the lesson index. csn/_src/build.py writes 'csn:last' on every CSN page. */
(function () {
  var host = document.querySelector('.wrap .head'); if (!host) return;
  var d; try { d = JSON.parse(localStorage.getItem('csn:last') || 'null'); } catch (e) {}
  if (!d || !/^\/(csn|songcraft)\//.test(d.url || '')) return;
  var ja = document.documentElement.lang !== 'en';
  var s = document.createElement('style');
  s.textContent = '.csn-resume{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:0 0 20px;padding:14px 18px;background:#1C242E;border-left:6px solid #5B9DFF;color:#E8EAED}.csn-resume small{display:block;color:#A3B1C2;font-size:12px;letter-spacing:.06em;font-weight:700}.csn-resume b{display:block;font-size:18px;margin-top:2px}.csn-resume a{margin-left:auto;padding:10px 20px;background:#E8EAED;color:#0E1115;font-weight:700;text-decoration:none}.csn-resume a:hover{background:#5B9DFF}';
  document.head.appendChild(s);
  var el = document.createElement('div'); el.className = 'csn-resume';
  var w = document.createElement('div'), k = document.createElement('small'), t = document.createElement('b'), a = document.createElement('a');
  k.textContent = ja ? '作曲・編曲：前回のアプリ' : 'COMPOSING: LAST APP YOU USED';
  t.textContent = d.name || ''; a.href = d.url; a.textContent = ja ? 'もう一度開く →' : 'Open again →';
  w.appendChild(k); w.appendChild(t); el.appendChild(w); el.appendChild(a);
  host.insertAdjacentElement('afterend', el);
})();
