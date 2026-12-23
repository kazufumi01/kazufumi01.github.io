/* CSN 共通フレーム2: TASK行と、操作しなくても自動で進む解説ドック（見て・聞ける例つき）。
   各アプリは何も書かなくてよい。内容は下の DATA（ページ名ごと）で管理する。 */
(function(){
  var cur=(location.pathname.split('/').pop()||'').replace(/\.html.*$/,'');
  /* ex: [[midi, 開始拍, 長さ拍], ...]  C=60 */
  var C=function(a,t){return a.map(function(m){return [m,t,1.8]})};
  var DATA={
   'first-song':{task:'キーとジャンルを選び、コード進行にあわせてメロディを置きます。下の解説は自動で流れます。',
    items:[
     {t:'コード進行がメロディの土台になる',s:['4小節で1周するコード進行を選ぶと、曲の雰囲気の骨組みができます。','メロディは、各小節のコードの音（コードトーン）に乗ると、落ち着いて聞こえます。','コードの音以外のスケール音は、小節の途中の経過音として使うと動きが出ます。'],ex:C([60,64,67],0).concat(C([65,69,72],2),[[64,0,.5],[67,.5,.5],[72,1,1],[69,2,.5],[72,2.5,.5],[77,3,1]])},
     {t:'ジャンルでドラムとコードの形が変わる',s:['ジャンルを変えると、ドラムのパターンとコードの弾き方が変わります。','同じコード進行でも、テンポとリズムで違う曲の印象になります。','まずは好きなジャンルで鳴らして、メロディを置いてから比べるのがおすすめです。']},
     {t:'エディターの基本操作',s:['Pencilモードでは、空いている場所をクリックして音を置き、ドラッグで長さを決めます。','音をドラッグすると移動、端をドラッグすると長さの変更です。','矢印キーで移動、Shift＋上下でオクターブ、Cmd/Ctrl＋Zで元に戻せます。']}]},
   'hum-to-song':{task:'鼻歌を録音（またはデモ）し、音の高さを直してメロディにします。下の解説は自動で流れます。',
    items:[
     {t:'録音した声が、音の高さの線になる',s:['声の高さを短い時間ごとに測り、1本の曲線にします。','人の声は音程が少しずつ揺れるので、曲線のままでは半音に合いません。','この曲線を「いちばん近い音」にまとめるのがクオンタイズです。']},
     {t:'スケールの音に寄せると、外れた音が減る',s:['全体のピッチが半音ぶんずれているときは、まとめて上げ下げして合わせます。','キーが決まっていれば、そのスケールにない音を近いスケール音へ寄せられます。','寄せたあとは、気になる音だけ手で直せます。'],ex:[[60,0,1],[62,1,1],[64,2,1],[65,3,1],[67,4,1],[69,5,1],[71,6,1],[72,7,1]]},
     {t:'声と、できたメロディを聞き比べる',s:['「声だけ」と「声＋ノート」を聞くと、ずれている場所が耳で分かります。','ノートの音が声より高い・低いと感じたら、その音を移動します。','直し終えたら、MIDIで書き出して作曲ソフトに持っていけます。']}]},
   'call-response':{task:'Call（呼びかけ）を作り、それに返事をするResponseを作ります。下の解説は自動で流れます。',
    items:[
     {t:'Call は呼びかけ、Response は返事',s:['Call（1〜2小節目）は、短い呼びかけのフレーズです。','Response（3〜4小節目）は、Callの続きではなく、Callに答える別のフレーズです。','2往復して8小節にすると、まとまりのあるメロディになります。'],ex:[[64,0,.5],[67,.5,.5],[72,1,1.5],[65,4,.5],[62,4.5,.5],[60,5,2]]},
     {t:'形を少し変えると「返事」らしくなる',s:['そのまま返す、上下を逆にする、リズムを変える、といった方法があります。','似ているところと違うところの両方があると、会話のように聞こえます。','迷ったら「形を移す」から試して、気に入るまで押してみてください。']},
     {t:'終わり方で、問いと答えを分ける',s:['Callの終わりは、少し上がるか、止まらない音にすると続きが気になります。','Responseの終わりは、キーの主音など安定した音にすると、答えが出た印象になります。','最後のResponseは、主音で終わらせると一区切りになります。']}]},
   'riff-lab':{task:'コードに合わせたリフをつくり、バンドの音で聴きながら直します。再生中の変更はすぐ反映されます。',
    items:[
     {t:'リフは短い繰り返しの型',s:['リフは、1〜2小節の短いフレーズを繰り返す曲の核になる型です。','音数は少なめにして、リズムの形が耳に残るようにします。','繰り返しの中で、最後の1音だけ変えると、単調になりにくくなります。'],ex:[[48,0,.5],[48,.75,.25],[51,1,.5],[53,2,.5],[48,3,.25],[46,3.5,.5]]},
     {t:'コードトーンを軸にすると外れない',s:['各コードの根音・3度・5度を中心に置くと、安全に鳴ります。','スケール内のほかの音は、つなぎとして短く使います。','色分けされた行を目安にしてください。']},
     {t:'ループと編集',s:['ループ再生しながら音を置いたり消したりすると、すぐに音に反映されます。','ドラッグで移動、矢印キーで1マスずつ動かせます。','しっくりこないときは、音を減らすと形がはっきりします。']}]}
  };
  var D=DATA[cur]; if(!D)return;
  var $=function(s){return document.querySelector(s)};
  function mount(){
    var w=$('.wrap'); if(!w||$('.csn-dock'))return;
    var top=$('.csn-top'),task=document.createElement('div');task.className='csn-task';task.innerHTML='<span class="no">1</span><span><b>TASK</b>　'+D.task+'</span>';
    if(top&&top.nextSibling)w.insertBefore(task,top.nextSibling);else w.insertBefore(task,w.firstChild);
    var dock=document.createElement('section');dock.className='csn-dock';dock.setAttribute('aria-label','Explain');
    dock.innerHTML='<div><span class="lab">Explain <span id="dk-no"></span></span><h4 id="dk-title"></h4><div id="dk-sent"></div><div class="csn-prog"><i id="dk-prog"></i></div><div class="csn-ctl"><button id="dk-auto" class="on">Auto</button><button id="dk-prev">◂</button><button id="dk-next">▸</button><button id="dk-listen">♪ Listen</button></div></div><div><span class="lab">Example</span><svg id="dk-svg" viewBox="0 0 320 120" preserveAspectRatio="none" style="width:100%;height:120px;display:block;background:var(--grid)"></svg><p class="lbl" id="dk-cap" style="margin:6px 0 0"></p></div>';
    var f=w.querySelector('footer,.foot'); if(f)w.insertBefore(dock,f);else w.appendChild(dock);
    var I=D.items,dk={i:0,auto:!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches),t0:performance.now(),dur:7500};
    function draw(ex){var s=$('#dk-svg');if(!ex){s.innerHTML='<text x="160" y="64" fill="#A3B1C2" font-size="12" text-anchor="middle">この項目は文章のみです</text>';$('#dk-listen').disabled=true;$('#dk-cap').textContent='';return}
      $('#dk-listen').disabled=false;var ms=ex.map(function(n){return n[0]}),lo=Math.min.apply(0,ms)-2,hi=Math.max.apply(0,ms)+2,bt=Math.max.apply(0,ex.map(function(n){return n[1]+n[2]})),h=120/(hi-lo+1),o='';
      ex.forEach(function(n){o+='<rect x="'+(n[1]/bt*316+2)+'" y="'+((hi-n[0])*h)+'" width="'+Math.max(3,n[2]/bt*316-1)+'" height="'+(h-1)+'" fill="#8BE9FF"/>'});s.innerHTML=o;$('#dk-cap').textContent='例：横が時間、縦が音の高さです（♪ Listenで聞けます）'}
    function render(){var d=I[dk.i];$('#dk-no').textContent=(dk.i+1)+' / '+I.length;$('#dk-title').textContent=d.t;$('#dk-sent').innerHTML=d.s.map(function(x){return '<span class="sent">'+x+'</span>'}).join('');draw(d.ex)}
    function sel(i,keep){dk.i=((i%I.length)+I.length)%I.length;dk.t0=performance.now();if(!keep){dk.auto=false;$('#dk-auto').classList.remove('on')}render()}
    $('#dk-auto').addEventListener('click',function(e){dk.auto=!dk.auto;e.currentTarget.classList.toggle('on',dk.auto);dk.t0=performance.now()});
    $('#dk-prev').addEventListener('click',function(){sel(dk.i-1)});$('#dk-next').addEventListener('click',function(){sel(dk.i+1)});
    $('#dk-listen').addEventListener('click',function(){var ex=I[dk.i].ex;if(!ex||!window.SC)return;var A=SC.A;A.init();var t=A.ctx.currentTime+.05,sp=60/90;ex.forEach(function(n){A.keys(n[0],t+n[1]*sp,Math.max(.12,n[2]*sp*.95),.6)})});
    setInterval(function(){var el=performance.now()-dk.t0,ss=document.querySelectorAll('#dk-sent .sent'),idx=Math.min(ss.length-1,Math.floor(el/(dk.dur/ss.length)));
      ss.forEach(function(e,j){e.classList.toggle('now',dk.auto&&j===idx)});$('#dk-prog').style.width=(dk.auto?Math.min(100,el/dk.dur*100):0)+'%';
      if(dk.auto&&el>=dk.dur&&!document.hidden)sel(dk.i+1,true)},120);
    render();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
})();
