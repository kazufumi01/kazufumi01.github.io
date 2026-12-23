/* 資料20・21（和声・対位法）：譜面の描画と、声部ごとに選んで鳴らせる再生。外部ライブラリなし。
   PW.score(host, spec) で、host の中に譜面（SVG）と操作ボタンを作る。
   spec = {
     staves:[{clef:'treble'|'bass'|'alto', voices:[声部番号,...]}, ...],   // 譜表（上から順）。1譜表に2声部まで
     voices:[{n:'S', col:'#...', notes:[[音名, 長さ(4分音符=1), {tie, tag, hl}], ...]}, ...],
     bpb:4,            // 1小節の拍数（4分音符単位）
     time:[4,4],       // 拍子記号（省略可）
     chords:[{t, txt, rn}],   // 時刻 t（4分音符単位）に出すコード名（上）・ローマ数字（下）
     ivl:[上の声部, 下の声部], // 2声の音程（度数）を各音の下に表示（不協和は赤）
     trace:true,       // 各声部の動きを細い線でつなぐ
     bpm:72, beatW:24, perRow:[3,4], gap:44,
     alt:'図の説明', cap:'キャプション', play:true, chips:true
   } */
(function(){
'use strict';
var NS='http://www.w3.org/2000/svg';
var INK='#2a241d',RED='#9b3f24',BLUE='#2c4a6e',MUTED='#6f6455',LINE='#c9b994';
var VCOL=['#9b3f24','#a8700f','#2c4a6e','#3f6b4a'];
var PW=window.PW={};
function el(n,a,p,txt){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);if(txt!=null)e.textContent=txt;return e}
var LET={C:0,D:2,E:4,F:5,G:7,A:9,B:11},LI={C:0,D:1,E:2,F:3,G:4,A:5,B:6};
PW.note=function(s){
  var m=/^([A-G])([#b♯♭]?)(-?\d)$/.exec(s);if(!m)throw new Error('bad note '+s);
  var acc=(m[2]=='#'||m[2]=='♯')?1:(m[2]=='b'||m[2]=='♭')?-1:0,oct=+m[3];
  return {l:m[1],acc:acc,oct:oct,midi:12*(oct+1)+LET[m[1]]+acc,step:oct*7+LI[m[1]]};
};
var BOT={treble:30,bass:18,alto:24}; /* 下第1線の diatonic step（E4, G2, F3） */
PW.hz=function(m){return 440*Math.pow(2,(m-69)/12)};

/* ---------- 音（Web Audio）。出力は平均RMS −18 dBFS 以下・ピーク −6 dBFS 以下 ---------- */
var BUS=0.10;
PW.BUS=BUS;
PW.tone=function(ctx,dest,t,dur,midi,vi,art,gain){
  var f=PW.hz(midi),g=ctx.createGain(),lp=ctx.createBiquadFilter();
  lp.type='lowpass';lp.frequency.value=Math.min(5500,f*(art=='sord'?2.2:art=='pont'?9:art=='pizz'?7:5));lp.Q.value=0.3;
  var o1=ctx.createOscillator(),o2=ctx.createOscillator(),g2=ctx.createGain();
  o1.type=art=='pont'?'sawtooth':'triangle';o1.frequency.value=f;o2.type='sine';o2.frequency.value=f*2;g2.gain.value=0.22;
  o1.connect(lp);o2.connect(g2);g2.connect(lp);
  var pk=(art=='pont'?0.3:0.5)*(gain||1),end=t+Math.max(dur,0.1);
  if(art=='trem'){var tg=ctx.createGain(),lfo=ctx.createOscillator(),lg=ctx.createGain();tg.gain.value=0.55;lg.gain.value=0.45;lfo.frequency.value=11;lfo.connect(lg);lg.connect(tg.gain);lfo.start(t);lfo.stop(end+0.5);lp.connect(tg);tg.connect(g)}
  else lp.connect(g);
  g.connect(dest);
  g.gain.setValueAtTime(0,t);
  if(art=='pizz'){
    g.gain.linearRampToValueAtTime(pk*1.1,t+0.006);g.gain.setTargetAtTime(0,t+0.006,0.16);end=t+1.2;
  }else{
    g.gain.linearRampToValueAtTime(pk,t+0.035);
    g.gain.setTargetAtTime(pk*0.78,t+0.035,0.5);
    g.gain.setTargetAtTime(0,end-0.02,0.07);
  }
  o1.start(t);o2.start(t);o1.stop(end+0.5);o2.stop(end+0.5);
};
PW.bus=function(ctx){
  var bus=ctx.createGain();bus.gain.value=BUS;
  var lim=ctx.createDynamicsCompressor();
  lim.threshold.value=-10;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=0.002;lim.release.value=0.1;
  bus.connect(lim);lim.connect(ctx.destination);
  return bus;
};
var AC=null,cur=null;
PW.stopAll=function(){if(cur){var c=cur;cur=null;c.stop()}};
/* events:[{t,d,m,v}]（t・d は4分音符単位） */
PW.play=function(events,bpm,opts){
  opts=opts||{};PW.stopAll();
  var Ctor=window.AudioContext||window.webkitAudioContext;if(!Ctor)return null;
  if(!AC)AC=new Ctor();
  if(AC.state==='suspended')AC.resume();
  var ctx=AC,bus=PW.bus(ctx),t0=ctx.currentTime+0.06,spb=60/bpm,total=0,raf=0,done=false;
  events.forEach(function(e){total=Math.max(total,e.t+e.d);PW.tone(ctx,bus,t0+e.t*spb,e.d*spb,e.m,e.v,e.a,e.g)});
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
    if(b>=total+0.5){h.stop();return}
    if(opts.onTick)opts.onTick(Math.max(0,Math.min(b,total)));
    raf=requestAnimationFrame(tick);
  })();
  return h;
};

/* ---------- 音符の整理 ---------- */
function prep(spec){
  spec.bpb=spec.bpb||4;
  var total=0;
  spec.voices.forEach(function(v,vi){
    var t=0;v.col=v.col||VCOL[vi%4];
    v.list=v.notes.map(function(n){
      var o=n[2]||{},it={t:t,d:n[1],o:o,rest:n[0]=='r',v:vi};
      if(!it.rest){var p=PW.note(n[0]);for(var k in p)it[k]=p[k]}
      t+=n[1];return it});
    v.list.forEach(function(it,i){if(it.o.tie&&v.list[i+1])v.list[i+1].tied=true});
    total=Math.max(total,t);v.end=t;
  });
  spec.total=total;spec.nbars=Math.ceil(total/spec.bpb-1e-9);
}
function eventsOf(spec,mask){
  var ev=[];
  spec.voices.forEach(function(v,vi){
    if(mask&&!mask[vi])return;
    var L=v.list;
    for(var i=0;i<L.length;i++){
      var n=L[i];if(n.rest||n.tied)continue;
      var d=n.d,j=i;
      while(L[j].o.tie&&L[j+1]&&!L[j+1].rest&&L[j+1].midi==n.midi){j++;d+=L[j].d}
      ev.push({t:n.t,d:d*0.98,m:n.midi,v:vi,a:n.o.art||v.art,g:spec.gain});
    }
  });
  return ev;
}
PW.events=eventsOf;
function sounding(v,t){var r=null;v.list.forEach(function(n){if(!n.rest&&n.t<=t+1e-9&&t<n.t+n.d-1e-9)r=n});return r}

/* ---------- 譜面 ---------- */
PW.score=function(host,spec){
  prep(spec);
  var G=8,HW=5.2,S={spec:spec},mask=spec.voices.map(function(){return true});
  host.classList.add('pw');
  var wrap=document.createElement('div');host.appendChild(wrap);
  var ctl=document.createElement('div');ctl.className='pwctl';host.appendChild(ctl);
  if(spec.cap){var cp=document.createElement('p');cp.className='cap';cp.textContent=spec.cap;host.appendChild(cp)}
  var geo=null,cursor=null,lastPR=0;
  function perRow(){var p=spec.perRow||[3,4];return window.innerWidth<640?p[0]:p[1]}
  function draw(){
    var pr=Math.min(perRow(),spec.nbars),rows=Math.ceil(spec.nbars/pr),bw=spec.beatW||24,padL=14,padR=10,
        clefW=(spec.time?74:52),barW=bw*spec.bpb+padL+padR,W=clefW+pr*barW+8,
        ns=spec.staves.length,gap=spec.gap||44,topM=(spec.chords&&spec.chords.some(function(c){return c.txt}))?26:12,
        botM=((spec.chords&&spec.chords.some(function(c){return c.rn}))||spec.ivl)?(spec.ivl?34:46):12,
        stH=4*G,sysH=topM+ns*stH+(ns-1)*gap+botM+14;
    lastPR=pr;
    wrap.innerHTML='';
    var svg=el('svg',{viewBox:'-10 0 '+(W+10)+' '+(rows*sysH),role:'img','aria-label':spec.alt||'譜例'},wrap);
    svg.style.maxWidth=Math.round((W+10)*(spec.maxScale||1.45))+'px';
    geo={bars:[],rows:rows,sysH:sysH,topM:topM,stH:stH,gap:gap,pr:pr,barW:barW,clefW:clefW,bw:bw,padL:padL,svg:svg,W:W};
    var traceG=el('g',{},svg),noteG=el('g',{},svg);
    var rowTop=function(r,s){return r*sysH+topM+s*(stH+gap)};
    var stepY=function(r,s,step){var cl=spec.staves[s].clef;return rowTop(r,s)+4*G-(step-BOT[cl])*G/2};
    var xOf=function(t){var b=Math.min(Math.floor(t/spec.bpb+1e-9),spec.nbars-1),r=Math.floor(b/pr),k=b%pr;
      return {x:clefW+k*barW+padL+(t-b*spec.bpb)*bw+HW+1,r:r,b:b}};
    S.xOf=xOf;
    /* 五線・縦線・音部記号 */
    for(var r=0;r<rows;r++){
      var nb=Math.min(pr,spec.nbars-r*pr),xr=clefW+nb*barW;
      for(var s=0;s<ns;s++){
        var yT=rowTop(r,s);
        for(var i=0;i<5;i++)el('line',{x1:6,x2:xr,y1:yT+i*G,y2:yT+i*G,stroke:INK,'stroke-width':.9},svg);
        el('line',{x1:6,x2:6,y1:yT,y2:yT+4*G,stroke:INK,'stroke-width':1.2},svg);
        clef(svg,spec.staves[s].clef,yT,G);
        if(spec.time&&r==0){
          el('text',{x:clefW-14,y:yT+2*G-1,'font-size':16,'font-weight':700,'text-anchor':'middle',fill:INK,'font-family':'Georgia,serif'},svg,spec.time[0]);
          el('text',{x:clefW-14,y:yT+4*G-1,'font-size':16,'font-weight':700,'text-anchor':'middle',fill:INK,'font-family':'Georgia,serif'},svg,spec.time[1]);
        }
      }
      if(ns>1){var yA=rowTop(r,0),yB=rowTop(r,ns-1)+4*G;
        el('line',{x1:6,x2:6,y1:yA,y2:yB,stroke:INK,'stroke-width':1.2},svg);
        if(ns==2&&spec.brace!==false){el('path',{d:'M5 '+yA+' C-2 '+(yA+(yB-yA)*.25)+' -2 '+(yA+(yB-yA)*.4)+' -6 '+((yA+yB)/2)+' C-2 '+(yA+(yB-yA)*.6)+' -2 '+(yA+(yB-yA)*.75)+' 5 '+yB,fill:'none',stroke:INK,'stroke-width':1.3},svg)}}
      for(var k=0;k<nb;k++){
        var bi=r*pr+k,x=clefW+(k+1)*barW,last=bi==spec.nbars-1;
        for(var s2=0;s2<ns;s2++){var y0=rowTop(r,s2);
          if(last){el('line',{x1:x-4,x2:x-4,y1:y0,y2:y0+4*G,stroke:INK,'stroke-width':1},svg);el('line',{x1:x,x2:x,y1:y0,y2:y0+4*G,stroke:INK,'stroke-width':3},svg)}
          else el('line',{x1:x,x2:x,y1:y0,y2:y0+4*G,stroke:INK,'stroke-width':1},svg)}
        if(ns>1&&!last){/* 小節線は全譜表をまたがない（見やすさ優先） */}
        else if(ns>1&&last){}
      }
    }
    /* 譜表ごとの音符 */
    var heads=[];
    spec.staves.forEach(function(st,s){
      st.voices.forEach(function(vi){spec.voices[vi].list.forEach(function(n){if(n.rest&&n.d==2){var p=xOf(n.t),y=rowTop(p.r,s)+2*G;el('rect',{x:p.x-5,y:y-4,width:11,height:4,fill:INK},noteG)}if(n.rest&&n.d==4){var p4=xOf(n.t),y4=rowTop(p4.r,s)+G;el('rect',{x:p4.x-5,y:y4,width:11,height:4,fill:INK},noteG)}})});
      var acc={};
      var onStaff=st.voices.map(function(vi){return spec.voices[vi]});
      var items=[];
      onStaff.forEach(function(v,vk){v.list.forEach(function(n){if(!n.rest)items.push({n:n,v:v,vk:vk,vi:st.voices[vk]})})});
      items.sort(function(a,b){return a.n.t-b.n.t||a.vk-b.vk});
      var lastBar=-1;
      items.forEach(function(it){
        var n=it.n,p=xOf(n.t),r=p.r;
        if(p.b!=lastBar){acc={};lastBar=p.b}
        var x=p.x,y=stepY(r,s,n.step);
        var up=onStaff.length>1?it.vk==0:(n.step-BOT[st.clef])<4;
        /* 2度でぶつかるときは上の声部を右へずらす */
        if(onStaff.length>1){onStaff.forEach(function(v2,k2){if(k2==it.vk)return;var o=sounding(v2,n.t);
          if(o&&Math.abs(o.step-n.step)==1&&it.vk==0&&n.step>o.step)x+=HW*1.7;
          if(o&&Math.abs(o.step-n.step)==1&&it.vk==1&&n.step>o.step)x+=HW*1.7})}
        /* 加線 */
        var topS=BOT[st.clef]+8,botS=BOT[st.clef];
        for(var ls=topS+2;ls<=n.step;ls+=2)el('line',{x1:x-HW-3,x2:x+HW+3,y1:stepY(r,s,ls),y2:stepY(r,s,ls),stroke:INK,'stroke-width':1},noteG);
        for(var lb=botS-2;lb>=n.step;lb-=2)el('line',{x1:x-HW-3,x2:x+HW+3,y1:stepY(r,s,lb),y2:stepY(r,s,lb),stroke:INK,'stroke-width':1},noteG);
        /* 臨時記号 */
        var cs=n.step,have=acc[cs]||0;
        if(n.acc!==have){acc[cs]=n.acc;
          var sym=n.acc>0?'♯':n.acc<0?'♭':'♮';
          el('text',{x:x-HW-4,y:y+4.5,'font-size':15,'text-anchor':'end',fill:INK,'font-family':'"Segoe UI Symbol","Apple Symbols","Noto Sans Symbols2",serif'},noteG,sym)}
        var col=n.o.col||(spec.color===false?INK:it.v.col);
        var hl=n.o.hl;
        var g=el('g',{},noteG);
        if(n.d>=4){el('ellipse',{cx:x,cy:y,rx:HW+1.3,ry:G*0.5,fill:'none',stroke:col,'stroke-width':2.1},g)}
        else{
          var open=n.d>=2;
          el('ellipse',{cx:x,cy:y,rx:HW,ry:G*0.5,transform:'rotate(-20 '+x+' '+y+')',fill:open?'#f6f0e1':col,stroke:col,'stroke-width':open?1.9:1.2},g);
          var sx=up?x+HW-0.7:x-HW+0.7,ey=up?y-3.4*G:y+3.4*G;
          if(up&&y-3.4*G>stepY(r,s,BOT[st.clef]+8)+0)ey=Math.min(ey,stepY(r,s,BOT[st.clef]+4));
          if(!up&&y+3.4*G<stepY(r,s,BOT[st.clef]+4))ey=Math.max(ey,stepY(r,s,BOT[st.clef]+4));
          el('line',{x1:sx,x2:sx,y1:y,y2:ey,stroke:col,'stroke-width':1.3},g);
        }
        if(hl){el('circle',{cx:x,cy:y,r:HW+4,fill:'none',stroke:RED,'stroke-width':1.2,'stroke-dasharray':'2.5 2'},g)}
        if(n.o.tag){el('text',{x:x,y:up?y+G*2.1+4:y-G*2.1,'font-size':10.5,'text-anchor':'middle',fill:RED,'font-family':'"IBM Plex Mono",monospace'},g,n.o.tag)}
        heads.push({n:n,x:x,y:y,r:r,s:s,vi:it.vi,up:up,col:col});
        n._h={x:x,y:y,r:r,s:s,up:up};
      });
    });
    /* タイ */
    spec.voices.forEach(function(v){v.list.forEach(function(n,i){
      if(!n.o.tie||!v.list[i+1]||!n._h||!v.list[i+1]._h)return;
      var a=n._h,b=v.list[i+1]._h,dy=a.up?7:-7;
      if(a.r==b.r){var mx=(a.x+b.x)/2;
        el('path',{d:'M'+(a.x+2)+' '+(a.y+dy)+' Q'+mx+' '+(a.y+dy*2.1)+' '+(b.x-2)+' '+(b.y+dy),fill:'none',stroke:v.col,'stroke-width':1.3},noteG)}
      else{
        el('path',{d:'M'+(a.x+2)+' '+(a.y+dy)+' q14 '+(dy*0.7)+' 22 '+(dy*0.2),fill:'none',stroke:v.col,'stroke-width':1.3},noteG);
        el('path',{d:'M'+(geo.clefW+2)+' '+(b.y+dy*0.2)+' q8 '+(dy*0.5)+' '+(b.x-geo.clefW-4)+' '+dy,fill:'none',stroke:v.col,'stroke-width':1.3},noteG)}
    })});
    /* 声部のつながりの線 */
    if(spec.trace){
      spec.voices.forEach(function(v){
        var L=v.list.filter(function(n){return !n.rest&&n._h&&!n.tied});
        for(var i=0;i+1<L.length;i++){var a=L[i]._h,b=L[i+1]._h;
          if(a.r!=b.r||a.s!=b.s)continue;
          el('line',{x1:a.x,y1:a.y,x2:b.x,y2:b.y,stroke:v.col,'stroke-width':1.6,'stroke-opacity':.38,'stroke-dasharray':spec.trace=='dash'?'4 3':null},traceG)}
      });
    }
    /* コード名・ローマ数字 */
    (spec.chords||[]).forEach(function(c){
      var p=xOf(c.t),yTop=rowTop(p.r,0),yBot=rowTop(p.r,ns-1)+4*G;
      if(c.txt)el('text',{x:p.x-HW,y:yTop-10,'font-size':16,'font-weight':600,fill:INK,'font-family':'"EB Garamond","Zen Old Mincho",serif'},svg,c.txt);
      if(c.rn)el('text',{x:p.x-HW,y:yBot+36,'font-size':12,fill:MUTED,'font-family':'"IBM Plex Mono",monospace'},svg,c.rn);
    });
    /* 音程（度数） */
    if(spec.ivl){
      var vu=spec.voices[spec.ivl[0]],vl=spec.voices[spec.ivl[1]];
      vu.list.forEach(function(n){
        if(n.rest)return;var o=sounding(vl,n.t);if(!o)return;
        var iv=n.midi-o.midi,sd=n.step-o.step+1,dis=[1,2,5,6,10,11].indexOf(((iv%12)+12)%12)>=0;
        var p=xOf(n.t),yBot=rowTop(p.r,ns-1)+4*G;
        el('text',{x:p.x,y:yBot+(spec.ivlDy||26),'font-size':12.5,'text-anchor':'middle',fill:dis?RED:BLUE,'font-weight':dis?700:500,'font-family':'"IBM Plex Mono",monospace'},svg,String(sd));
      });
    }
    /* 再生位置 */
    cursor=el('rect',{x:0,y:0,width:2,height:10,fill:RED,'fill-opacity':0,rx:1},svg);
  }
  function clef(svg,type,yT,G){
    var g=el('g',{fill:'none',stroke:INK,'stroke-linecap':'round','stroke-linejoin':'round'},svg);
    if(type=='treble'){
      var c=el('g',{transform:'translate(25 '+(yT+3*G)+') scale('+(G/8*1.12)+')'},g);
      el('path',{d:'M1.5 19 C1.5 25 -7 25 -7 19.5 C-7 15 -1 15 0 20 L3 -27 C9 -33 11 -22 4 -12 C-2 -4 -9 -2 -7 5 C-5 11 4 11 6 5 C8 -1 2 -5 -2 -1 C-4 1 -3 4 0 4','stroke-width':2.1},c);
    }else if(type=='bass'){
      var x=14,y=yT+G;
      el('circle',{cx:x,cy:y,r:G*0.42,fill:INK,stroke:'none'},g);
      el('path',{d:'M'+(x-G*0.3)+' '+(y-G*0.2)+' C'+(x+G*0.9)+' '+(y-G*1.5)+' '+(x+G*3)+' '+(y-G*0.6)+' '+(x+G*2.6)+' '+(y+G*1.1)+' C'+(x+G*2.2)+' '+(y+G*2.5)+' '+(x+G*1)+' '+(y+G*3.4)+' '+(x-G*1.1)+' '+(y+G*4.2),'stroke-width':2.3},g);
      el('circle',{cx:x+G*3.5,cy:y-G*0.5,r:G*0.24,fill:INK,stroke:'none'},g);
      el('circle',{cx:x+G*3.5,cy:y+G*0.5,r:G*0.24,fill:INK,stroke:'none'},g);
    }else{
      var x0=11,ym=yT+2*G;
      el('line',{x1:x0,x2:x0,y1:yT,y2:yT+4*G,'stroke-width':3.4},g);
      el('line',{x1:x0+5,x2:x0+5,y1:yT,y2:yT+4*G,'stroke-width':1},g);
      el('path',{d:'M'+(x0+6.5)+' '+ym+' C'+(x0+8)+' '+(ym-G*0.3)+' '+(x0+8.5)+' '+(yT+G*0.2)+' '+(x0+13)+' '+(yT+G*0.4)+' C'+(x0+19)+' '+(yT+G*0.6)+' '+(x0+19)+' '+(yT+G*1.7)+' '+(x0+13)+' '+(ym-G*0.15)+' L'+(x0+10)+' '+(ym-G*0.1),'stroke-width':1.8},g);
      el('path',{d:'M'+(x0+6.5)+' '+ym+' C'+(x0+8)+' '+(ym+G*0.3)+' '+(x0+8.5)+' '+(yT+G*3.8)+' '+(x0+13)+' '+(yT+G*3.6)+' C'+(x0+19)+' '+(yT+G*3.4)+' '+(x0+19)+' '+(yT+G*2.3)+' '+(x0+13)+' '+(ym+G*0.15)+' L'+(x0+10)+' '+(ym+G*0.1),'stroke-width':1.8},g);
    }
  }
  draw();
  var rz=null;
  window.addEventListener('resize',function(){clearTimeout(rz);rz=setTimeout(function(){if(perRow()!=lastPR&&Math.min(perRow(),spec.nbars)!=lastPR)draw()},120)});
  /* 操作 */
  if(spec.play!==false){
    var b=document.createElement('button');b.type='button';b.className='play';b.textContent='▶ 聴く';b.setAttribute('aria-pressed','false');
    ctl.appendChild(b);
    b.addEventListener('click',function(){
      if(b.getAttribute('aria-pressed')==='true'){PW.stopAll();return}
      var ev=eventsOf(spec,mask);if(!ev.length)return;
      var h=PW.play(ev,spec.bpm||72,{
        onTick:function(t){
          if(t==null){cursor.setAttribute('fill-opacity',0);return}
          var p=S.xOf(Math.min(t,spec.total-0.01)),y0=p.r*geo.sysH+geo.topM-4;
          cursor.setAttribute('x',p.x-HW-3);cursor.setAttribute('y',y0);cursor.setAttribute('height',spec.staves.length*geo.stH+(spec.staves.length-1)*geo.gap+8);cursor.setAttribute('fill-opacity',.45)},
        onEnd:function(){b.setAttribute('aria-pressed','false');b.textContent='▶ 聴く'}});
      if(h){b.setAttribute('aria-pressed','true');b.textContent='■ 停止'}
    });
    if(spec.chips!==false&&spec.voices.length>1){
      var lab=document.createElement('span');lab.className='pwlab';lab.textContent='鳴らす声部：';ctl.appendChild(lab);
      spec.voices.forEach(function(v,vi){
        var c=document.createElement('button');c.type='button';c.className='chip';c.setAttribute('aria-pressed','true');
        c.innerHTML='<i></i>';c.firstChild.style.background=v.col;c.appendChild(document.createTextNode(v.n));
        c.addEventListener('click',function(){
          var on=c.getAttribute('aria-pressed')!=='true';
          if(!on&&mask.filter(Boolean).length==1)return;
          mask[vi]=on;c.setAttribute('aria-pressed',on)});
        ctl.appendChild(c)});
      var all=document.createElement('button');all.type='button';all.className='chip all';all.textContent='全部';
      all.addEventListener('click',function(){mask=mask.map(function(){return true});ctl.querySelectorAll('.chip[aria-pressed]').forEach(function(c){c.setAttribute('aria-pressed','true')})});
      ctl.appendChild(all);
    }
  }
  S.mask=mask;S.draw=draw;
  PW.scores=PW.scores||[];PW.scores.push(S);
  return S;
};
})();
