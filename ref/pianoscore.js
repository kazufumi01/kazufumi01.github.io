/* 資料22：大譜表（ピアノ譜）の描画と再生。外部ライブラリなし。
   PS.score(host, spec)
   spec = { bpb:4, bpm:80, perRow:[2,4], alt:'', cap:'', ped:true,
            bars:[ { c:[{b:0,n:'C'}],            // コード記号（拍位置b）
                     rh:[ voice, voice2? ],       // 右手（高音部）。voice = [ [音|[音,音]|'r', 拍, {tie:true}] ,... ]
                     lh:[ voice, voice2? ],       // 左手（低音部）
                     ped:[[0,4]],                 // ペダルを踏む区間（拍）
                     lab:'小節の下の注記' } ] }
   音名は 'C4' 'F#3' 'Bb2' 形式（C4＝中央のド＝MIDI 60）。 */
(function(){
'use strict';
var NS='http://www.w3.org/2000/svg';
var PS=window.PS={all:[]};
var INK='#2a241d',BLUE='#2c4a6e',RED='#9b3f24',MUTED='#6f6455',PAGE='#f6f0e1';
function el(n,a,p,t){var e=document.createElementNS(NS,n);for(var k in a)e.setAttribute(k,a[k]);if(p)p.appendChild(e);if(t!=null)e.textContent=t;return e}
var LET={C:0,D:2,E:4,F:5,G:7,A:9,B:11},LI={C:0,D:1,E:2,F:3,G:4,A:5,B:6};
PS.note=function(s){
  var m=/^([A-G])([#b]?)(-?\d)$/.exec(s);if(!m)throw new Error('bad note '+s);
  var acc=m[2]=='#'?1:m[2]=='b'?-1:0,oct=+m[3];
  return {l:m[1],acc:acc,oct:oct,midi:12*(oct+1)+LET[m[1]]+acc,step:oct*7+LI[m[1]]};
};
PS.hz=function(m){return 440*Math.pow(2,(m-69)/12)};
PS.nameOf=function(midi){var n=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];return n[midi%12]+(Math.floor(midi/12)-1)};

/* ---------- 音（Web Audio）。平均RMS −18 dBFS 以下・ピーク −6 dBFS 以下 ---------- */
PS.MASTER=0.05;
var AC=null,cur=null;
function voice(ctx,dest,t,dur,midi,vel){
  var f=PS.hz(midi),g=ctx.createGain(),lp=ctx.createBiquadFilter();
  var tau=Math.max(0.5,Math.min(2.2,2.6-midi/40));
  lp.type='lowpass';lp.frequency.value=Math.min(6500,f*5+500);lp.Q.value=0.3;
  var o1=ctx.createOscillator(),o2=ctx.createOscillator(),g2=ctx.createGain();
  o1.type='triangle';o1.frequency.value=f;o2.type='sine';o2.frequency.value=f*2;g2.gain.value=0.3;
  o1.connect(lp);o2.connect(g2);g2.connect(lp);lp.connect(g);g.connect(dest);
  var pk=vel;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(pk,t+0.006);
  g.gain.setTargetAtTime(pk*0.3,t+0.006,tau);
  var end=t+Math.max(dur,0.1);
  g.gain.setTargetAtTime(0,end,0.07);
  o1.start(t);o2.start(t);o1.stop(end+0.5);o2.stop(end+0.5);
}
PS.buildBus=function(ctx,dest){
  var bus=ctx.createGain();bus.gain.value=PS.MASTER;
  var lim=ctx.createDynamicsCompressor();
  lim.threshold.value=-9;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=0.002;lim.release.value=0.1;
  bus.connect(lim);lim.connect(dest);return bus;
};
PS.schedule=function(ctx,bus,events,bpm,t0){
  var spb=60/bpm;
  events.forEach(function(e){voice(ctx,bus,t0+e.b*spb,e.d*spb,e.m,e.v||0.6)});
};
PS.stopAll=function(){if(cur){var c=cur;cur=null;c.stop()}};
PS.play=function(events,bpm,opts){
  opts=opts||{};PS.stopAll();
  var C=window.AudioContext||window.webkitAudioContext;if(!C)return null;
  if(!AC)AC=new C();if(AC.state==='suspended')AC.resume();
  var ctx=AC,bus=PS.buildBus(ctx,ctx.destination),t0=ctx.currentTime+0.06,spb=60/bpm,total=0,raf=0,done=false;
  events.forEach(function(e){total=Math.max(total,e.b+e.d)});
  PS.schedule(ctx,bus,events,bpm,t0);
  var h={stop:function(){
    if(done)return;done=true;cancelAnimationFrame(raf);
    try{bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.setTargetAtTime(0,ctx.currentTime,0.03)}catch(e){}
    setTimeout(function(){try{bus.disconnect()}catch(e){}},500);
    if(opts.onTick)opts.onTick(null);if(opts.onEnd)opts.onEnd();if(cur===h)cur=null;}};
  cur=h;
  (function tick(){
    if(done)return;var b=(ctx.currentTime-t0)/spb;
    if(b>=total+0.8){h.stop();return}
    if(opts.onTick)opts.onTick(Math.max(0,Math.min(b,total)));
    raf=requestAnimationFrame(tick);
  })();
  return h;
};
function btn(host,label,getEv,bpm,onTick){
  var b=document.createElement('button');b.type='button';b.className='play';b.textContent='▶ '+label;b.setAttribute('aria-pressed','false');
  b.addEventListener('click',function(){
    if(b.getAttribute('aria-pressed')==='true'){PS.stopAll();return}
    var h=PS.play(getEv(),bpm,{onTick:onTick,onEnd:function(){b.setAttribute('aria-pressed','false');b.textContent='▶ '+label}});
    if(h){b.setAttribute('aria-pressed','true');b.textContent='■ 停止'}
  });
  host.appendChild(b);return b;
}
PS.btn=btn;

/* ---------- 譜面 ---------- */
var G=9,BW=40;
PS.score=function(host,spec){
  var S={spec:spec,host:host,notes:[]};
  spec.bpb=spec.bpb||4;spec.bpm=spec.bpm||80;
  host.classList.add('staffbox');
  S.wrap=document.createElement('div');host.appendChild(S.wrap);
  S.controls=document.createElement('div');S.controls.className='row';host.appendChild(S.controls);
  if(spec.cap){var cp=document.createElement('p');cp.className='cap';cp.textContent=spec.cap;host.appendChild(cp)}
  /* 音符リストを作る */
  spec.bars.forEach(function(bar,bi){
    ['rh','lh'].forEach(function(hand){
      var vs=bar[hand]||[];
      vs.forEach(function(v,vi){
        var b=0;
        v.forEach(function(nt,ni){
          var o=nt[2]||{};
          S.notes.push({bar:bi,hand:hand,vi:vi,nv:vs.length,idx:ni,at:bi*spec.bpb+b,bb:b,d:nt[1],o:o,
            pitches:nt[0]=='r'?null:(Array.isArray(nt[0])?nt[0]:[nt[0]]).map(PS.note)});
          b+=nt[1];
        });
        v._len=b;
      });
    });
  });
  S.chordList=function(){
    var out=[];spec.bars.forEach(function(bar,bi){(bar.c||[]).forEach(function(c){out.push({b:bi*spec.bpb+c.b,n:c.n})})});return out;
  };
  S.pedAt=function(at){
    var res=null;
    spec.bars.forEach(function(bar,bi){(bar.ped||[]).forEach(function(p){var a=bi*spec.bpb+p[0],z=bi*spec.bpb+p[1];if(at>=a-1e-9&&at<z-1e-9)res=z})});
    return res;
  };
  S.events=function(which){
    var ev=[],N=S.notes,skip={};
    N.forEach(function(n,i){
      if(!n.pitches||skip[i])return;
      if(which=='rh'&&n.hand!='rh')return;if(which=='lh'&&n.hand!='lh')return;
      var d=n.d,j=i,key=n.pitches.map(function(p){return p.midi}).join();
      while(N[j].o.tie){
        var k=j+1;while(k<N.length&&!(N[k].hand==n.hand&&N[k].vi==n.vi))k++;
        if(k<N.length&&N[k].pitches&&N[k].pitches.map(function(p){return p.midi}).join()==key){skip[k]=1;d+=N[k].d;j=k}else break;
      }
      var pe=spec.ped?S.pedAt(n.at):null;
      var dd=pe!=null?Math.max(d,pe-n.at):d*0.96;
      var top=n.hand=='rh'&&n.vi==0;
      n.pitches.forEach(function(p){ev.push({b:n.at,d:dd,m:p.midi,v:top?0.85:0.6})});
    });
    return ev;
  };
  function perRow(){var p=spec.perRow||[2,4];return window.innerWidth<640?p[0]:p[1]}
  var lastPR=0;
  S.render=function(){
    var pr=Math.min(perRow(),spec.bars.length);lastPR=perRow();
    var nb=spec.bars.length,rows=Math.ceil(nb/pr),bw=spec.bw||BW,padL=16,padR=10,clefW=64;
    var barW=bw*spec.bpb+padL+padR,W=clefW+pr*barW+6,sysH=spec.sysH||256;
    S.wrap.innerHTML='';
    var svg=el('svg',{viewBox:'0 0 '+W+' '+(rows*sysH),role:'img','aria-label':spec.alt||'ピアノ譜の例'},S.wrap);
    svg.style.maxWidth=Math.round(W*1.25)+'px';
    S.svg=svg;S.rowGeo=[];
    for(var r=0;r<rows;r++){
      var sy=r*sysH,tT=sy+50,tB=tT+4*G,bT=tB+6*G,bB=bT+4*G;
      var rb=spec.bars.slice(r*pr,r*pr+pr),xEnd=clefW+rb.length*barW;
      [[tT,tB],[bT,bB]].forEach(function(s){for(var i=0;i<5;i++)el('line',{x1:6,x2:xEnd,y1:s[0]+i*G,y2:s[0]+i*G,stroke:INK,'stroke-width':.9},svg)});
      el('line',{x1:6,x2:6,y1:tT,y2:bB,stroke:INK,'stroke-width':1.3},svg);
      /* ブレース */
      el('path',{d:'M2 '+tT+' C-6 '+(tT+30)+' 8 '+((tT+bB)/2-8)+' -3 '+((tT+bB)/2)+' C8 '+((tT+bB)/2+8)+' -6 '+(bB-30)+' 2 '+bB,fill:'none',stroke:INK,'stroke-width':2},svg);
      /* ト音記号・ヘ音記号（簡略化した線画） */
      var cg=el('g',{transform:'translate(26 '+(tB-G)+') scale('+(G/8*1.12)+')'},svg);
      el('path',{d:'M1.5 19 C1.5 25 -7 25 -7 19.5 C-7 15 -1 15 0 20 L3 -27 C9 -33 11 -22 4 -12 C-2 -4 -9 -2 -7 5 C-5 11 4 11 6 5 C8 -1 2 -5 -2 -1 C-4 1 -3 4 0 4',fill:'none',stroke:INK,'stroke-width':2.1,'stroke-linecap':'round','stroke-linejoin':'round'},cg);
      var fg=el('g',{transform:'translate(20 '+(bT+G)+')'},svg);
      el('path',{d:'M0 0 C9 -1 17 4 14 12 C12 18 6 22 -2 25',fill:'none',stroke:INK,'stroke-width':2.4,'stroke-linecap':'round'},fg);
      el('circle',{cx:-2,cy:0,r:3.6,fill:INK},fg);
      el('circle',{cx:20,cy:-2.4,r:1.5,fill:INK},fg);el('circle',{cx:20,cy:3.6,r:1.5,fill:INK},fg);
      if(r==0){[[tT,tB],[bT,bB]].forEach(function(s){
        el('text',{x:clefW-12,y:s[0]+G*1.9,'font-size':15,'font-weight':700,'text-anchor':'middle',fill:INK,'font-family':'Georgia,serif'},svg,String(spec.bpb));
        el('text',{x:clefW-12,y:s[0]+G*3.9,'font-size':15,'font-weight':700,'text-anchor':'middle',fill:INK,'font-family':'Georgia,serif'},svg,'4');});}
      rb.forEach(function(bar,k){
        var bi=r*pr+k,bx=clefW+k*barW,x0=bx+padL+(r==0&&k==0?12:0),bwe=bw;
        if(r==0&&k==0)bwe=(barW-padL-padR-12)/spec.bpb;
        var xr=bx+barW,last=bi==nb-1;
        [[tT,bB]].forEach(function(s){
          if(last){el('line',{x1:xr-4,x2:xr-4,y1:s[0],y2:s[1],stroke:INK,'stroke-width':1},svg);el('line',{x1:xr,x2:xr,y1:s[0],y2:s[1],stroke:INK,'stroke-width':3},svg)}
          else el('line',{x1:xr,x2:xr,y1:s[0],y2:s[1],stroke:INK,'stroke-width':1},svg)});
        bar._x0=x0;bar._bw=bwe;bar._row=r;
        (bar.c||[]).forEach(function(c){var t=el('text',{x:x0+c.b*bwe-3,y:sy+30,'font-size':16,'font-weight':600,fill:INK,'font-family':'"EB Garamond","Zen Old Mincho",serif'},svg);t.textContent=c.n});
        /* 各声部 */
        ['rh','lh'].forEach(function(hand){
          var top=hand=='rh'?tT:bT,bot=hand=='rh'?tB:bB,base=hand=='rh'?30:18,mid=hand=='rh'?34:22;
          var vs=bar[hand]||[];
          vs.forEach(function(v,vi){
            var ns=S.notes.filter(function(n){return n.bar==bi&&n.hand==hand&&n.vi==vi});
            drawVoice(svg,ns,{top:top,bot:bot,base:base,mid:mid,x0:x0,bwe:bwe,nv:vs.length,vi:vi,hand:hand,bpb:spec.bpb,xr:xr});
          });
          if(!vs.length)drawRest(svg,x0+(spec.bpb*bwe)/2-6,top,spec.bpb,0);
        });
        if(bar.lab){var t=el('text',{x:bx+barW/2,y:bB+(bar.ped?68:48),'text-anchor':'middle','font-size':11.5,fill:MUTED},svg);t.textContent=bar.lab}
        (bar.ped||[]).forEach(function(p){
          var xa=x0+p[0]*bwe-2,xb=x0+p[1]*bwe-6,y=bB+40;
          el('path',{d:'M'+xa+' '+(y-6)+' V'+y+' H'+xb+' V'+(y-6),fill:'none',stroke:INK,'stroke-width':1},svg);
          if(p[0]==0||true)el('text',{x:xa+2,y:y+13,'font-size':11,'font-style':'italic','font-family':'"EB Garamond",serif',fill:INK},svg,'Ped.');
        });
      });
      S.rowGeo.push({tT:tT,bB:bB,sy:sy});
    }
    S.playEl=el('line',{x1:0,x2:0,y1:0,y2:0,stroke:RED,'stroke-width':2,'stroke-opacity':.75,visibility:'hidden'},svg);
  };
  function pY(step,base,bot){return bot-(step-base)*G/2}
  function drawRest(svg,x,top,d,voff){
    var yM=top+2*G+voff;
    if(d>=4){el('rect',{x:x-6,y:top+G+voff,width:12,height:4,fill:INK},svg)}
    else if(d>=2){el('rect',{x:x-6,y:yM-4,width:12,height:4,fill:INK},svg)}
    else if(d>=1){el('path',{d:'M'+(x-2)+' '+(yM-G*1.1)+' l5 5 l-5 6 l6 5 q-8 2 -4 8',fill:'none',stroke:INK,'stroke-width':2,'stroke-linejoin':'round'},svg)}
    else{el('circle',{cx:x,cy:yM-3,r:2,fill:INK},svg);el('path',{d:'M'+(x+2)+' '+(yM-4)+' l-5 12',stroke:INK,'stroke-width':1.6,fill:'none'},svg)}
  }
  /* 声部を1つ描く */
  function drawVoice(svg,ns,o){
    var bot=o.bot,top=o.top,G2=G/2;
    var py=function(st){return bot-(st-o.base)*G2};
    /* 符頭の位置・向き */
    ns.forEach(function(n){
      n.x=o.x0+n.bb*o.bwe+5;
      if(!n.pitches)return;
      var steps=n.pitches.map(function(p){return p.step}),mn=Math.min.apply(null,steps),mx=Math.max.apply(null,steps);
      var dist=Math.abs(mn-o.mid)>Math.abs(mx-o.mid)?mn-o.mid:mx-o.mid;
      n.up=o.nv>1?o.vi==0:dist<0;
      n.yMax=py(mn);n.yMin=py(mx);
    });
    /* ビーム群（連続する8分音符） */
    var blk=o.bpb==4?2:1,groups=[],gi=null;
    ns.forEach(function(n){
      if(n.pitches&&n.d==0.5){
        var key=Math.floor(n.bb/blk+1e-9);
        if(gi&&gi.key==key&&Math.abs(gi.end-n.bb)<1e-9){gi.list.push(n);gi.end=n.bb+0.5}
        else{gi={key:key,list:[n],end:n.bb+0.5};groups.push(gi)}
      }else gi=null;
    });
    groups.forEach(function(g){
      if(g.list.length<2){g.single=true;return}
      var up;
      if(o.nv>1)up=o.vi==0;
      else{var s=0;g.list.forEach(function(n){var st=n.pitches.map(function(p){return p.step});s+=(Math.min.apply(null,st)+Math.max.apply(null,st))/2-o.mid});up=s<0}
      g.list.forEach(function(n){n.up=up;n.beam=g});g.up=up;
    });
    ns.forEach(function(n){
      if(!n.pitches){var voff=o.nv>1?(o.vi==0?-G*1.4:G*1.4):0;drawRest(svg,n.x,top,n.d,voff);return}
      var stemX=n.up?n.x+4.8:n.x-4.8;n.stemX=stemX;
      /* 臨時記号 */
      /* 加線 */
      n.pitches.forEach(function(p){
        var q;
        if(p.step<=o.base-2)for(q=o.base-2;q>=p.step;q-=2)el('line',{x1:n.x-8.5,x2:n.x+8.5,y1:py(q),y2:py(q),stroke:INK,'stroke-width':1},svg);
        if(p.step>=o.base+10)for(q=o.base+10;q<=p.step;q+=2)el('line',{x1:n.x-8.5,x2:n.x+8.5,y1:py(q),y2:py(q),stroke:INK,'stroke-width':1},svg);
      });
      /* 符頭（2度は左右にずらす） */
      var ps=n.pitches.slice().sort(function(a,b){return a.step-b.step}),shifted={};
      for(var i=0;i<ps.length-1;i++){
        if(ps[i+1].step-ps[i].step==1&&!shifted[i]){
          if(n.up)shifted[i+1]=1;else shifted[i]=1;
          i++;
        }
      }
      var hollow=n.d>=2,col=n.o.c||INK;
      ps.forEach(function(p,i){
        var y=py(p.step),x=n.x+(shifted[i]?(n.up?9.4:-9.4):0);
        if(p.acc){var ax=x-12;
          if(p.acc>0)el('path',{d:'M'+(ax-1.8)+' '+(y-7)+' v14 M'+(ax+1.8)+' '+(y-8)+' v14 M'+(ax-4)+' '+(y-2)+' l8-2 M'+(ax-4)+' '+(y+3.5)+' l8-2',stroke:col,'stroke-width':1.2,fill:'none'},svg);
          else el('path',{d:'M'+(ax+1)+' '+(y-9)+' v13 M'+(ax+1)+' '+(y+4)+' c6 -2 7 -8 0 -9',stroke:col,'stroke-width':1.3,fill:'none'},svg);
        }
        if(n.d<4)el('ellipse',{cx:x,cy:y,rx:5.1,ry:3.7,transform:'rotate(-18 '+x+' '+y+')',fill:hollow?PAGE:col,stroke:col,'stroke-width':hollow?1.5:1},svg);
        else el('ellipse',{cx:x,cy:y,rx:5.6,ry:3.9,fill:PAGE,stroke:col,'stroke-width':1.5},svg);
        if(n.d%1!=0&&n.d>=1)el('circle',{cx:x+9,cy:(p.step%2==0)?y-3:y,r:1.4,fill:col},svg);
      });
      n.yTop=py(ps[ps.length-1].step);n.yBot=py(ps[0].step);
    });
    /* 符幹・旗・ビーム */
    ns.forEach(function(n){
      if(!n.pitches||n.d>=4||n.beam)return;
      var up=n.up,sx=n.stemX,midY=py(o.mid),L=3.4*G;
      var tip=up?Math.min(n.yTop-L,midY):Math.max(n.yBot+L,midY);
      el('line',{x1:sx,x2:sx,y1:up?n.yBot:n.yTop,y2:tip,stroke:INK,'stroke-width':1.2},svg);
      if(n.d<=0.5){el('path',{d:up?'M'+sx+' '+tip+' q8 5 5 16':'M'+sx+' '+tip+' q8 -5 5 -16',fill:'none',stroke:INK,'stroke-width':1.7},svg)}
    });
    groups.forEach(function(g){
      if(g.single)return;
      var up=g.up,L=3.4*G,midY=py(o.mid),l=g.list;
      var ys=l.map(function(n){return up?Math.min(n.yTop-L,midY):Math.max(n.yBot+L,midY)});
      var x1=l[0].stemX,x2=l[l.length-1].stemX;
      var slope=(ys[ys.length-1]-ys[0]);slope=Math.max(-10,Math.min(10,slope));
      var base=(ys[0]+ys[ys.length-1])/2-slope/2;
      function lineAt(n){return base+slope*(n.stemX-x1)/(x2-x1)}
      var off=0;
      l.forEach(function(n){var need=up?(n.yTop-3*G):(n.yBot+3*G);var cur=lineAt(n);off=up?Math.min(off,need-cur):Math.max(off,need-cur)});
      l.forEach(function(n){var tip=lineAt(n)+off;el('line',{x1:n.stemX,x2:n.stemX,y1:up?n.yBot:n.yTop,y2:tip,stroke:INK,'stroke-width':1.2},svg)});
      var ya=lineAt(l[0])+off,yb=lineAt(l[l.length-1])+off,th=up?3.6:-3.6;
      el('polygon',{points:x1+','+ya+' '+x2+','+yb+' '+x2+','+(yb+th)+' '+x1+','+(ya+th),fill:INK},svg);
    });
    /* タイ */
    ns.forEach(function(n,i){
      if(n.pitches&&n.o.tie){
        var nx=ns[i+1],x1=n.x+3,x2=nx?nx.x-3:o.xr-4,p=n.pitches[0],y=py(p.step)+(n.up?5:-5),dir=n.up?1:-1;
        if(!nx)x2=o.xr-4;
        el('path',{d:'M'+x1+' '+y+' Q'+((x1+x2)/2)+' '+(y+dir*8)+' '+x2+' '+y,fill:'none',stroke:INK,'stroke-width':1.2},svg);
      }
    });
  }
  S.setPlayhead=function(beat){
    if(!S.playEl)return;
    if(beat==null){S.playEl.setAttribute('visibility','hidden');return}
    var bi=Math.min(spec.bars.length-1,Math.floor(beat/spec.bpb)),bar=spec.bars[bi],g=S.rowGeo[bar._row];
    var x=bar._x0+(beat-bi*spec.bpb)*bar._bw;
    S.playEl.setAttribute('x1',x);S.playEl.setAttribute('x2',x);S.playEl.setAttribute('y1',g.tT-10);S.playEl.setAttribute('y2',g.bB+10);S.playEl.setAttribute('visibility','visible');
  };
  S.render();
  var list=spec.buttons||[['両手','both'],['右手だけ','rh'],['左手だけ','lh']];
  list.forEach(function(it){btn(S.controls,it[0],function(){return S.events(it[1])},spec.bpm,function(b){S.setPlayhead(b)})});
  window.addEventListener('resize',function(){if(perRow()!==lastPR)S.render()});
  PS.all.push(S);
  return S;
};

/* ---------- 検算：各小節の拍数が合っているか、音域が範囲内か ---------- */
PS.verify=function(){
  var out=[];
  PS.all.forEach(function(S,k){
    S.spec.bars.forEach(function(bar,bi){
      ['rh','lh'].forEach(function(h){(bar[h]||[]).forEach(function(v,vi){
        if(Math.abs(v._len-S.spec.bpb)>1e-9)out.push({fig:S.spec.id||k,bar:bi+1,hand:h,voice:vi,why:'拍数 '+v._len});
      })});
    });
    S.notes.forEach(function(n){
      if(!n.pitches)return;
      n.pitches.forEach(function(p){
        if(n.hand=='lh'&&p.midi>67)out.push({fig:S.spec.id||k,bar:n.bar+1,why:'左手が高すぎる '+p.midi});
        if(n.hand=='rh'&&p.midi<53)out.push({fig:S.spec.id||k,bar:n.bar+1,why:'右手が低すぎる '+p.midi});
      });
      /* 手のひろがり：1つの手で同時に押さえる最低音〜最高音は10度（16半音）以内 */
      var ms=n.pitches.map(function(p){return p.midi});
      if(Math.max.apply(null,ms)-Math.min.apply(null,ms)>16)out.push({fig:S.spec.id||k,bar:n.bar+1,why:'1つの手の幅が広い'});
    });
  });
  return out;
};
})();
