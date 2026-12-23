/* 資料09〜11：譜面・鍵盤・コード表・再生の共通部品（外部ライブラリなし） */
(function(){
'use strict';
var NS='http://www.w3.org/2000/svg';
var T=window.Theory={registry:[]};
var INK='#2a241d',BLUE='#2c4a6e',RED='#9b3f24',MUTED='#6f6455',LINE='#c9b994',PAGE='#f6f0e1',HL='#e9dcb9';
function el(n,a,p,txt){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);if(txt!=null)e.textContent=txt;return e}
var LET={C:0,D:2,E:4,F:5,G:7,A:9,B:11},LI={C:0,D:1,E:2,F:3,G:4,A:5,B:6};
var NAMES=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
T.pcName=function(pc){return NAMES[((pc%12)+12)%12]};
T.hz=function(m){return 440*Math.pow(2,(m-69)/12)};

/* ---------- 音名・コード ---------- */
T.note=function(s){
  var m=/^([A-G])([#b♯♭]?)(-?\d)$/.exec(s);if(!m)throw new Error('bad note '+s);
  var acc=(m[2]=='#'||m[2]=='♯')?1:(m[2]=='b'||m[2]=='♭')?-1:0,oct=+m[3];
  return {l:m[1],acc:acc,oct:oct,midi:12*(oct+1)+LET[m[1]]+acc,step:oct*7+LI[m[1]],pc:((LET[m[1]]+acc)%12+12)%12};
};
var QUAL={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],maj7:[0,4,7,11],m7:[0,3,7,10],m7b5:[0,3,6,10],dim:[0,3,6],dim7:[0,3,6,9],sus4:[0,5,7],'7sus4':[0,5,7,10],add9:[0,4,7,14],'6':[0,4,7,9],m6:[0,3,7,9],'9':[0,4,7,10,14],maj9:[0,4,7,11,14],m9:[0,3,7,10,14],aug:[0,4,8],mmaj7:[0,3,7,11]};
T.chord=function(name){
  var s=name.replace(/♭/g,'b').replace(/♯/g,'#');
  var m=/^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(s);
  if(!m||!QUAL[m[3]])throw new Error('bad chord '+name);
  var root=(LET[m[1]]+(m[2]=='#'?1:m[2]=='b'?-1:0)+12)%12;
  var bass=m[4]?(LET[m[4]]+(m[5]=='#'?1:m[5]=='b'?-1:0)+12)%12:root;
  var iv=QUAL[m[3]];
  return {name:name,root:root,bass:bass,iv:iv,pcs:iv.map(function(i){return (root+i)%12})};
};
/* コード構成音の綴り（E7 の G♯、D♭7 の C♭ など）。pc → 名前 */
var LETTERS=['C','D','E','F','G','A','B'],NAT=[0,2,4,5,7,9,11];
var DEG={0:0,2:1,3:2,4:2,5:3,6:4,7:4,8:4,9:5,10:6,11:6,14:1};
T.spell=function(name){
  var c=T.chord(name),s=name.replace(/♭/g,'b').replace(/♯/g,'#'),m=/^([A-G])([#b]?)([^/]*)/.exec(s);
  var L=LI[m[1]],out={};
  c.iv.forEach(function(i){
    var off=DEG[i];if(m[3]=='dim7'&&i==9)off=6;
    var li=(L+off)%7,pc=(c.root+i)%12,d=((pc-NAT[li])%12+12)%12;if(d>6)d-=12;
    out[pc]=LETTERS[li]+(d==1?'♯':d==-1?'♭':d==2?'𝄪':d==-2?'♭♭':'');
  });
  if(!(c.bass in out)){var bm=/\/([A-G])([#b♯♭]?)$/.exec(name);out[c.bass]=bm?bm[1]+(bm[2]=='#'||bm[2]=='♯'?'♯':bm[2]?'♭':''):T.pcName(c.bass)}
  return out;
};
/* 低音は C2〜B2、上の和音は D3〜C♯4 の範囲に置く（メロディーとぶつかりにくい） */
T.voicing=function(name){
  var c=typeof name=='string'?T.chord(name):name;
  var up=c.iv.map(function(i){var pc=(c.root+i)%12;return 50+(((pc-50)%12)+12)%12}).sort(function(a,b){return a-b});
  return {bass:36+c.bass,up:up};
};

/* ---------- 音（Web Audio）。出力は 平均RMS −18 dBFS 以下・ピーク −6 dBFS 以下 に収める ---------- */
var MASTER=0.062;
T.MASTER=MASTER;
T.buildVoice=function(ctx,dest,t,dur,midi,kind){
  var f=T.hz(midi),g=ctx.createGain(),lp=ctx.createBiquadFilter();
  var pk=kind=='mel'?0.9:kind=='bass'?0.8:0.5,tau=kind=='mel'?0.9:1.4;
  lp.type='lowpass';lp.frequency.value=Math.min(7000,f*(kind=='mel'?7:4));lp.Q.value=0.4;
  var o1=ctx.createOscillator(),o2=ctx.createOscillator(),g2=ctx.createGain();
  o1.type=kind=='bass'?'sine':'triangle';o1.frequency.value=f;
  o2.type='sine';o2.frequency.value=f*2;g2.gain.value=kind=='bass'?0.25:0.3;
  o1.connect(lp);o2.connect(g2);g2.connect(lp);lp.connect(g);g.connect(dest);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(pk,t+0.008);
  g.gain.setTargetAtTime(pk*0.35,t+0.008,tau);
  var end=t+Math.max(dur,0.12);
  g.gain.setTargetAtTime(0,end,0.06);
  o1.start(t);o2.start(t);o1.stop(end+0.5);o2.stop(end+0.5);
};
/* events: [{b:開始拍,d:長さ(拍),m:MIDI,k:'mel'|'chord'|'bass'}] */
T.schedule=function(ctx,dest,events,bpm,t0){
  var spb=60/bpm;
  events.forEach(function(e){T.buildVoice(ctx,dest,t0+e.b*spb,e.d*spb,e.m,e.k)});
};
function makeBus(ctx){
  var bus=ctx.createGain();bus.gain.value=MASTER;
  var lim=ctx.createDynamicsCompressor();
  lim.threshold.value=-9;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=0.002;lim.release.value=0.1;
  bus.connect(lim);lim.connect(ctx.destination);
  return bus;
}
var AC=null,cur=null;
T.stopAll=function(){if(cur){var c=cur;cur=null;c.stop()}};
/* 再生：opts.onTick(拍)・opts.onEnd()。戻り値 {stop} */
T.play=function(events,bpm,opts){
  opts=opts||{};T.stopAll();
  var Ctor=window.AudioContext||window.webkitAudioContext;if(!Ctor)return null;
  if(!AC)AC=new Ctor();
  if(AC.state==='suspended')AC.resume();
  var ctx=AC,bus=makeBus(ctx),t0=ctx.currentTime+0.06,spb=60/bpm,total=0,raf=0,done=false;
  events.forEach(function(e){total=Math.max(total,e.b+e.d)});
  T.schedule(ctx,bus,events,bpm,t0);
  var h={stop:function(){
    if(done)return;done=true;cancelAnimationFrame(raf);
    try{bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.setTargetAtTime(0,ctx.currentTime,0.02)}catch(e){}
    setTimeout(function(){try{bus.disconnect()}catch(e){}},400);
    if(opts.onTick)opts.onTick(null);
    if(opts.onEnd)opts.onEnd();
    if(cur===h)cur=null;
  }};
  cur=h;
  (function tick(){
    if(done)return;
    var b=(ctx.currentTime-t0)/spb;
    if(b>=total+0.6){h.stop();return}
    if(opts.onTick)opts.onTick(Math.max(0,Math.min(b,total)));
    raf=requestAnimationFrame(tick);
  })();
  return h;
};
/* 単音・和音のクリック再生 */
T.sound=function(midis,kind,secs){
  var ev=midis.map(function(m){return {b:0,d:secs||1.6,m:m,k:kind||'chord'}});
  return T.play(ev,60,{});
};
T.chordEvents=function(name,b,d){
  var v=T.voicing(name),ev=[{b:b,d:d,m:v.bass,k:'bass'}];
  v.up.forEach(function(m){ev.push({b:b,d:d,m:m,k:'chord'})});
  return ev;
};

/* ---------- 再生ボタン ---------- */
T.btn=function(host,label,getEvents,bpm,opts){
  var b=document.createElement('button');b.type='button';b.className='play'+(opts&&opts.ghost?' ghost':'');
  b.textContent='▶ '+label;b.setAttribute('aria-pressed','false');
  b.addEventListener('click',function(){
    if(b.getAttribute('aria-pressed')==='true'){T.stopAll();return}
    var o=(opts&&opts.make)?opts.make(b):{};
    var onEnd=o.onEnd;
    var h=T.play(getEvents(),typeof bpm=='function'?bpm():bpm,{onTick:o.onTick,onEnd:function(){b.setAttribute('aria-pressed','false');b.textContent='▶ '+label;if(onEnd)onEnd()}});
    if(h){b.setAttribute('aria-pressed','true');b.textContent='■ 停止'}
  });
  host.appendChild(b);return b;
};

/* ---------- 鍵盤 ---------- */
/* opts: lo,hi（MIDI）, w（白鍵幅）, h, marks:{midi:{c,t}}, pcMarks:{pc:{c,t}}, onKey(midi) */
T.piano=function(host,opts){
  var lo=opts.lo||48,hi=opts.hi||72,w=opts.w||26,h=opts.h||96,marks=opts.marks||{},pcMarks=opts.pcMarks||{};
  var BLK={1:1,3:1,6:1,8:1,10:1},whites=[],m;
  for(m=lo;m<=hi;m++)if(!BLK[m%12])whites.push(m);
  var W=whites.length*w,svg=el('svg',{viewBox:'0 0 '+W+' '+(h+22),width:W,role:'img','aria-label':opts.alt||'鍵盤の図'});
  svg.style.maxWidth='100%';
  host.appendChild(svg);
  var xs={};
  function draw(){
    svg.innerHTML='';
    whites.forEach(function(m,i){
      xs[m]=i*w;
      var mk=marks[m]||pcMarks[m%12];
      var r=el('rect',{x:i*w+.5,y:.5,width:w-1,height:h,fill:mk?mk.c:'#fffdf7',stroke:INK,'stroke-width':1},svg);
      r.style.cursor=opts.onKey?'pointer':'default';
      r.addEventListener('click',function(){if(opts.onKey)opts.onKey(m)});
      if(m%12==0||mk){
        var tx=el('text',{x:i*w+w/2,y:h-6,'text-anchor':'middle','font-size':mk&&mk.t&&mk.t.length>2?9:11,fill:mk?(mk.tc||'#fffdf7'):MUTED,'pointer-events':'none'},svg);
        tx.textContent=mk&&mk.t?mk.t:'C'+(Math.floor(m/12)-1);
      }
    });
    for(m=lo;m<=hi;m++){
      if(!BLK[m%12])continue;
      var wi=whites.indexOf(m-1);if(wi<0)continue;
      var x=(wi+1)*w-w*0.3,mk=marks[m]||pcMarks[m%12];
      var r=el('rect',{x:x,y:.5,width:w*0.6,height:h*0.6,fill:mk?mk.c:INK,stroke:INK,'stroke-width':1},svg);
      r.style.cursor=opts.onKey?'pointer':'default';
      (function(mm){r.addEventListener('click',function(){if(opts.onKey)opts.onKey(mm)})})(m);
      if(mk&&mk.t){var tx=el('text',{x:x+w*0.3,y:h*0.6-6,'text-anchor':'middle','font-size':9,fill:mk.tc||'#fffdf7','pointer-events':'none'},svg);tx.textContent=mk.t}
    }
  }
  draw();
  return {svg:svg,set:function(mk,pm){marks=mk||{};pcMarks=pm||{};draw()}};
};

/* ---------- コード表（ボタンで鳴らす）。items:[{n:'C',rn:'I',borrow:bool}] ---------- */
T.chart=function(host,items,o){
  o=o||{};
  var box=document.createElement('div'),grid=document.createElement('div');grid.className='chart';
  if(o.cols)grid.style.gridTemplateColumns='repeat('+o.cols+',1fr)';
  var pb=document.createElement('div');pb.className='pianobox';
  var pn=null,btns=[];
  box.appendChild(grid);box.appendChild(pb);host.appendChild(box);
  if(o.piano!==false)pn=T.piano(pb,{lo:48,hi:72,w:22,h:70,alt:'選んだコードの構成音'});
  function show(i){
    btns.forEach(function(b,j){b.setAttribute('aria-pressed',j===i)});
    if(pn&&i!=null){
      var c=T.chord(items[i].n),mk={},sp=T.spell(items[i].n);
      c.pcs.forEach(function(pc,k){mk[pc]={c:k==0?RED:BLUE,t:sp[pc]}});
      if(c.bass!=c.root&&!mk[c.bass])mk[c.bass]={c:BLUE,t:sp[c.bass]};
      pn.set(null,mk);
      if(cap)cap.textContent=items[i].n+'：'+c.pcs.map(function(pc){return sp[pc]}).join(' – ')+(c.bass!=c.root?'（ベース '+sp[c.bass]+'）':'');
    }
  }
  items.forEach(function(it,i){
    var b=document.createElement('button');b.type='button';
    b.className=it.borrow?'borrow':'';
    b.innerHTML='<b></b><small></small>';b.firstChild.textContent=it.n;b.lastChild.textContent=it.rn||'';
    b.setAttribute('aria-pressed','false');
    b.addEventListener('click',function(){show(i);T.play(T.chordEvents(it.n,0,3),60,{})});
    grid.appendChild(b);btns.push(b);
  });
  var row=document.createElement('div');row.className='row';row.style.cssText='display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center';
  var cap=document.createElement('span');cap.className='cap';cap.style.margin='0';
  box.insertBefore(row,pb);
  T.btn(row,'進行を通して聴く',function(){
    var ev=[];items.forEach(function(it,i){ev=ev.concat(T.chordEvents(it.n,i*(o.beats||4),(o.beats||4)))});return ev},o.bpm||80,
    {make:function(){return {onTick:function(b){if(b==null)return;show(Math.min(items.length-1,Math.floor(b/(o.beats||4))))}}}});
  row.appendChild(cap);
  box.appendChild(Object.assign(document.createElement('p'),{className:'cap',textContent:o.cap||'ボタンを押すと、そのコードを鳴らして鍵盤に構成音を表示します（赤＝ルート、青＝その他）。'}));
  return {show:show};
};

/* ---------- 譜面 ----------
 spec: {bars:[{n:[[pitch|[pitches]|'r', beats, {f,l,tie}] ...], c:[{b,n,rn}]}], bpm, perRow:[狭,広], beatW, alt}
 */
var G=9;
T.staff=function(host,spec){
  var S={spec:spec,states:{},host:host,wrap:null,svg:null,colorMode:spec.colorMode||'state',heads:[],playX:null};
  spec.bpm=spec.bpm||90;spec.bpb=spec.bpb||4;
  function B0(){return spec.clef=='bass'?18:30}
  host.classList.add('staffbox');
  var cap=null;
  S.wrap=document.createElement('div');host.appendChild(S.wrap);
  var bar=document.createElement('div');bar.className='row';host.appendChild(bar);S.controls=bar;
  if(spec.cap){cap=document.createElement('p');cap.className='cap';cap.textContent=spec.cap;host.appendChild(cap)}
  /* 拍位置を計算 */
  function layoutNotes(){
    var list=[],b0=0;
    spec.bars.forEach(function(bar,bi){
      var b=0;
      bar.n.forEach(function(nt,ni){
        var o=nt[2]||{};
        list.push({bar:bi,idx:ni,gi:list.length,at:b0+b,bb:b,d:nt[1],p:nt[0],o:o,
          pitches:nt[0]=='r'?null:(Array.isArray(nt[0])?nt[0]:[nt[0]]).map(T.note)});
        b+=nt[1];
      });
      bar._len=b;b0+=spec.bpb;
    });
    list.forEach(function(n,i){if(n.o.tie&&list[i+1])list[i+1].o.tied=true});
    S.notes=list;
  }
  layoutNotes();
  /* 各拍のコード */
  S.chordAt=function(beat){
    var cur=null;
    spec.bars.forEach(function(bar,bi){(bar.c||[]).forEach(function(c){var g=bi*spec.bpb+c.b;if(g<=beat+1e-9&&c.n)cur=c})});
    return cur;
  };
  S.chordList=function(){
    var out=[];
    spec.bars.forEach(function(bar,bi){(bar.c||[]).forEach(function(c){if(c.n)out.push({b:bi*spec.bpb+c.b,n:c.n,rn:c.rn})})});
    for(var i=0;i<out.length;i++)out[i].d=(i+1<out.length?out[i+1].b:spec.bars.length*spec.bpb)-out[i].b;
    return out;
  };
  S.events=function(which){
    var ev=[];
    if(which!='chord'){
      var skip={};
      S.notes.forEach(function(n,i){
        if(!n.pitches||skip[i])return;
        var d=n.d,j=i;
        while(S.notes[j].o.tie&&S.notes[j+1]&&S.notes[j+1].pitches&&S.notes[j+1].pitches[0].midi==n.pitches[0].midi){j++;skip[j]=1;d+=S.notes[j].d}
        n.pitches.forEach(function(p){ev.push({b:n.at,d:d*0.97,m:p.midi,k:spec.melKind||'mel'})});
      });
    }
    if(which!='mel')S.chordList().forEach(function(c){ev=ev.concat(T.chordEvents(c.n,c.b,c.d*0.98).filter(function(e){return !(spec.bassStaff&&e.k=='bass')}))});
    return ev;
  };
  function perRow(){var p=spec.perRow||[2,4];return window.innerWidth<640?p[0]:p[1]}
  var lastPR=0;
  S.render=function(){
    var pr=perRow();lastPR=pr;
    var nb=spec.bars.length,rows=Math.ceil(nb/pr),bw=spec.beatW||42,padL=14,padR=8,clefW=56;
    var barW=bw*spec.bpb+padL+padR,W=clefW+pr*barW+6,sysH=134;
    S.wrap.innerHTML='';
    var svg=el('svg',{viewBox:'0 0 '+W+' '+(rows*sysH+6),role:'img','aria-label':spec.alt||'譜例'},S.wrap);
    svg.style.maxWidth=Math.round(W*1.3)+'px';
    S.svg=svg;S.heads=[];S.rowGeo=[];
    var accSeen={};
    S.notes.forEach(function(n){delete n.beamWith;delete n.beamed;delete n.upDir});
    for(var r=0;r<rows;r++){
      var sy=r*sysH,yTop=sy+50,yBot=yTop+4*G,x0=clefW;
      var rowBars=spec.bars.slice(r*pr,r*pr+pr);
      for(var i=0;i<5;i++)el('line',{x1:6,x2:clefW+rowBars.length*barW,y1:yTop+i*G,y2:yTop+i*G,stroke:INK,'stroke-width':.9},svg);
      el('line',{x1:6,x2:6,y1:yTop,y2:yBot,stroke:INK,'stroke-width':1.2},svg);
      /* ト音記号 */
      if(spec.clef=='bass'){
        var fg=el('g',{transform:'translate(20 '+(yTop+G)+') scale('+(G/8)+')'},svg);
        el('circle',{cx:0,cy:0,r:3.6,fill:INK},fg);
        el('path',{d:'M-3.2 -1 C-3 -10 11 -10 11 0 C11 11 3 18 -9 23',fill:'none',stroke:INK,'stroke-width':2.3,'stroke-linecap':'round'},fg);
        el('circle',{cx:14,cy:-4,r:1.9,fill:INK},fg);el('circle',{cx:14,cy:4,r:1.9,fill:INK},fg);
      }else{
      var cg=el('g',{transform:'translate(24 '+(yBot-G)+') scale('+(G/8*1.12)+')'},svg);
      el('path',{d:'M1.5 19 C1.5 25 -7 25 -7 19.5 C-7 15 -1 15 0 20 L3 -27 C9 -33 11 -22 4 -12 C-2 -4 -9 -2 -7 5 C-5 11 4 11 6 5 C8 -1 2 -5 -2 -1 C-4 1 -3 4 0 4',fill:'none',stroke:INK,'stroke-width':2.1,'stroke-linecap':'round','stroke-linejoin':'round'},cg);
      }
      if(r==0){var ts=el('text',{x:clefW-9,y:yTop+G*1.9,'font-size':15,'font-weight':700,'text-anchor':'middle',fill:INK,'font-family':'Georgia,serif'},svg,'4');
        el('text',{x:clefW-9,y:yTop+G*3.9,'font-size':15,'font-weight':700,'text-anchor':'middle',fill:INK,'font-family':'Georgia,serif'},svg,'4');S.clefX=clefW;}
      rowBars.forEach(function(bar,k){
        var bi=r*pr+k,bx=clefW+k*barW,bxs=bx+padL+(r==0&&k==0?10:0);
        var bwEff=bw;if(r==0&&k==0)bwEff=(barW-padL-padR-10)/spec.bpb;
        var xr=bx+barW;
        var last=bi==nb-1;
        if(last){el('line',{x1:xr-4,x2:xr-4,y1:yTop,y2:yBot,stroke:INK,'stroke-width':1},svg);el('line',{x1:xr,x2:xr,y1:yTop,y2:yBot,stroke:INK,'stroke-width':3},svg)}
        else el('line',{x1:xr,x2:xr,y1:yTop,y2:yBot,stroke:INK,'stroke-width':1},svg);
        bar._x0=bxs;bar._bw=bwEff;bar._row=r;
        /* コード記号・ローマ数字 */
        (bar.c||[]).forEach(function(c){
          var cx=bxs+c.b*bwEff-3;
          if(c.n){var t=el('text',{x:cx,y:sy+26,'font-size':16,'font-weight':600,fill:INK,'font-family':'"EB Garamond","Zen Old Mincho",serif'},svg);t.textContent=c.n;
            if(c.sub)el('text',{x:cx,y:sy+40,'font-size':10.5,fill:MUTED},svg,c.sub)}
          if(c.rn)el('text',{x:cx,y:yBot+48,'font-size':11,fill:MUTED,'font-family':'"IBM Plex Mono",monospace'},svg,c.rn);
        });
        /* 音符 */
        var beamed={};
        bar.n.forEach(function(nt,ni){
          var n=S.notes.filter(function(q){return q.bar==bi&&q.idx==ni})[0];
          if(!n.pitches)return;
          var nx=bxs+n.bb*bwEff+4;n.x=nx;
        });
        var bn=S.notes.filter(function(q){return q.bar==bi});
        /* 8分音符のビーム対 */
        bn.forEach(function(n,i){
          if(!n.pitches||n.d!=0.5||n.beamed)return;
          var nx=bn[i+1];
          if(nx&&nx.pitches&&nx.d==0.5&&Math.abs(n.bb%1)<1e-9)n.beamWith=nx,nx.beamed=true;
        });
        bn.forEach(function(n){
          if(!n.pitches){drawRest(svg,n.x||(bxs+n.bb*bwEff+4),yTop,n.d,bwEff,bxs+n.bb*bwEff);return}
          var steps=n.pitches.map(function(p){return p.step}),avg=steps.reduce(function(a,b){return a+b},0)/steps.length;
          var up=n.beamWith?((avg+n.beamWith.pitches[0].step)/2<B0()+4):(n.beamed?n.upDir:avg<B0()+4);
          if(n.beamWith)n.beamWith.upDir=up;
          n.up=up;
          drawNote(S,svg,n,yBot,r,accSeen);
        });
        bn.forEach(function(n){
          if(n.beamWith){
            var a=n,b=n.beamWith,up=a.up,tip=up?Math.min(a.tipTop,b.tipTop):Math.max(a.tipBot,b.tipBot);
            [a,b].forEach(function(q){q.stem.setAttribute(up?'y2':'y2',tip)});
            var xa=a.stemX,xb=b.stemX;
            el('polygon',{points:xa+','+tip+' '+xb+','+tip+' '+xb+','+(tip+(up?3.4:-3.4))+' '+xa+','+(tip+(up?3.4:-3.4)),fill:a.col},svg);
          }else if(n.pitches&&n.d==0.5&&!n.beamed){
            var up=n.up,sx=n.stemX,tip=up?n.tipTop:n.tipBot;
            el('path',{d:up?'M'+sx+' '+tip+' q7 5 5 15':'M'+sx+' '+tip+' q7 -5 5 -15',fill:'none',stroke:n.col,'stroke-width':1.6},svg);
          }
        });
        /* タイ */
        bn.forEach(function(n){
          if(n.pitches&&n.o.tie){
            var nx=S.notes[n.gi+1];
            if(nx&&nx.pitches){
              var y=yBot-(n.pitches[0].step-B0())*G/2+(n.up?5:-5),dir=n.up?1:-1;
              var x1=n.x+3,x2=(nx.bar==n.bar?nx.x:(nx.bar>n.bar&&Math.floor(nx.bar/pr)==r?nx.x:xr-2))-3;
              el('path',{d:'M'+x1+' '+y+' Q'+((x1+x2)/2)+' '+(y+dir*8)+' '+x2+' '+y,fill:'none',stroke:INK,'stroke-width':1.2},svg);
            }
          }
        });
        /* 音符の下のラベル */
        bn.forEach(function(n){var lb=n.pitches&&(n.o.l||(spec.labels&&n.o.f&&n.o.f!='CT'?n.o.f:''));if(lb){var t=el('text',{x:n.x,y:yBot+34,'text-anchor':'middle','font-size':11,fill:n.o.lc||RED,'font-weight':700,'font-family':'"IBM Plex Mono",monospace'},svg);t.textContent=lb}});
      });
      S.rowGeo.push({yTop:yTop,yBot:yBot,sy:sy,sysH:sysH});
    }
    S.playEl=el('line',{x1:0,x2:0,y1:0,y2:0,stroke:RED,'stroke-width':2,'stroke-opacity':.75,visibility:'hidden'},svg);
  };
  function drawRest(svg,x,yTop,d,bw,xs){
    var yM=yTop+2*G,cx=xs+4;
    if(d>=2){var yy=d>=4?yTop+G:yM-3;el('rect',{x:cx-6,y:d>=4?yTop+G:yM-3.6,width:12,height:3.6,fill:INK},svg);}
    else if(d>=1){el('path',{d:'M'+(cx-2)+' '+(yTop+G*0.7)+' l5 5 l-5 6 l6 5 q-8 2 -4 8 M'+(cx-2)+' '+(yTop+G*0.7)+' l5 5',fill:'none',stroke:INK,'stroke-width':2,'stroke-linejoin':'round'},svg)}
    else{el('circle',{cx:cx,cy:yM-3,r:2,fill:INK},svg);el('path',{d:'M'+(cx+2)+' '+(yM-4)+' l-5 12',stroke:INK,'stroke-width':1.6,fill:'none'},svg)}
  }
  function drawNote(S,svg,n,yBot,row,accSeen){
    var yTop=yBot-4*G,py=function(st){return yBot-(st-B0())*G/2};
    var x=n.x,col=INK,hollow=n.d>=2;
    var st=S.states[n.gi];
    if(S.colorMode=='state'&&st)col=st=='ok'?BLUE:st=='ng'?RED:st=='mid'?'#8a6b1f':INK;
    if(n.o.c)col=n.o.c;
    n.col=col;
    var ys=[];
    n.pitches.forEach(function(p,pi){
      var y=py(p.step);ys.push(y);
      /* 加線 */
      var ls=[];
      if(p.step<=B0()-2)for(var q=B0()-2;q>=p.step;q-=2)ls.push(q);
      if(p.step>=B0()+10)for(var q2=B0()+10;q2<=p.step;q2+=2)ls.push(q2);
      ls.forEach(function(q){var yy=py(q);el('line',{x1:x-8,x2:x+8,y1:yy,y2:yy,stroke:INK,'stroke-width':1},svg)});
      /* 臨時記号 */
      if(p.acc){
        var key=n.bar+':'+p.step+':'+p.acc;
        if(!accSeen[key]){accSeen[key]=1;
          if(p.acc>0){var ax=x-12;
            el('path',{d:'M'+(ax-1.8)+' '+(y-7)+' v14 M'+(ax+1.8)+' '+(y-8)+' v14 M'+(ax-4)+' '+(y-2)+' l8-2 M'+(ax-4)+' '+(y+3.5)+' l8-2',stroke:col,'stroke-width':1.2,fill:'none'},svg)}
          else{var ax=x-11;el('path',{d:'M'+ax+' '+(y-9)+' v13 M'+ax+' '+(y+4)+' c6 -2 7 -8 0 -9',stroke:col,'stroke-width':1.3,fill:'none'},svg)}
        }
      }
      var h=el('ellipse',{cx:x,cy:y,rx:5,ry:3.6,transform:'rotate(-18 '+x+' '+y+')',fill:hollow?PAGE:col,stroke:col,'stroke-width':hollow?1.5:1},svg);
      if(pi==0)S.heads[n.gi]=h;
      if(n.d%1!=0&&n.d>1){el('circle',{cx:x+9,cy:(p.step%2==0)?y-3:y,r:1.4,fill:col},svg)}
    });
    var yMin=Math.min.apply(null,ys),yMax=Math.max.apply(null,ys);
    if(n.d<4){
      var sx=n.up?x+4.6:x-4.6;n.stemX=sx;
      var tipTop=Math.min(yMin-28,yTop+2*G),tipBot=Math.max(yMax+28,yTop+2*G);
      n.tipTop=tipTop;n.tipBot=tipBot;
      n.stem=el('line',{x1:sx,x2:sx,y1:n.up?yMax:yMin,y2:n.up?tipTop:tipBot,stroke:col,'stroke-width':1.2},svg);
    }
  }
  S.render();
  /* 状態（和声音かどうか）の色づけ */
  S.setStates=function(map){S.states=map;S.render()};
  /* 再生中の縦線 */
  S.setPlayhead=function(beat){
    if(!S.playEl)return;
    if(beat==null){S.playEl.setAttribute('visibility','hidden');return}
    var bi=Math.min(spec.bars.length-1,Math.floor(beat/spec.bpb)),bar=spec.bars[bi];
    var g=S.rowGeo[bar._row],x=bar._x0+(beat-bi*spec.bpb)*bar._bw;
    S.playEl.setAttribute('x1',x);S.playEl.setAttribute('x2',x);
    S.playEl.setAttribute('y1',g.yTop-8);S.playEl.setAttribute('y2',g.yBot+8);S.playEl.setAttribute('visibility','visible');
  };
  S.addButtons=function(list){
    list=list||[['メロディー','mel'],['コード','chord'],['両方','both']];
    list.forEach(function(it,i){
      T.btn(bar,it[0],function(){return S.events(it[1])},function(){return spec.bpm},
        {ghost:i>0&&list.length>2&&false,make:function(){return {onTick:function(b){S.setPlayhead(b)}}}});
    });
  };
  if(spec.buttons!==false)S.addButtons(spec.buttons);
  window.addEventListener('resize',function(){if(perRow()!==lastPR)S.render()});
  T.registry.push(S);
  return S;
};

/* ---------- 和声音の判定（一音ずつの検算にも使う） ---------- */
T.isChordTone=function(pc,chordName){return T.chord(chordName).pcs.indexOf(pc)>=0};
/* 拍の頭（整数拍）に始まる音を「強い音」とみなし、和声音かどうかを返す */
T.fit=function(S){
  var res={states:{},perBar:[]};
  S.spec.bars.forEach(function(){res.perBar.push({strong:0,ok:0,nct:[]})});
  S.notes.forEach(function(n){
    if(!n.pitches)return;
    var c=S.chordAt(n.at);if(!c)return;
    var ok=n.pitches.every(function(p){return T.isChordTone(p.pc,c.n)});
    var strong=Math.abs(n.at-Math.round(n.at))<1e-9; 
    var pb=res.perBar[n.bar];
    if(strong){pb.strong++;if(ok)pb.ok++;else pb.nct.push(n.pitches[0].l+(n.pitches[0].acc>0?'♯':n.pitches[0].acc<0?'♭':''))}
    res.states[n.gi]=ok?'ok':(strong?'ng':'mid');
  });
  return res;
};

/* ---------- 検算：ラベル付きの非和声音が定義どおりか ---------- */
T.verify=function(S){
  var out=[],N=S.notes;
  function nb(i,dir){for(var j=i+dir;j>=0&&j<N.length;j+=dir)if(N[j].pitches)return N[j];return null}
  var m=function(n){return n.pitches[0].midi};
  N.forEach(function(n,i){
    if(!n.pitches||!n.o.f)return;
    var f=n.o.f,c=S.chordAt(n.at),p=nb(i,-1),q=nb(i,1),inC=T.isChordTone(n.pitches[0].pc,c.n),ok=true,why='';
    var strong=Math.abs(n.at-Math.round(n.at))<1e-9;
    var stepP=p&&Math.abs(m(n)-m(p))<=2&&m(n)!=m(p),stepQ=q&&Math.abs(m(n)-m(q))<=2&&m(n)!=m(q);
    if(f=='BASS'){ok=n.pitches[0].pc==T.chord(c.n).bass;why='コードのベース音（スラッシュの右、なければ根音）であること'}
    else if(f=='CT'){ok=inC;why='和声音であること'}
    else{
      if(inC){ok=false;why='和声音ではないはず'}
      else if(f=='PT'){ok=!!(stepP&&stepQ&&Math.sign(m(n)-m(p))==Math.sign(m(q)-m(n)));why='前後が順次進行で同方向（経過音）'}
      else if(f=='NT'){ok=!!(stepP&&q&&m(p)==m(q));why='前後が同じ音で、2度離れる（刺繍音）'}
      else if(f=='APP'){ok=!!(strong&&p&&Math.abs(m(n)-m(p))>2&&stepQ&&T.isChordTone(q.pitches[0].pc,S.chordAt(q.at).n));why='強拍・跳躍で入り、順次で和声音へ解決（倚音）'}
      else if(f=='SUS'){ok=!!(p&&n.o.tied&&m(p)==m(n)&&T.isChordTone(p.pitches[0].pc,S.chordAt(p.at).n)&&q&&m(n)-m(q)>=1&&m(n)-m(q)<=2&&T.isChordTone(q.pitches[0].pc,S.chordAt(q.at).n));why='前の和音から持ち越し、2度下の和声音へ解決（掛留音）'}
      else if(f=='ESC'){ok=!!(stepP&&q&&Math.abs(m(q)-m(n))>2&&Math.sign(m(n)-m(p))!=Math.sign(m(q)-m(n)));why='順次で入り、逆向きに跳躍（逃し音）'}
      else if(f=='ANT'){ok=!!(q&&m(q)==m(n)&&!strong&&T.isChordTone(q.pitches[0].pc,S.chordAt(q.at).n)&&S.chordAt(q.at).n!=c.n);why='次のコードの音が拍の前に到着（先取音）'}
      else{ok=false;why='未知のラベル'}
    }
    out.push({i:i,note:n.pitches[0].l+(n.pitches[0].acc>0?'♯':n.pitches[0].acc<0?'♭':'')+n.pitches[0].oct,beat:(n.at%S.spec.bpb)+1,bar:n.bar+1,f:f,chord:c.n,ok:ok,why:why});
  });
  /* 小節の長さ */
  S.spec.bars.forEach(function(b,bi){if(Math.abs(b._len-S.spec.bpb)>1e-9)out.push({bar:bi+1,ok:false,why:'小節の拍数が'+b._len})});
  return out;
};
T.verifyAll=function(){
  var rep=[];T.registry.forEach(function(S,k){T.verify(S).forEach(function(r){r.staff=k;r.id=S.spec.id||k;rep.push(r)})});
  return rep;
};
})();
