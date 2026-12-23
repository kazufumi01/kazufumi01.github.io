/* 資料23〜25（編曲）：音域チャート・ピアノロール・五線譜（和音）・ボイシング計算・簡易再生（外部ライブラリなし） */
(function(){
'use strict';
var NS='http://www.w3.org/2000/svg',A=window.Arr={};
var INK='#2a241d',BLUE='#2c4a6e',RED='#9b3f24',MUTED='#6f6455',LINE='#c9b994',PAGE='#f6f0e1',HL='#e9dcb9',PAPER='#ebe3cf';
function el(n,a,p,t){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);if(t!=null)e.textContent=t;return e}
function h(tag,cls,txt,p){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;if(p)p.appendChild(e);return e}
var LET={C:0,D:2,E:4,F:5,G:7,A:9,B:11},LI={C:0,D:1,E:2,F:3,G:4,A:5,B:6},LS=['C','D','E','F','G','A','B'];
A.hz=function(m){return 440*Math.pow(2,(m-69)/12)};
/* 'Bb3' 'F#4' 'C5' → {l,acc,oct,midi,step} */
A.n=function(s){
  var m=/^([A-G])(##|#|bb|b|)(-?\d)$/.exec(s);if(!m)throw new Error('bad note '+s);
  var acc=m[2]=='#'?1:m[2]=='##'?2:m[2]=='b'?-1:m[2]=='bb'?-2:0,oct=+m[3];
  return {l:m[1],acc:acc,oct:oct,midi:12*(oct+1)+LET[m[1]]+acc,step:oct*7+LI[m[1]]};
};
A.accStr=function(a){return a==1?'♯':a==2?'𝄪':a==-1?'♭':a==-2?'♭♭':''};
A.label=function(s){var p=A.n(s);return p.l+A.accStr(p.acc)+p.oct};

/* ---------- 音（Web Audio）。出力は 平均RMS −18 dBFS 以下・ピーク −6 dBFS 以下 に収める ---------- */
var TB={
  str:{w:['sawtooth','sawtooth'],det:[-6,6],cut:4,cmax:3600,att:.16,rel:.35,g:.5},
  wood:{w:['square','triangle'],det:[0,0],cut:3,cmax:3200,att:.07,rel:.18,g:.42},
  flute:{w:['sine','triangle'],det:[0,0],cut:5,cmax:6000,att:.08,rel:.2,g:.33},
  horn:{w:['sawtooth','triangle'],det:[0,0],cut:2.2,cmax:1800,att:.1,rel:.3,g:.5},
  brass:{w:['sawtooth','sawtooth'],det:[-3,3],cut:3.4,cmax:3400,att:.035,rel:.12,g:.46,swell:1},
  sax:{w:['sawtooth','square'],det:[-4,4],cut:3,cmax:3000,att:.04,rel:.14,g:.42},
  bass:{w:['sawtooth','sine'],det:[0,0],cut:2.4,cmax:900,att:.06,rel:.2,g:.4},
  pluck:{w:['triangle','sine'],det:[0,0],cut:6,cmax:5000,att:.004,rel:.2,g:.42,decay:.32},
  timp:{w:['sine','sine'],det:[0,0],cut:4,cmax:900,att:.004,rel:.3,g:.5,decay:.5,drop:1}
};
A.timbres=TB;
function voice(ctx,dest,t,dur,midi,tb,vel){
  var p=TB[tb]||TB.str,f=A.hz(midi),g=ctx.createGain(),lp=ctx.createBiquadFilter(),end=t+Math.max(dur,.08),peak=p.g*(vel==null?1:vel);
  lp.type='lowpass';lp.Q.value=.5;
  var fc=Math.min(p.cmax,f*p.cut);
  if(p.swell){lp.frequency.setValueAtTime(fc*.45,t);lp.frequency.linearRampToValueAtTime(fc,t+p.att+.09)}else lp.frequency.setValueAtTime(fc,t);
  var oscs=p.w.map(function(w,i){
    var o=ctx.createOscillator(),og=ctx.createGain();o.type=w;
    if(p.drop){o.frequency.setValueAtTime(f*1.6,t);o.frequency.exponentialRampToValueAtTime(f,t+.06)}else o.frequency.value=f*(i==1&&w=='sine'&&tb=='bass'?.5:1);
    o.detune.value=p.det[i]||0;og.gain.value=i==0?1:(tb=='bass'?.8:.7);o.connect(og);og.connect(lp);return o});
  lp.connect(g);g.connect(dest);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+p.att);
  var stop;
  if(p.decay){g.gain.setTargetAtTime(0,t+p.att,p.decay);stop=t+p.att+p.decay*6}
  else{g.gain.setValueAtTime(peak,Math.max(t+p.att,end));g.gain.setTargetAtTime(0,Math.max(t+p.att,end),p.rel/3);stop=Math.max(t+p.att,end)+p.rel*2+.1}
  oscs.forEach(function(o){o.start(t);o.stop(stop)});
}
/* 同時に鳴る音の数から全体の音量を決める（和音が増えても大きくならない） */
function poly(events){
  var pts=[];events.forEach(function(e){pts.push([e.b,1]);pts.push([e.b+e.d,-1])});
  pts.sort(function(a,b){return a[0]-b[0]||a[1]-b[1]});
  var c=0,m=1;pts.forEach(function(p){c+=p[1];if(c>m)m=c});return m;
}
A.MASTER=0.18;
A._graph=function(ctx,events,bpm,t0){
  var spb=60/bpm,bus=ctx.createGain();
  bus.gain.value=A.MASTER/Math.sqrt(poly(events));
  var lim=ctx.createDynamicsCompressor();
  lim.threshold.value=-9;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=.002;lim.release.value=.1;
  bus.connect(lim);lim.connect(ctx.destination);
  events.forEach(function(e){voice(ctx,bus,t0+e.b*spb,e.d*spb,e.m,e.t,e.v)});
  return bus;
};
A.length=function(events){var t=0;events.forEach(function(e){t=Math.max(t,e.b+e.d)});return t};
A.renderOffline=function(events,bpm,sr){
  sr=sr||44100;var secs=A.length(events)*60/bpm+1.2;
  var ctx=new OfflineAudioContext(1,Math.ceil(secs*sr),sr);
  A._graph(ctx,events,bpm,0.02);
  return ctx.startRendering();
};
var AC=null,cur=null;
A.stopAll=function(){if(cur){var c=cur;cur=null;c.stop()}};
A.play=function(events,bpm,opts){
  opts=opts||{};A.stopAll();
  var C=window.AudioContext||window.webkitAudioContext;if(!C||!events.length)return null;
  if(!AC)AC=new C();if(AC.state==='suspended')AC.resume();
  var ctx=AC,t0=ctx.currentTime+.06,spb=60/bpm,total=A.length(events),raf=0,done=false;
  var bus=A._graph(ctx,events,bpm,t0);
  var hd={stop:function(){
    if(done)return;done=true;cancelAnimationFrame(raf);
    try{bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.setTargetAtTime(0,ctx.currentTime,.02)}catch(e){}
    setTimeout(function(){try{bus.disconnect()}catch(e){}},500);
    if(opts.onTick)opts.onTick(null);if(opts.onEnd)opts.onEnd();if(cur===hd)cur=null}};
  cur=hd;
  (function tick(){if(done)return;var b=(ctx.currentTime-t0)/spb;
    if(b>=total+.8){hd.stop();return}
    if(opts.onTick)opts.onTick(Math.max(0,Math.min(b,total)));raf=requestAnimationFrame(tick)})();
  return hd;
};
A.btn=function(host,label,getEv,bpm,opts){
  opts=opts||{};
  var b=h('button','play'+(opts.ghost?' ghost':''),'▶ '+label,host);b.type='button';b.setAttribute('aria-pressed','false');
  b.addEventListener('click',function(){
    if(b.getAttribute('aria-pressed')==='true'){A.stopAll();return}
    var o=opts.make?opts.make():{};
    var hd=A.play(getEv(),typeof bpm=='function'?bpm():bpm,{onTick:o.onTick,onEnd:function(){b.setAttribute('aria-pressed','false');b.textContent='▶ '+label}});
    if(hd){b.setAttribute('aria-pressed','true');b.textContent='■ 停止'}});
  return b;
};

/* ---------- 音域チャート（実音）。items:[{g,n,lo,hi,xlo,xhi,tr}] g=グループ名 ---------- */
A.ranges=function(host,items,o){
  o=o||{};var lo=o.lo||24,hi=o.hi||108,L=o.L||160,R=10,W=680,rh=21,top=34,H=top+items.length*rh+8,sx=(W-L-R)/(hi-lo);
  var cols=o.cols||{};
  var svg=el('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':o.alt||'楽器の音域チャート'},host);
  function X(m){return L+(m-lo)*sx}
  var m;
  for(m=lo;m<=hi;m++){var pc=m%12;
    if(pc==0){el('line',{x1:X(m),x2:X(m),y1:top-6,y2:H-4,stroke:LINE,'stroke-width':1},svg);
      el('text',{x:X(m),y:top-12,'text-anchor':'middle','font-size':10.5,fill:MUTED,'font-family':'"IBM Plex Mono",monospace'},svg,'C'+(m/12-1))}
    else if(pc==7)el('line',{x1:X(m),x2:X(m),y1:top-6,y2:H-4,stroke:'#e6dbc0','stroke-width':.6},svg)}
  /* 鍵盤の細い帯：C4 を目立たせる */
  var mc=60;el('rect',{x:X(mc)-.5,y:top-6,width:sx+1,height:H-top+2,fill:'#9b3f24','fill-opacity':.1},svg);
  var lastG=null;
  items.forEach(function(it,i){
    var y=top+i*rh,c=cols[it.g]||BLUE,a=A.n(it.lo).midi,b=A.n(it.hi).midi;
    if(it.g!==lastG){if(i>0)el('line',{x1:6,x2:W-R,y1:y-1,y2:y-1,stroke:INK,'stroke-width':.8},svg);lastG=it.g}
    if(it.xlo||it.xhi){var xa=it.xlo?A.n(it.xlo).midi:a,xb=it.xhi?A.n(it.xhi).midi:b;
      el('rect',{x:X(xa),y:y+5,width:(xb-xa+1)*sx,height:rh-10,fill:c,'fill-opacity':.22},svg)}
    el('rect',{x:X(a),y:y+3,width:(b-a+1)*sx,height:rh-6,fill:c,'fill-opacity':.85},svg);
    el('text',{x:L-8,y:y+rh/2+4,'text-anchor':'end','font-size':12,fill:INK},svg,it.n);
    el('text',{x:X(a)+3,y:y+rh/2+3.6,'font-size':9.5,fill:'#fffdf7','font-family':'"IBM Plex Mono",monospace'},svg,A.label(it.lo));
    var tx=el('text',{x:X(b)+sx-3,y:y+rh/2+3.6,'text-anchor':'end','font-size':9.5,fill:'#fffdf7','font-family':'"IBM Plex Mono",monospace'},svg,A.label(it.hi));
    if(b-a<9)tx.setAttribute('visibility','hidden');
  });
  return svg;
};

/* ---------- 五線譜（和音の並び）。spec:{clef:'treble'|'bass'|'grand',cols:[{t,sub,notes:[ 'C4' | {n,c,l} ]}],colW} ---------- */
var G=8;
A.staff=function(host,spec){
  var clef=spec.clef||'treble',cw=spec.colW||78,cols=spec.cols,clefW=56,W=clefW+cols.length*cw+10;
  var grand=clef=='grand',tTop=44,tBot=tTop+4*G,bTop=grand?tBot+7*G:tTop,bBot=bTop+4*G;
  var H=(grand?bBot:tBot)+(spec.lowRoom||34);
  var svg=el('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':spec.alt||'譜例'},host);
  svg.style.maxWidth=Math.max(W*1.25,320)+'px';
  function lines(y0){for(var i=0;i<5;i++)el('line',{x1:6,x2:W-4,y1:y0+i*G,y2:y0+i*G,stroke:INK,'stroke-width':.9},svg)}
  var useT=clef!='bass',useB=clef!='treble';
  if(useT)lines(tTop);if(useB)lines(bTop);
  el('line',{x1:6,x2:6,y1:useT?tTop:bTop,y2:useB?bBot:tBot,stroke:INK,'stroke-width':1.2},svg);
  el('line',{x1:W-4,x2:W-4,y1:useT?tTop:bTop,y2:useB?bBot:tBot,stroke:INK,'stroke-width':1},svg);
  if(grand)el('path',{d:'M6 '+tTop+' q-9 '+((bBot-tTop)/2)+' 0 '+(bBot-tTop),fill:'none',stroke:INK,'stroke-width':1.6},svg);
  if(useT){var cg=el('g',{transform:'translate(26 '+(tBot-G)+') scale('+(G/8*1.12)+')'},svg);
    el('path',{d:'M1.5 19 C1.5 25 -7 25 -7 19.5 C-7 15 -1 15 0 20 L3 -27 C9 -33 11 -22 4 -12 C-2 -4 -9 -2 -7 5 C-5 11 4 11 6 5 C8 -1 2 -5 -2 -1 C-4 1 -3 4 0 4',fill:'none',stroke:INK,'stroke-width':2.1,'stroke-linecap':'round','stroke-linejoin':'round'},cg)}
  if(useB){var bg=el('g',{transform:'translate(18 '+bTop+') scale('+G+')'},svg);
    el('circle',{cx:.55,cy:.8,r:.5,fill:INK},bg);
    el('path',{d:'M.2 1.1 C2 .1 4 .8 4 2.2 C4 3.6 2.6 4.6 .2 5',fill:'none',stroke:INK,'stroke-width':.42,'stroke-linecap':'round'},bg);
    el('circle',{cx:5,cy:.55,r:.28,fill:INK},bg);el('circle',{cx:5,cy:1.45,r:.28,fill:INK},bg)}
  function yOf(p,staff){ /* staff: 't' or 'b' */
    return staff=='t'?tBot-(p.step-30)*G/2:bBot-(p.step-18)*G/2}
  cols.forEach(function(c,i){
    var cx=clefW+i*cw+cw/2,notes=c.notes.map(function(n){var o=typeof n=='string'?{n:n}:n;o.p=A.n(o.n);return o});
    notes.forEach(function(o){o.st=clef=='grand'?(o.p.midi>=60?'t':'b'):(clef=='bass'?'b':'t')});
    if(c.t)el('text',{x:cx,y:18,'text-anchor':'middle','font-size':15,'font-weight':600,fill:INK,'font-family':'"EB Garamond","Zen Old Mincho",serif'},svg,c.t);
    ['t','b'].forEach(function(st){
      var ns=notes.filter(function(o){return o.st==st}).sort(function(a,b){return a.p.step-b.p.step||a.p.acc-b.p.acc});
      var prevOff=false,prevStep=-99,accs=[];
      ns.forEach(function(o){
        var p=o.p,y=yOf(p,st),off=0;
        if(p.step-prevStep==1&&!prevOff){off=1}
        prevOff=!!off;prevStep=p.step;
        var x=cx+off*9.5,lo=st=='t'?30:18;
        /* 加線 */
        var s;
        if(p.step<=lo-2)for(s=lo-2;s>=p.step;s-=2){var yy=yOf({step:s},st);el('line',{x1:x-9,x2:x+9,y1:yy,y2:yy,stroke:INK,'stroke-width':1},svg)}
        if(p.step>=lo+10)for(s=lo+10;s<=p.step;s+=2){var yy2=yOf({step:s},st);el('line',{x1:x-9,x2:x+9,y1:yy2,y2:yy2,stroke:INK,'stroke-width':1},svg)}
        var col=o.c||INK;
        if(p.acc){var ax=cx-13-(accs.length%2)*0,t=el('text',{x:ax-(off?0:0),y:y+4.6,'text-anchor':'middle','font-size':14,fill:col,'font-family':'"Zen Kaku Gothic New",sans-serif'},svg,A.accStr(p.acc));accs.push(1)}
        el('ellipse',{cx:x,cy:y,rx:5.6,ry:3.9,transform:'rotate(-18 '+x+' '+y+')',fill:spec.filled?col:PAGE,stroke:col,'stroke-width':1.5},svg);
        if(o.l)el('text',{x:x+12,y:y+3.5,'font-size':9.5,fill:o.lc||RED,'font-weight':700,'font-family':'"IBM Plex Mono",monospace'},svg,o.l);
      });
    });
    var by=(grand?bBot:tBot)+(spec.lowRoom||34)-8;
    if(c.sub)el('text',{x:cx,y:c.sub2?by-12:by,'text-anchor':'middle','font-size':11,fill:MUTED},svg,c.sub);
    if(c.sub2)el('text',{x:cx,y:by,'text-anchor':'middle','font-size':10.5,fill:RED,'font-family':'"IBM Plex Mono",monospace'},svg,c.sub2);
  });
  return svg;
};

/* ---------- ピアノロール（トラックごとにオン/オフして聴ける） ----------
 spec:{beats,bpb,bpm,lo,hi,tracks:[{id,name,tb,col,on,notes:[[拍,長さ,midi]]}],cap} */
A.roll=function(host,spec){
  var box=h('div','abox',null,host),W=680,L=34,R=8,bpb=spec.bpb||4,beats=spec.beats,ps=5.2,lo=spec.lo,hi=spec.hi,H=(hi-lo+1)*ps+22;
  var sx=(W-L-R)/beats,svg=el('svg',{viewBox:'0 0 '+W+' '+H,role:'img','aria-label':spec.alt||'アレンジの図'},box);
  var Y=function(m){return 6+(hi-m)*ps};
  var m,b;
  for(m=lo;m<=hi;m++)if(m%12==0){el('line',{x1:L,x2:W-R,y1:Y(m)+ps,y2:Y(m)+ps,stroke:LINE,'stroke-width':.8},svg);
    el('text',{x:L-4,y:Y(m)+ps-.5,'text-anchor':'end','font-size':9.5,fill:MUTED,'font-family':'"IBM Plex Mono",monospace'},svg,'C'+(m/12-1))}
  for(b=0;b<=beats;b++)el('line',{x1:L+b*sx,x2:L+b*sx,y1:5,y2:H-16,stroke:b%bpb==0?INK:'#e6dbc0','stroke-width':b%bpb==0?.9:.6},svg);
  if(!spec.marks)for(b=0;b<beats;b+=bpb)el('text',{x:L+b*sx+3,y:H-5,'font-size':10,fill:MUTED,'font-family':'"IBM Plex Mono",monospace'},svg,String(b/bpb+1));
  if(spec.marks)spec.marks.forEach(function(k){el('text',{x:L+k[0]*sx+3,y:H-5,'font-size':10,fill:RED},svg,k[1])});
  var groups={};
  spec.tracks.forEach(function(t){var g=groups[t.id]=el('g',{},svg);
    t.notes.forEach(function(n){el('rect',{x:L+n[0]*sx+.5,y:Y(n[2])+.4,width:Math.max(1.5,n[1]*sx-1),height:ps-.8,rx:1,fill:t.col,'fill-opacity':.88},g)})});
  var head=el('line',{x1:0,x2:0,y1:4,y2:H-16,stroke:RED,'stroke-width':2,visibility:'hidden'},svg);
  var chips=h('div','chips',null,box);chips.setAttribute('role','group');chips.setAttribute('aria-label','パートの選択');
  function sync(){spec.tracks.forEach(function(t){groups[t.id].setAttribute('visibility',t.on?'visible':'hidden')})}
  spec.tracks.forEach(function(t){
    var c=h('button',null,null,chips);c.type='button';c.setAttribute('aria-pressed',t.on?'true':'false');
    var i=h('i',null,null,c);i.style.background=t.col;c.appendChild(document.createTextNode(t.name));
    c.addEventListener('click',function(){t.on=!t.on;c.setAttribute('aria-pressed',t.on?'true':'false');sync()})});
  sync();
  var row=h('div','row',null,box);
  function evs(){var ev=[];spec.tracks.forEach(function(t){if(t.on)t.notes.forEach(function(n){ev.push({b:n[0],d:n[1]*.97,m:n[2],t:t.tb,v:n[3]})})});return ev}
  if(spec.presets)spec.presets.forEach(function(p){var b2=h('button','play ghost',p[0],row);b2.type='button';
    b2.addEventListener('click',function(){spec.tracks.forEach(function(t){t.on=p[1].indexOf(t.id)>=0});
      chips.querySelectorAll('button').forEach(function(c,i){c.setAttribute('aria-pressed',spec.tracks[i].on?'true':'false')});sync()})});
  A.btn(row,'鳴らす',evs,spec.bpm,{make:function(){return {onTick:function(b){
    if(b==null){head.setAttribute('visibility','hidden');return}
    head.setAttribute('x1',L+b*sx);head.setAttribute('x2',L+b*sx);head.setAttribute('visibility','visible')}}}});
  if(spec.cap)h('p','cap',spec.cap,box);
  box._events=evs;
  return box;
};

/* ---------- ボイシング計算（クローズ・ドロップ2・3管）---------- */
var Q={
  maj:{d:[1,3,5],s:[0,4,7],t:''},min:{d:[1,3,5],s:[0,3,7],t:'m'},
  '6':{d:[1,3,5,6],s:[0,4,7,9],t:'6'},maj7:{d:[1,3,5,7],s:[0,4,7,11],t:'maj7'},
  '7':{d:[1,3,5,7],s:[0,4,7,10],t:'7'},m7:{d:[1,3,5,7],s:[0,3,7,10],t:'m7'},m7b5:{d:[1,3,5,7],s:[0,3,6,10],t:'m7♭5'}
};
A.Q=Q;
var DOFF={1:0,3:2,5:4,6:5,7:6,9:1};
function tones(root,q,withNine){
  var r=/^([A-G])(#|b|)$/.exec(root),l=LI[r[1]],rpc=(LET[r[1]]+(r[2]=='#'?1:r[2]=='b'?-1:0)+12)%12,out=[];
  var defs=Q[q],ds=defs.d.map(function(d,i){return [d,defs.s[i]]});
  if(withNine)ds.push([9,14]);
  ds.forEach(function(p){
    var li=(l+DOFF[p[0]])%7,pc=(rpc+p[1])%12,acc=((pc-LET[LS[li]])%12+12)%12;if(acc>6)acc-=12;
    out.push({deg:p[0],pc:pc,l:LS[li],acc:acc})});
  out.sort(function(a,b){return (a.deg-b.deg)}); /* 1,3,5,6/7,9 の順 */
  return out;
}
function mkName(t,midi){var base=LET[t.l]+t.acc,oct=Math.round((midi-base)/12)-1;return t.l+(t.acc==1?'#':t.acc==-1?'b':t.acc==2?'##':t.acc==-2?'bb':'')+oct}
/* lead: 度数, leadMidi 近辺, set: 使う度数の配列（nullなら全部）, n: 声部数 → [{n,deg,midi}] 上から */
A.closeDown=function(root,q,leadDeg,leadNear,set,n){
  var all=tones(root,q,leadDeg==9),ts=all.filter(function(t){return !set||set.indexOf(t.deg)>=0});
  if(leadDeg==9)ts=ts.filter(function(t){return t.deg!=1});
  var li=-1;ts.forEach(function(t,i){if(t.deg==leadDeg)li=i});if(li<0)return null;
  var lead=ts[li],base=Math.round((leadNear-lead.pc)/12)*12+lead.pc,out=[{t:lead,midi:base}],prev=base;
  for(var k=1;k<n;k++){var t=ts[((li-k)%ts.length+ts.length)%ts.length];
    var m=prev-((((prev-t.pc)%12)+12)%12||12);out.push({t:t,midi:m});prev=m}
  return out.map(function(o){return {n:mkName(o.t,o.midi),deg:o.t.deg,midi:o.midi}});
};
A.drop2=function(v){
  if(v.length<3)return v;var c=v.slice(),d=c[1];
  var nm=d.n.replace(/-?\d$/,''),m=d.midi-12,oct=+/(-?\d)$/.exec(d.n)[1]-1;
  c[1]={n:nm+oct,deg:d.deg,midi:m};
  return c.sort(function(a,b){return b.midi-a.midi});
};
A.chordName=function(root,q){return root.replace('b','♭').replace('#','♯')+Q[q].t};
A.degName=function(d){return {1:'R',3:'3',5:'5',6:'6',7:'7',9:'9'}[d]};
A.nearest=function(midi,deg){return midi};
A.toEv=function(voices,b,d,tb,parts){return voices.map(function(v,i){return {b:b,d:d,m:v.midi,t:tb}})};

/* ボイシング計算ウィジェット。o.kind: 'bb'（4声クローズ・ドロップ2）／'pops'（3管・4管） */
A.voicer=function(host,o){
  var box=h('div','abox',null,host),sel=h('div','sel',null,box);
  function mk(label,opts,val){var l=h('label',null,label+' ',sel),s=h('select',null,null,l);
    opts.forEach(function(p){var op=h('option',null,p[1],s);op.value=p[0]});s.value=val;return s}
  var roots=[['C','C'],['F','F'],['Bb','B♭'],['Eb','E♭'],['Ab','A♭'],['G','G'],['D','D'],['A','A']];
  var qs=o.kind=='bb'?[['maj7','maj7'],['6','6'],['7','7'],['m7','m7'],['m7b5','m7♭5']]:[['maj','メジャー（三和音）'],['min','マイナー（三和音）'],['7','7'],['m7','m7'],['maj7','maj7']];
  var sr=mk('コード',roots,'C'),sq=mk('種類',qs,o.kind=='bb'?'7':'maj'),sl=mk('トップ（リード）',[['3','3rd（長3度/短3度）'],['5','5th'],['7','7th/6th'],['1','ルート'],['9','9th']],'3'),
      st=mk('音色',[['brass','ブラス'],['sax','サックス'],['horn','ホルン'],['str','ストリングス']],o.kind=='bb'?'sax':'brass');
  var out=h('div',null,null,box),row=h('div','row',null,box),cap=h('p','cap',null,box);
  var state={cols:[]};
  function lead(){var d=+sl.value,q=sq.value,defs=Q[q].d;
    if(d==7)d=defs.indexOf(7)>=0?7:(defs.indexOf(6)>=0?6:defs[defs.length-1]);return d}
  function rebuild(){
    var root=sr.value,q=sq.value,d=+sl.value,real=lead(),near=o.near||71,notes='';
    sl.querySelector('option[value="7"]').textContent=Q[q].d.indexOf(7)>=0?'7th':(Q[q].d.indexOf(6)>=0?'6th':'5th');
    sl.querySelector('option[value="3"]').textContent=q=='min'||q=='m7'||q=='m7b5'?'短3度':'長3度';
    var is3=Q[q].d.length==3,defs=Q[q].d,deg7=defs.indexOf(7)>=0?7:(defs.indexOf(6)>=0?6:null);
    var cols=[],msg=[];
    if(d==9&&q=='m7b5'){out.innerHTML='';msg.push('m7♭5の9度（♭9）はここでは扱いません。')}
    else if(o.kind=='bb'){
      var v=A.closeDown(root,q,real,near,null,4);
      if(!v){out.innerHTML='';cap.textContent='この組み合わせはありません。';return}
      cols=[{t:'4声クローズ',v:v,l:['A1/Tp1','A2/Tp2','T1/Tp3','T2/Tp4']},{t:'ドロップ2',v:A.drop2(v),l:['A1/Tp1','A2/Tp2','T1/Tp3','T2/Tp4']}];
      /* ドロップ2の割り当てでは、2番目が1オクターブ下がり最下声になる */
      msg.push('サックス5本なら、バリトンはリードの1オクターブ下の同じ音（'+cols[0].v[0].n.replace(/[-\d]/g,'').replace('b','♭').replace('#','♯')+'）を重ねます。');
    }else{
      var set3=null;
      if(!is3){var dd=real;
        if(dd==9)set3=[3,deg7,9];
        else if(dd==1||dd==5)set3=[1,3,5,deg7].filter(function(x){return x==3||x==deg7||x==dd});
        else if(dd==3)set3=[1,3,deg7];else set3=[3,5,deg7]}
      var v3=A.closeDown(root,q,real,near,set3,3),v4=A.closeDown(root,q,real,near,null,4);
      if(!v3||!v4){out.innerHTML='';cap.textContent='この組み合わせはありません。';return}
      cols=[{t:'3管（3声）',v:v3},{t:'4管（4声）',v:v4}];
    }
    var spec={clef:'treble',colW:o.kind=='bb'?150:120,cols:cols.map(function(c){return {t:c.t,notes:c.v.map(function(x,i){return {n:x.n,c:i==0?RED:INK}}),sub2:c.v.map(function(x){return A.degName(x.deg)}).join(' '),sub:c.v.map(function(x){return x.n.replace(/[-\d]/g,'').replace('b','♭').replace('#','♯')}).join(' ')}}),lowRoom:44,alt:'ボイシングの譜例（実音）'};
    out.innerHTML='';var r2=h('div',null,null,out);A.staff(r2,spec);
    state.cols=cols;
    cap.innerHTML='赤＝リード。下段の記号は上から順の、和音の中での役割（R=ルート、3・5・7・6・9）。すべて<b>実音（コンサートピッチ）</b>。'+(msg.length?' '+msg.join(' '):'');
    row.innerHTML='';
    cols.forEach(function(c){A.btn(row,c.t,function(){return c.v.map(function(x){return {b:0,d:2.2,m:x.midi,t:st.value}})},80,{ghost:true})});
  }
  [sr,sq,sl,st].forEach(function(s){s.addEventListener('change',function(){A.stopAll();rebuild()})});
  rebuild();
  return box;
};
})();
