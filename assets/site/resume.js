/* "Continue where you left off" card for the lesson index. Reads the record that note-kit/sn-basic.js writes to localStorage ('sn:last'). */
(function () {
  var host = document.querySelector('.wrap .head'); if (!host) return;
  var d; try { d = JSON.parse(localStorage.getItem('sn:last') || 'null'); } catch (e) {}
  if (!d || !d.url || !/^\/sn\//.test(d.url)) return;
  var ja = document.documentElement.lang !== 'en', total = d.total || 0, n = Math.min(d.done || 0, total);
  var finished = total && n >= total, pct = total ? Math.round(n / total * 100) : 0;
  var s = document.createElement('style');
  s.textContent = '.resume{display:flex;gap:16px;align-items:center;flex-wrap:wrap;margin:0 0 28px;padding:14px 18px;background:#1C242E;border-left:6px solid #FFB84D;color:#E8EAED}.resume small{display:block;color:#A3B1C2;font-size:12px;letter-spacing:.06em;font-weight:700}.resume b{display:block;font-size:18px;margin:2px 0 6px}.resume .bar{height:4px;width:220px;max-width:100%;background:#2B3542}.resume .bar i{display:block;height:100%;background:#FFB84D}.resume .go{margin-left:auto;padding:10px 20px;background:#E8EAED;color:#0E1115;font-weight:700;text-decoration:none}.resume .go:hover{background:#FFB84D}';
  document.head.appendChild(s);
  var el = document.createElement('div'); el.className = 'resume';
  var l = document.createElement('div'), a = document.createElement('a');
  var k = document.createElement('small'), t = document.createElement('b'), bar = document.createElement('div');
  k.textContent = ja ? '前回の続き' : 'PICK UP WHERE YOU LEFT OFF';
  t.textContent = (d.label ? d.label + '　' : '') + (d.title || '');
  bar.className = 'bar'; bar.innerHTML = '<i style="width:' + pct + '%"></i>';
  var p = document.createElement('small');
  p.textContent = finished ? (ja ? 'このノートは完了しています。次へ進みましょう' : 'This note is complete. Move on to the next one')
    : (ja ? n + ' / ' + total + ' ステップ済み' : n + ' / ' + total + ' steps done');
  l.appendChild(k); l.appendChild(t); l.appendChild(bar); l.appendChild(p);
  a.className = 'go'; a.href = finished && d.next ? d.next : d.url;
  a.textContent = finished && d.next ? (ja ? '次のノートへ →' : 'Next note →') : (ja ? '続きから開く →' : 'Continue →');
  el.appendChild(l); el.appendChild(a); host.insertAdjacentElement('afterend', el);
})();
