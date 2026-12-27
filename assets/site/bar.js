/* Top bar shared by every lesson page. Built from _src/site/bar.js by `python3 _src/site/build.py`; edit that file, not assets/site/bar.js.
   Pages load it right after <body>. Pages that rewrite their body call jpkBar() afterwards to put it back. */
(function () {
  'use strict';
  // Embedded in another site's page: that page has its own header.
  if (window.self !== window.top && !window.JPK_BAR_IN_FRAME) return;
  var LATEST = {"ja": "秋風", "en": "秋風 Akikaze", "cover": "akikaze", "url": "https://open.spotify.com/track/643ZtRaY96NXmK0ZKfViY2"};
  var root = document.currentScript.src.replace(/assets\/site\/bar\.js.*$/, '');
  var ja = (document.documentElement.lang || 'ja').slice(0, 2) === 'ja';
  var own = root + (ja ? 'ja/' : '');
  var path = location.href.slice(root.length);
  var here = /^sn\//.test(path) ? 'Mix' : /^(csn|songcraft)\//.test(path) ? 'Compose' : /^ref\//.test(path) ? 'Library' : '';
  var nav = [['Music', own + 'music/'], ['Mix', own + 'learn/#notes'], ['Compose', own + 'learn/#compose'],
             ['Library', ja ? root + 'ref/' : own + 'learn/#tools']];
  var links = nav.map(function (n) {
    return '<a href="' + n[1] + '"' + (n[0] === here ? ' aria-current="true"' : '') + '>' + n[0] + '</a>';
  }).join('');
  var song = ja ? LATEST.ja : LATEST.en;
  var css = ':host{all:initial;display:block;flex:none;grid-column:1/-1;position:relative;z-index:50;color-scheme:dark}' +
    '*{box-sizing:border-box}' +
    '.b{display:flex;align-items:center;gap:20px;height:44px;padding:0 max(16px,env(safe-area-inset-right)) 0 max(16px,env(safe-area-inset-left));' +
    'background:#2B3542;color:#E8EAED;font:700 14px/1.2 Inter,"Hiragino Sans","Noto Sans JP",system-ui,sans-serif}' +
    'a{color:inherit;text-decoration:none;white-space:nowrap}:focus-visible{outline:2px solid #8BE9FF;outline-offset:2px}' +
    '.h{font-size:15px;font-weight:800;padding:12px 0}nav{display:flex;gap:2px;flex:1}' +
    'nav a{display:flex;align-items:center;gap:7px;height:32px;padding:0 12px;background:#1C242E}a:hover{background:#3B485A}.h:hover{background:none}' +
    'a[aria-current]{background:#4B5A6E}a[aria-current]::before{content:"";flex:none;display:inline-block;width:7px;height:7px;border-radius:50%;background:#E8EAED}' +
    '.s{display:flex;align-items:center;gap:10px;height:44px;padding:0 12px 0 0;min-width:0;background:#1C242E}.s img{width:44px;height:44px;flex:none}' +
    '.s small{font-size:13px;font-weight:400;color:#C4CEDA}.s span{overflow:hidden;text-overflow:ellipsis}' +
    '.s i{flex:none;border:solid transparent;border-width:6px 0 6px 10px;border-left-color:#E8EAED}' +
    'details{display:none;position:relative}summary{list-style:none;cursor:pointer;display:flex;align-items:center;height:44px;padding:0 14px;background:#1C242E}' +
    'summary::-webkit-details-marker{display:none}details div{position:absolute;right:0;top:44px;width:min(260px,calc(100vw - 32px));background:#1C242E;border:1px solid #4B5A6E}' +
    'details a{display:flex;align-items:center;gap:8px;padding:14px 16px;font-size:16px;border-top:1px solid #2B3542}details a:first-child{border-top:0}' +
    '@media(max-width:1100px){.s small{display:none}}@media(max-width:760px){.q{display:none}.b{gap:8px;padding-right:0}nav,.s small{display:none}.h{flex:1}details{display:block}}' +
    '@media print{:host{display:none}}';
  var host = document.createElement('div');
  host.id = 'jpk-bar';
  host.attachShadow({ mode: 'open' }).innerHTML = '<style>' + css + '</style><header class="b"><a class="h" href="' + own + '">Johan Plus Kei</a>' +
    '<nav aria-label="' + (ja ? 'サイト内' : 'Site') + '">' + links + '</nav>' +
    '<a class="s q" href="https://open.spotify.com/album/6tI04MeJn1tujYB3dR1GPb" target="_blank" rel="noopener" aria-label="' + (ja ? '「明日からの花束」を Spotify で聴く' : 'Play Bouquet from Tomorrow on Spotify') + '">' +
    '<img src="' + root + 'assets/site/bouquet-300.jpg" alt="" width="44" height="44"><small>' + (ja ? '制作者の曲' : 'The author’s song') + '</small><span>' + (ja ? '明日からの花束' : 'Bouquet from Tomorrow') + '</span><i></i></a>' +
    '<a class="s" href="' + LATEST.url + '" target="_blank" rel="noopener" aria-label="' + (ja ? '新曲「' + song + '」を Spotify で聴く' : 'Play the new single ' + song + ' on Spotify') + '">' +
    '<img src="' + root + 'assets/site/' + LATEST.cover + '-88.jpg" alt="" width="44" height="44"><small>' + (ja ? '制作者の新曲' : 'The author’s new single') + '</small><span>' + song + '</span><i></i></a>' +
    '<details><summary>Menu</summary><div>' + links + '<a href="https://open.spotify.com/album/6tI04MeJn1tujYB3dR1GPb" target="_blank" rel="noopener">▶ ' + (ja ? '明日からの花束を聴く' : 'Play Bouquet from Tomorrow') + '</a></div></details></header>';
  // Lessons use the space bar to play and stop; keys pressed on the bar stay here.
  host.addEventListener('keydown', function (ev) { ev.stopPropagation(); });
  function put() {
    var b = document.body;
    if (b.firstChild !== host) b.insertBefore(host, b.firstChild);
    // Full width even where the page pads its body.
    var s = getComputedStyle(b);
    var pull = function (side) { return parseFloat(s['padding' + side]) + (parseFloat(s['margin' + side]) || 0); };
    host.style.margin = [-pull('Top'), -pull('Right'), pull('Top'), -pull('Left')].join('px ') + 'px';
  }
  document.documentElement.style.setProperty('--jpk-bar', '44px');
  window.jpkBar = put;
  put();
  document.addEventListener('DOMContentLoaded', put);
  var stats = document.createElement('script');
  stats.src = root + 'assets/site/stats.js';
  document.head.appendChild(stats);
})();
