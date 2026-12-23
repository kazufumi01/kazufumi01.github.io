/* CSN 共通フレーム: 上部のアプリ切替バーを全アプリに同じ形で差し込む（key-finder は自前で持つ） */
(function(){
  var APPS=[['key-finder.html','Key Finder'],['first-song.html','First Song'],['hum-to-song.html','Hum to Song'],['call-response.html','Call & Response'],['riff-lab.html','Riff Lab'],['one-chorus.html','One Chorus']];
  var cur=(location.pathname.split('/').pop()||'').replace(/\?.*$/,'');
  function esc(t){return t.replace(/&/g,'&amp;')}
  function mount(){
    var w=document.querySelector('.wrap'); if(!w||document.querySelector('.csn-top'))return;
    var n=document.createElement('nav'); n.className='csn-top'; n.setAttribute('aria-label','Songcraft');
    n.innerHTML='<span class="brand">Songcraft</span><span class="apps">'+APPS.map(function(a){return '<a'+(a[0]===cur?' class="cur"':'')+' href="'+a[0]+'">'+esc(a[1])+'</a>'}).join('')+'</span><span class="sp"></span>';
    w.insertBefore(n,w.firstChild);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
