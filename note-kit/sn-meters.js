// Study Note panel: meters. The same signal is read by Peak / True Peak / RMS / VU / PPM / LUFS and a correlation meter + goniometer.
// Everything is computed offline from the generated samples (48 kHz), then replayed in time with the audio.
(function(){
const FS=48000,DUR=6,HOP=480,NF=DUR*100;
function rng(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296*2-1;};}
const db=x=>20*Math.log10(Math.max(x,1e-9));
// ---------- signals (stereo, 6 s). All keep RMS <= -18 dBFS and peak <= -6 dBFS per the site's demo level rule ----------
function mk(){return [new Float32Array(FS*DUR),new Float32Array(FS*DUR)];}
function limit(ch){let pk=0,ss=0,n=0;for(const c of ch)for(let i=0;i<c.length;i++){const a=Math.abs(c[i]);if(a>pk)pk=a;ss+=c[i]*c[i];n++;}
  const rms=Math.sqrt(ss/n),g=Math.min(0.5/pk,1);for(const c of ch)for(let i=0;i<c.length;i++)c[i]*=g;return ch;}
const SIG={
 sine(){const c=mk(),A=Math.pow(10,-15/20);for(let i=0;i<c[0].length;i++){const t=i/FS,on=(t>0.5&&t<4.5)?Math.min(1,(t-0.5)*200,(4.5-t)*200):0,v=A*on*Math.sin(2*Math.PI*1000*t);c[0][i]=v;c[1][i]=v;}return c;},
 drums(){const c=mk(),r=rng(7);let hp=0;
  for(let i=0;i<c[0].length;i++){const t=i/FS,b=t%1,h=t%0.25,s=(t+0.5)%1;let v=0;
   v+=0.5*Math.sin(2*Math.PI*(50*b+ (70*0.06)*(1-Math.exp(-b/0.06))))*Math.exp(-b/0.13);
   v+=(0.22*r()+0.2*Math.sin(2*Math.PI*190*s))*Math.exp(-s/0.07);
   const n=r();v+=0.06*(n-hp)*Math.exp(-h/0.02);hp=n;
   c[0][i]=v;c[1][i]=v;}
  return c;},
 isp(){const c=mk(),A=0.18;for(let i=0;i<c[0].length;i++){const t=i/FS,on=(t>0.2&&t<5.2)?1:0,v=on*A*Math.sin(Math.PI*i/2+Math.PI/4);c[0][i]=v;c[1][i]=v;}return c;},
 lowhigh(){const c=mk(),A=Math.pow(10,-15/20);for(let i=0;i<c[0].length;i++){const t=i/FS,f=t<3?50:3000,x=Math.min(1,(t%3)*100,(3-(t%3))*100),v=A*x*Math.sin(2*Math.PI*f*t);c[0][i]=v;c[1][i]=v;}
  // phase reset at 3 s is hidden by the fade
  return c;},
 stereo(){const c=mk(),r1=rng(11),r2=rng(23);let a=0,b=0;
  for(let i=0;i<c[0].length;i++){const t=i/FS;a+=0.25*(r1()-a);b+=0.25*(r2()-b);const sec=Math.floor(t/2),x=Math.min(1,(t%2)*50,(2-(t%2))*50);
   const l=a*x,rr=sec===0?a*x:sec===1?b*x:-a*x;c[0][i]=l;c[1][i]=rr;}
  return c;}
};
for(const k of Object.keys(SIG)){const f=SIG[k];SIG[k]=()=>limit(f());}
// ---------- analysis ----------
const KS1={b:[1.53512485958697,-2.69169618940638,1.19839281085285],a:[1,-1.69065929318241,0.73248077421585]},KS2={b:[1,-2,1],a:[1,-1.99004745483398,0.99007225036621]};
function bq(x,f){const y=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0;const[b0,b1,b2]=f.b,[,a1,a2]=f.a;
  for(let i=0;i<x.length;i++){const v=b0*x[i]+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v;}return y;}
// true peak: 4x oversampling with a windowed sinc (BS.1770 Annex 2 style); returns per-sample max |.| of the 3 interpolated points after each sample
function tpOf(x){const N=x.length,K=12,W=[];for(const fr of[0.25,0.5,0.75]){const w=new Float32Array(2*K);for(let j=-K+1;j<=K;j++){const d=j-fr,s=Math.abs(d)<1e-9?1:Math.sin(Math.PI*d)/(Math.PI*d),h=0.5*(1+Math.cos(Math.PI*d/(K+0.5)));w[j+K-1]=s*h;}W.push(w);}
  const o=new Float32Array(N);
  for(let n=0;n<N;n++){let m=Math.abs(x[n]);for(const w of W){let s=0;for(let j=-K+1;j<=K;j++){const idx=n+j;if(idx>=0&&idx<N)s+=x[idx]*w[j+K-1];}if(Math.abs(s)>m)m=Math.abs(s);}o[n]=m;}return o;}
function analyse(ch){const L=ch[0],R=ch[1],N=L.length;
  const tpL=tpOf(L),tpR=tpOf(R),kL=bq(bq(L,KS1),KS2),kR=bq(bq(R,KS1),KS2);
  const o={pk:new Float32Array(NF),tp:new Float32Array(NF),pkh:new Float32Array(NF),tph:new Float32Array(NF),rms:new Float32Array(NF),vu:new Float32Array(NF),ppm:new Float32Array(NF),lm:new Float32Array(NF),ls:new Float32Array(NF),cor:new Float32Array(NF)};
  // running sums per hop
  const hopSq=new Float64Array(NF),hopSqK=new Float64Array(NF),hopLL=new Float64Array(NF),hopRR=new Float64Array(NF),hopLR=new Float64Array(NF);
  // VU: full-wave average (scaled so a sine reads its RMS), two cascaded one-poles, tau 45 ms -> 99 % in ~300 ms
  const tau=0.045,ak=1-Math.exp(-1/(FS*tau));let v1=0,v2=0;
  // PPM: rectifier, attack tau 6.3 ms (~80 % in 10 ms), return 24 dB / 2.8 s
  const aa=1-Math.exp(-1/(FS*0.0063)),fall=24/2.8;let pa=0,pdb=-120;
  let tph=-120;
  for(let h=0;h<NF;h++){let pk=0,tp=0,ppmEnd=0,vuEnd=0;
    for(let i=h*HOP;i<(h+1)*HOP;i++){const l=L[i],r=R[i];
      pk=Math.max(pk,Math.abs(l),Math.abs(r));tp=Math.max(tp,tpL[i],tpR[i]);
      hopSq[h]+=l*l+r*r;hopSqK[h]+=kL[i]*kL[i]+kR[i]*kR[i];hopLL[h]+=l*l;hopRR[h]+=r*r;hopLR[h]+=l*r;
      const rect=Math.max(Math.abs(l),Math.abs(r));
      v1+=ak*(rect*1.1107-v1);v2+=ak*(v1-v2);
      pa+=aa*(rect-pa);const d=db(pa);pdb=Math.max(d,pdb-fall/FS);}
    o.pk[h]=db(pk);o.tp[h]=db(tp);o.vu[h]=db(v2);o.ppm[h]=pdb;
    tph=Math.max(o.tp[h],tph);o.tph[h]=tph;}
  // trailing windows: RMS 300 ms (30 hops), LUFS-M 400 ms (40 hops), LUFS-S 3 s (300 hops, shorter at the start)
  const win=(arr,h,n)=>{let s=0;for(let k=Math.max(0,h-n+1);k<=h;k++)s+=arr[k];return s/((Math.min(h+1,n))*HOP);};
  for(let h=0;h<NF;h++){
    o.rms[h]=10*Math.log10(Math.max(win(hopSq,h,30)/2,1e-12));
    o.lm[h]=-0.691+10*Math.log10(Math.max(win(hopSqK,h,40),1e-12));
    o.ls[h]=-0.691+10*Math.log10(Math.max(win(hopSqK,h,300),1e-12));
    const ll=win(hopLL,h,30),rr=win(hopRR,h,30),lr=win(hopLR,h,30);o.cor[h]=ll*rr>1e-12?lr/Math.sqrt(ll*rr):0;}
  // peak hold simplification: recompute cleanly
  let held=-120,age=0;for(let h=0;h<NF;h++){if(o.pk[h]>=held){held=o.pk[h];age=0;}else{age++;if(age>150)held=Math.max(o.pk[h],held-0.2);}o.pkh[h]=held;}
  return o;}

function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja;
  const SIGN={sine:T('1 kHz サイン','1 kHz sine'),drums:T('ドラム','Drums'),isp:T('サンプル間ピーク','Inter-sample'),lowhigh:T('低音と高音','Low vs high'),stereo:T('ステレオ','Stereo')};
  const ROWS=[['pk','Sample Peak','dBFS'],['tp','True Peak','dBTP'],['rms','RMS 300 ms','dBFS'],['vu','VU','VU'],['ppm','PPM','dBFS'],['lm','LUFS-M 400 ms','LUFS'],['ls','LUFS-S 3 s','LUFS']];
  root.innerHTML=`
  <div class="sn-bar"><h2>${T('メーターの違い','How meters differ')}</h2>
    <button class="sn-btn pri" id="mt-play" type="button">▶ ${T('再生','Play')}</button>
    <span id="mt-sig" role="group" style="display:flex;gap:4px;flex-wrap:wrap"></span><span class="sn-sp"></span>
    <button class="sn-btn" id="mt-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button></div>
  <div class="sn-disp" style="grid-template-columns:minmax(0,1fr);min-height:230px"><canvas id="mt-bars" style="position:absolute;inset:0;width:100%;height:100%;display:block"></canvas></div>
  <div class="mt-low" style="display:grid;grid-template-columns:150px minmax(0,1fr);gap:8px;padding:6px 12px;border-top:1px solid var(--line);background:#fbf8f0">
    <canvas id="mt-gon" style="width:150px;height:150px"></canvas><canvas id="mt-cor" style="width:100%;height:150px"></canvas></div>
  <div class="sn-hint" id="mt-hint"></div>`;
  const $=s=>root.querySelector(s),cv=$('#mt-bars'),gv=$('#mt-gon'),cc=$('#mt-cor');
  const cache={};let cur='drums',hot=ROWS.map(r=>r[0]),showCor=false,t0=performance.now(),ctx=null,src=null,playing=false;
  const get=k=>cache[k]||(cache[k]=(()=>{const ch=SIG[k]();return {ch,a:analyse(ch)};})());
  const sg=$('#mt-sig');sg.innerHTML=Object.keys(SIGN).map(k=>`<button class="sn-btn sn-tog" data-s="${k}" type="button" aria-pressed="false">${SIGN[k]}</button>`).join('');
  function setSig(k){cur=k;get(k);sg.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===k));t0=performance.now();if(playing)startAudio();}
  sg.addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b)setSig(b.dataset.s);});
  function startAudio(){stopAudio(false);try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)({sampleRate:FS});const d=get(cur).ch,buf=ctx.createBuffer(2,d[0].length,FS);buf.copyToChannel(d[0],0);buf.copyToChannel(d[1],1);
    src=ctx.createBufferSource();src.buffer=buf;src.loop=true;src.connect(ctx.destination);const off=((performance.now()-t0)/1000)%DUR;src.start(0,off);}catch(e){}}
  function stopAudio(flag){if(src){try{src.stop();}catch(e){}src=null;}if(flag!==false)playing=false;}
  function toggle(){playing=!playing;$('#mt-play').textContent=(playing?'■ ':'▶ ')+(playing?T('停止','Stop'):T('再生','Play'));if(playing){if(ctx&&ctx.state==='suspended')ctx.resume();startAudio();}else stopAudio();}
  $('#mt-play').addEventListener('click',toggle);
  $('#mt-reset').addEventListener('click',()=>step&&apply(step));
  let step=null,geo=null;
  function locate(m){const i=ROWS.findIndex(r=>r[0]===m.k);if(i<0||!geo)return null;return {svg:cv,W:geo.W,x:0,y:geo.top+i*geo.rh,w:geo.W,h:geo.rh};}
  function apply(st){step=st;const s=st.state||{};hot=s.hot||ROWS.map(r=>r[0]);setSig(s.sig||'drums');$('#mt-hint').textContent=s.hint||'';}
  function fit(c){const r=c.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1),w=Math.max(1,Math.round(r.width*d)),h=Math.max(1,Math.round(r.height*d));if(c.width!==w||c.height!==h){c.width=w;c.height=h;}return [c.getContext('2d'),w,h,d];}
  const INK='#2b2722',MUT='#776d60',BLUE='#2c4a6e',RED='#a5472a',LINE='#d2c6af';
  const X0=-60,X1=0;
  function draw(){
    const t=((performance.now()-t0)/1000)%DUR,h=Math.min(NF-1,Math.floor(t*100)),D=get(cur),a=D.a;
    // bars
    let [g,W,H,d]=fit(cv);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.scale(d,d);W/=d;H/=d;
    const lm=118,rm=84,top=26,rh=(H-top-10)/ROWS.length;geo={W:W,top,rh};const bw=Math.max(40,W-lm-rm),sx=v=>lm+(Math.max(X0,Math.min(X1,v))-X0)/(X1-X0)*bw;
    g.font='10px "IBM Plex Mono",monospace';g.textBaseline='middle';
    for(let v=-60;v<=0;v+=6){const x=sx(v);g.strokeStyle=v===-18||v===-6?'#bcae8f':'#e5dbc8';g.lineWidth=v===-18||v===-6?1.2:1;g.beginPath();g.moveTo(x,top-6);g.lineTo(x,H-8);g.stroke();g.fillStyle=MUT;g.textAlign='center';g.fillText(v,x,10);}
    g.textAlign='left';g.fillStyle=RED;g.fillText('−18',sx(-18)+3,22);g.fillText('−6',sx(-6)+3,22);
    ROWS.forEach(([k,name,unit],i)=>{const y=top+i*rh,on=hot.includes(k),v=a[k][h],off=k==='vu'?0:0;
      g.globalAlpha=on?1:0.32;g.fillStyle=INK;g.textAlign='left';g.font='700 11.5px "Zen Kaku Gothic New",sans-serif';g.fillText(name,8,y+rh/2);
      g.fillStyle='#e5dbc8';g.fillRect(lm,y+rh*0.22,bw,rh*0.56);
      const disp=k==='vu'?v:v;g.fillStyle=k==='vu'?RED:k==='tp'?'#b0741c':BLUE;g.fillRect(lm,y+rh*0.22,sx(disp)-lm,rh*0.56);
      if(k==='pk'||k==='tp'){const hv=k==='pk'?a.pkh[h]:a.tph[h];g.fillStyle=INK;g.fillRect(sx(hv)-1,y+rh*0.16,2.5,rh*0.68);}
      g.fillStyle=INK;g.font='11px "IBM Plex Mono",monospace';g.textAlign='right';
      const vr=Math.abs(v+18)<0.05?0:v+18,txt=k==='vu'?(vr>-30?(vr>0?'+':'')+vr.toFixed(1):'−∞'):(v>-100?v.toFixed(1):'−∞');
      g.fillText(txt+' '+unit,W-8,y+rh/2);g.globalAlpha=1;});
    // goniometer
    [g,W,H,d]=fit(gv);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.scale(d,d);W/=d;H/=d;
    const cx=W/2,cy=H/2,R=Math.min(W,H)/2-8;g.strokeStyle=LINE;g.lineWidth=1;g.beginPath();g.arc(cx,cy,R,0,6.283);g.moveTo(cx-R,cy);g.lineTo(cx+R,cy);g.moveTo(cx,cy-R);g.lineTo(cx,cy+R);g.stroke();
    g.fillStyle=MUT;g.font='9px "IBM Plex Mono",monospace';g.textAlign='center';g.fillText('M',cx,cy-R-0);g.fillText('S',cx+R+0-4,cy+9);g.fillText('L',cx-R*0.72,cy-R*0.72-2);g.fillText('R',cx+R*0.72,cy-R*0.72-2);
    const n0=Math.floor(t*FS),n=1600;g.fillStyle='rgba(44,74,110,.35)';const sc=R/0.5/1.4142*0.9;
    for(let i=Math.max(0,n0-n);i<n0;i+=2){const l=D.ch[0][i],r=D.ch[1][i],m=(l+r)/1.4142,s=(r-l)/1.4142;g.fillRect(cx+s*sc*0.7,cy-m*sc*0.7,2,2);}
    // correlation
    [g,W,H,d]=fit(cc);g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.scale(d,d);W/=d;H/=d;
    const bx=14,bW=W-28,by=H/2-8,x=v=>bx+(v+1)/2*bW,c=a.cor[h];
    g.fillStyle='#e5dbc8';g.fillRect(bx,by,bW,16);g.fillStyle=c<0?RED:BLUE;g.fillRect(x(0),by,x(c)-x(0),16);
    g.fillStyle=INK;g.fillRect(x(0)-1,by-4,2,24);g.font='10px "IBM Plex Mono",monospace';g.textAlign='center';g.fillStyle=MUT;
    g.fillText('−1',x(-1),by+30);g.fillText('0',x(0),by+30);g.fillText('+1',x(1),by+30);
    g.fillStyle=INK;g.font='700 11.5px "Zen Kaku Gothic New",sans-serif';g.textAlign='left';g.fillText(T('相関計（L と R の似かた）','Correlation (how alike L and R are)'),bx,by-18);
    g.textAlign='right';g.font='11px "IBM Plex Mono",monospace';g.fillText(c.toFixed(2),W-14,by-18);
    g.textAlign='left';g.fillStyle=MUT;g.font='10.5px "Zen Kaku Gothic New",sans-serif';
    g.fillText(T('−1：逆相　0：無関係　+1：同じ（モノ）','−1: out of phase   0: unrelated   +1: identical (mono)'),bx,by+50);
  }
  (function tick(){if(!root.isConnected)return;draw();requestAnimationFrame(tick);})();
  return {apply,toggle,locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.meters={mount};
})();
