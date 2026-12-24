/* Access counting with GoatCounter (no cookies). Built from _src/site/stats.js by `python3 _src/site/build.py`; edit that file, not assets/site/stats.js.
   Sends one view per page, and one event per click on a link to music, a social profile, the blog, a tip or a download.
   count.js next to it is GoatCounter's own script, unchanged. */
(function () {
  'use strict';
  var CODE = /*CODE*/'', NAMES = /*NAMES*/{};
  // Only the published site counts: not previews, local copies, or pages embedded elsewhere.
  if (!CODE || location.hostname !== 'kazufumi01.github.io' || window.self !== window.top || window.goatcounter) return;
  var path = location.pathname.replace(/index\.html$/, '');
  window.goatcounter = { endpoint: 'https://' + CODE + '.goatcounter.com/count', path: path, no_events: true };
  var s = document.createElement('script');
  s.async = true;
  s.src = document.currentScript.src.replace(/stats\.js.*$/, 'count.js');
  document.head.appendChild(s);

  // Where the click came from: the kind of page, and whether it was the top bar.
  var top = path.replace(/^\/(ja\/)?/, '').split('/')[0];
  var kind = { '': 'home', music: 'music', learn: 'learn', support: 'support', privacy: 'privacy', sn: 'mix', csn: 'compose', songcraft: 'compose', ref: 'library' }[top] || 'lab';

  function what(a) {
    var host = a.hostname.replace(/^www\./, ''), id = a.pathname.split('/').filter(Boolean);
    if (host === 'open.spotify.com') return 'listen/spotify/' + (NAMES[id[id.length - 1]] || id.join('-'));
    if (host === 'music.apple.com') return 'listen/apple-music';
    if (host === 'x.com') return 'follow/x';
    if (host === 'instagram.com') return 'follow/instagram';
    if (host === 'linktr.ee') return 'follow/linktree';
    if (host === 'paypal.me') return 'tip/paypal';
    if (host === 'jpk.seesaa.net') return 'blog/seesaa';
    if (host === 'github.com' && id[0] === 'kazufumi01' && id[1]) return (id[2] === 'releases' ? 'download/' : 'source/') + id[1];
  }
  function click(ev) {
    if (ev.type === 'auxclick' && ev.button !== 1) return;
    // The top bar lives in a shadow root, so the link has to be looked up along the event's path.
    var way = ev.composedPath(), a = way.filter(function (n) { return n.tagName === 'A' && n.href; })[0], name = a && what(a);
    if (!name || !window.goatcounter.count) return;
    var bar = way.some(function (n) { return n.id === 'jpk-bar' || (n.classList && n.classList.contains('jb')); });
    var event = name + ' from ' + kind + (bar ? ' bar' : '');
    // The page goes in as the referrer, so opening an event on the dashboard lists the pages it came from.
    window.goatcounter.count({ event: true, path: event, title: event, referrer: path });
  }
  document.addEventListener('click', click, true);
  document.addEventListener('auxclick', click, true);
})();
