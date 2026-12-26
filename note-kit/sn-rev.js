// Study Note — reverb internals panel (Advanced 12). The impulse response is computed with the same core the
// audio uses. Top left: the first 250 ms as a waveform (early reflections in blue, the tail in dark).
// Top right: the whole response in dB with its energy decay curve (Schroeder) and the measured RT60.
// Bottom left: RT60 per band (shows damping). Bottom right: the signal flow, with the blocks being touched marked.
(function(){
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const SRC={click:['クリック','Click'],drums:['ドラム','Drums'],lead:['リード','Lead'],keys:['キーボード','Keys']};
function loadCore(){return new Promise(r=>{if(self.SNRevCore)return r();const s=document.createElement('script');s.src='/note-kit/engines/rev-core.js';s.onload=r;document.head.appendChild(s);});}
// Schroeder energy decay in dB (relative to the start), and RT60 from the −5 → −35 dB slope (or −5 → −25 dB ×3)
function edc(x){const n=x.length,e=new Float64Array(n);let s=0;for(let i=n-1;i>=0;i--){s+=x[i]*x[i];e[i]=s;}const out=new Float32Array(n);for(let i=0;i<n;i++)out[i]=10*Math.log10(e[i]/(e[0]||1)+1e-30);return out;}
function rt60(d,fs,lo,hi){let a=-1,b=-1;for(let i=0;i<d.length;i++){if(a<0&&d[i]<lo)a=i;if(d[i]<hi){b=i;break;}}return a>=0&&b>a?(b-a)/fs*60/(lo-hi):NaN;}
function bandpass(x,fs,f0){const w=2*Math.PI*f0/fs,al=Math.sin(w)/(2*1.41),a0=1+al,b0=al/a0,b2=-al/a0,a1=-2*Math.cos(w)/a0,a2=(1-al)/a0;
  const y=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=b0*x[i]+b2*x2-a1*y1-a2*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v;}return y;}
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja;
  const DEF={src:'click',pre:20,size:1,er:-6,decay:1.8,damp:20000,diff:0.7,mod:0,mix:0.35,lc:80,byp:false};
  let S={...DEF,hot:[]},step=null,ctx=null,node=null,src=null,stems=null,playing=false,raf=0,R=null,curSrc=null,wet=0;
  root.innerHTML=`
  <div class="sn-bar"><h2>${T('リバーブの中身','Inside a reverb')}</h2>
    <button class="sn-btn pri" id="v-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="v-byp" type="button" aria-pressed="false">Bypass</button>
    <select id="v-src" aria-label="${T('音源','Source')}">${Object.keys(SRC).map(k=>`<option value="${k}">${SRC[k][L==='en'?1:0]}</option>`).join('')}</select>
    <span class="sn-sp"></span>
    <button class="sn-btn" id="v-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp mx"><svg id="v-g"></svg></div>
  <div class="sn-strip">
    <div class="sn-grp"><small>Reverb</small><div class="sn-knobs" id="v-k"></div></div>
    <div class="sn-now" id="v-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#v-g');
  const KD={pre:{lab:'Pre-delay',min:0,max:200,fmt:v=>Math.round(v)+' ms',set:v=>S.pre=Math.round(v)},
    size:{lab:'Size',min:0.3,max:2,fmt:v=>'×'+v.toFixed(2),set:v=>S.size=Math.round(v*20)/20},
    er:{lab:'Early ref.',min:-30,max:6,fmt:v=>(v>0?'+':'')+v+' dB',set:v=>S.er=Math.round(v)},
    decay:{lab:'Decay',min:0.2,max:6,log:1,fmt:v=>v.toFixed(v<1?2:1)+' s',set:v=>S.decay=v<1?Math.round(v*20)/20:Math.round(v*10)/10},
    damp:{lab:'Damp',min:1000,max:20000,log:1,fmt:v=>v>=19999?'Off':fHz(v),set:v=>S.damp=v>19000?20000:Math.round(v/100)*100},
    diff:{lab:'Diffusion',min:0,max:0.8,fmt:v=>Math.round(v/0.8*100)+'%',set:v=>S.diff=Math.round(v*40)/40},
    mod:{lab:'Mod',min:0,max:1,fmt:v=>Math.round(v*100)+'%',set:v=>S.mod=Math.round(v*20)/20},
    mix:{lab:'Mix',min:0,max:1,fmt:v=>Math.round(v*100)+'%',set:v=>S.mix=Math.round(v*20)/20}};
  const IDS=['pre','size','er','decay','damp','diff','mod','mix'];
  const norm=(d,v)=>d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){if(self.SN_KNOB)return SN_KNOB(r);const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,Rr=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+Rr*Math.cos(a0)} ${26+Rr*Math.sin(a0)} A${Rr} ${Rr} 0 ${l} 1 ${26+Rr*Math.cos(a)} ${26+Rr*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  function ui(){$('#v-k').innerHTML=IDS.map(id=>{const d=KD[id],v=S[id];return `<div class="sn-knob ${S.hot.includes(id)?'hot':''}" data-k="${id}">${knobSVG(norm(d,v))}<label>${d.lab}</label><span class="val">${d.fmt(v)}</span></div>`;}).join('');
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const id=el.parentNode.dataset.k;el.setAttribute('aria-label',KD[id].lab);el.setAttribute('aria-valuetext',KD[id].fmt(S[id]));});
    $('#v-src').value=S.src;$('#v-src').classList.toggle('hot',S.hot.includes('src'));$('#v-byp').setAttribute('aria-pressed',S.byp);}
  const coreP=()=>({pre:S.pre,size:S.size,er:S.er,decay:S.decay,damp:S.damp,diff:S.diff,mod:S.mod,lc:S.lc});
  // impulse response with the real core
  async function calc(){await loadCore();const fs=48000,sec=Math.min(6.5,S.pre/1000+S.decay*1.25+0.15),n=Math.round(fs*sec);
    const run=(o,len)=>{const c=new self.SNRevCore(fs);c.set(o);const m=new Float32Array(len);for(let i=0;i<len;i++){const [a,b]=c.step(i?0:1,i?0:1);m[i]=(a+b)*0.5;}return m;};
    const all=run(coreP(),n),ne=Math.round(fs*0.25),erOnly=run({...coreP(),tl:0},ne);
    const d=edc(all),rt=rt60(d,fs,-5,-35),bands=[125,500,2000,8000].map(f=>{const db=edc(bandpass(all,fs,f));return {f,rt:rt60(db,fs,-5,-25)};});
    let first=-1;for(let i=0;i<erOnly.length;i++)if(Math.abs(erOnly[i])>1e-4){first=i;break;}
    R={all,erOnly,d,rt,bands,fs,first:first/fs*1000};draw();now();}
  function clickBuf(){const sr=ctx.sampleRate,b=ctx.createBuffer(2,sr*3,sr);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<60;i++)d[Math.round(sr*0.05)+i]=Math.sin(i/60*Math.PI)*0.9*Math.sin(2*Math.PI*1500*i/sr+0.5)*Math.exp(-i/30);}return b;}
  function post(){if(node)node.port.postMessage({...coreP(),mix:S.mix,byp:S.byp});}
  function setSrc(){if(!ctx||curSrc===S.src)return;curSrc=S.src;if(src){try{src.stop();}catch(e){}src.disconnect();}src=ctx.createBufferSource();src.buffer=S.src==='click'?clickBuf():stems[S.src];src.loop=true;src.connect(node);src.start();}
  async function start(){if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();await ctx.audioWorklet.addModule('/note-kit/engines/rev-core.js');await ctx.audioWorklet.addModule('/note-kit/engines/rev-worklet.js');stems=SNStems.make(ctx);
      node=new AudioWorkletNode(ctx,'sn-rev',{numberOfInputs:1,outputChannelCount:[2]});node.connect(SNMon.out(ctx,SNMon.pageTrim()));node.port.onmessage=e=>{wet=e.data.wet;};post();setSrc();}
    await ctx.resume();playing=true;$('#v-play').innerHTML='■ '+T('停止','Stop');$('#v-play').classList.add('on');loop();}
  function stop(){if(ctx)ctx.suspend();playing=false;cancelAnimationFrame(raf);$('#v-play').innerHTML='▶ '+T('再生','Play');$('#v-play').classList.remove('on');draw();now();}
  function toggle(){playing?stop():start();}
  function loop(){now();raf=requestAnimationFrame(loop);}
  const mono='font-family="IBM Plex Mono,monospace"';
  const LC=SNLOC(svg);
  function draw(){const r=svg.getBoundingClientRect(),W=Math.max(320,r.width),H=Math.max(260,r.height);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const t1=20,b1=t1+(H-50)*0.56,t2=b1+34,b2=H-20,XA=44,XB=Math.round(W*0.36),XC=XB+46,XD=W-16;let h='';
    const lab=(x,y,s,c='#776d60',a='start')=>`<text x="${x}" y="${y}" font-size="10.5" fill="${c}" text-anchor="${a}">${s}</text>`;
    // top left: first 250 ms, linear
    LC.clear(W);LC.set('early',XA,t1,XB-XA,b1-t1);LC.set('whole',XC,t1,XD-XC,b1-t1);
    const mid=(t1+b1)/2;h+=`<rect x="${XA}" y="${t1}" width="${XB-XA}" height="${b1-t1}" fill="#ffffff" stroke="#d2c6af"/><line x1="${XA}" x2="${XB}" y1="${mid}" y2="${mid}" stroke="#e2d9c6"/>`;
    h+=lab(XA+6,t1+13,T('最初の 250 ms（青＝初期反射、水色＝テール）','First 250 ms (blue = early reflections, dark = tail)'));
    if(R){const fs=R.fs,n=Math.round(fs*0.25),tx=i=>XA+i/n*(XB-XA),A=(b1-t1)/2-18,px=Math.max(1,Math.floor(n/(XB-XA)));
      let pk=1e-6;for(let i=1;i<n;i++)pk=Math.max(pk,Math.abs(R.all[i]));const sc=A/pk;
      for(const [arr,col,w] of [[R.all,'#2b2722',1],[R.erOnly,'#2f5d8a',1.4]]){let p='';for(let i=0;i<n;i+=px){let mx=0,mn=0;for(let j=i;j<Math.min(n,i+px);j++){const v=arr[j]||0;if(v>mx)mx=v;if(v<mn)mn=v;}const x=tx(i).toFixed(1);p+=`M${x} ${(mid-mx*sc).toFixed(1)}L${x} ${(mid-mn*sc+0.01).toFixed(1)}`;}h+=`<path d="${p}" stroke="${col}" stroke-width="${w}" fill="none"/>`;}
      const xp=tx(S.pre/1000*fs);h+=`<line x1="${XA}" x2="${xp}" y1="${b1-10}" y2="${b1-10}" stroke="#a5472a" stroke-width="2"/>${lab(XA+4,b1-14,'Pre '+Math.round(S.pre)+' ms','#a5472a')}`;
      for(const t of [0,50,100,150,200,250])h+=`<text x="${tx(t/1000*fs)}" y="${b1+12}" font-size="9.5" text-anchor="middle" fill="#8a7f70" ${mono}>${t}</text>`;}
    // top right: whole response, dB
    const tmax=R?R.all.length/R.fs:2,txx=t=>XC+t/tmax*(XD-XC),dy=d=>t1+(-Math.max(-72,Math.min(0,d)))/72*(b1-t1);
    h+=`<rect x="${XC}" y="${t1}" width="${XD-XC}" height="${b1-t1}" fill="#ffffff" stroke="#d2c6af"/>`;
    for(const d of [0,-20,-40,-60])h+=`<line x1="${XC}" x2="${XD}" y1="${dy(d)}" y2="${dy(d)}" stroke="${d===-60?'#a5472a':'#eee7d8'}" ${d===-60?'stroke-dasharray="4 3"':''}/><text x="${XC-5}" y="${dy(d)+3}" font-size="9.5" text-anchor="end" fill="#8a7f70" ${mono}>${d}</text>`;
    h+=lab(XD-6,t1+13,T('全体（dB）。灰＝響きの大きさ、赤＝エネルギーの減り方。−60 dB に届く時間＝RT60','Whole response (dB). Grey = level, red = energy decay. Time to reach −60 dB = RT60'),'#776d60','end');
    if(R){const fs=R.fs,n=R.all.length,px=Math.max(1,Math.floor(n/(XD-XC)));let pk=1e-9;for(const v of R.all)pk=Math.max(pk,Math.abs(v));
      let p=`M${XC} ${dy(-80)}`;for(let i=0;i<n;i+=px){let m=0;for(let j=i;j<Math.min(n,i+px);j++)m=Math.max(m,Math.abs(R.all[j]));p+=`L${txx(i/fs).toFixed(1)} ${dy(20*Math.log10(m/pk+1e-9)).toFixed(1)}`;}
      h+=`<path d="${p}L${XD} ${dy(-80)}Z" fill="#cfc4b0" fill-opacity="0.55" stroke="none"/>`;
      let q='';for(let i=0;i<n;i+=px)q+=`${q?'L':'M'}${txx(i/fs).toFixed(1)} ${dy(R.d[i]).toFixed(1)}`;h+=`<path d="${q}" fill="none" stroke="#a5472a" stroke-width="2"/>`;
      if(isFinite(R.rt)){const x=txx(S.pre/1000+R.rt);if(x<XD)LC.set('rt',x-8,t1+20,16,b1-t1-20);if(x<XD)h+=`<line x1="${x}" x2="${x}" y1="${t1+20}" y2="${b1}" stroke="#a5472a" stroke-dasharray="3 3"/>${lab(x+5,dy(-60)+15,'RT60 '+R.rt.toFixed(2)+' s','#a5472a')}`;}
      const step=tmax>3?1:tmax>1.2?0.5:0.25;for(let t=0;t<=tmax+1e-6;t+=step)h+=`<text x="${txx(t)}" y="${b1+12}" font-size="9.5" text-anchor="middle" fill="#8a7f70" ${mono}>${t.toFixed(step<1?2:0)} s</text>`;}
    // bottom left: RT60 per band
    const XE=Math.round(W*0.42),bx0=XA,bw=(XE-XA)/4;h+=lab(XA,t2-8,T('帯域ごとの RT60（点線＝Decay の設定）','RT60 per band (dotted = Decay setting)'));
    LC.set('bands',XA,t2-20,XE-XA,b2-t2+34);const rmax=Math.max(1,S.decay*1.25),ry=v=>b2-Math.min(1,v/rmax)*(b2-t2-6);
    h+=`<line x1="${XA}" x2="${XE}" y1="${b2}" y2="${b2}" stroke="#c9bda6"/><line x1="${XA}" x2="${XE}" y1="${ry(S.decay)}" y2="${ry(S.decay)}" stroke="#2b2722" stroke-dasharray="3 3"/>`;
    if(R)R.bands.forEach((b,k)=>{const x=bx0+k*bw+bw*0.22,w=bw*0.56,v=isFinite(b.rt)?b.rt:0,hot=S.hot.includes('damp')&&b.f>=2000;
      h+=`<rect x="${x}" y="${ry(v)}" width="${w}" height="${b2-ry(v)}" fill="${hot?'#a5472a':'#2f5d8a'}" opacity="${hot?0.85:0.7}"/><text x="${x+w/2}" y="${ry(v)+14}" font-size="10" text-anchor="middle" fill="#fff" ${mono}>${v.toFixed(2)} s</text><text x="${x+w/2}" y="${b2+12}" font-size="9.5" text-anchor="middle" fill="#8a7f70" ${mono}>${fHz(b.f).replace(' ','')}</text>`;});
    // bottom right: signal flow
    LC.set('flow',XE+36,t2-20,XD-XE-36,b2-t2+22);const fx0=XE+40,fx1=XD,fw=fx1-fx0,fy=t2+4,fh=b2-fy,bh=Math.min(34,fh*0.28),on=ks=>ks.some(k=>S.hot.includes(k));
    const box=(x,y,w,txt,ks,sub='')=>`<rect x="${x}" y="${y}" width="${w}" height="${bh}" rx="3" fill="${on(ks)?'#f3dcc9':'#ffffff'}" stroke="${on(ks)?'#a5472a':'#c4ad82'}" stroke-width="${on(ks)?2:1}"/><text x="${x+w/2}" y="${y+bh/2+(sub?-2:4)}" font-size="11" text-anchor="middle" fill="#2b2722">${txt}</text>${sub?`<text x="${x+w/2}" y="${y+bh/2+11}" font-size="9" text-anchor="middle" fill="#776d60">${sub}</text>`:''}`;
    const ar=(x1,y1,x2,y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8a7f70" stroke-width="1.2" marker-end="url(#v-ar)"/>`;
    h+=`<defs><marker id="v-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#8a7f70"/></marker></defs>`;
    h+=lab(fx0,t2-8,T('信号の流れ（いま触っている所に色）','Signal flow (the part you are touching is marked)'));
    const yA=fy+4,yB=fy+fh-bh-6,u=fw/100,cy=y=>y+bh/2;
    h+=box(fx0,(yA+yB)/2,u*12,T('入力','In'),['src']);
    h+=box(fx0+u*17,(yA+yB)/2,u*15,'Pre-delay',['pre']);
    h+=box(fx0+u*38,yA,u*24,T('初期反射','Early ref.'),['er','size'],T('10本のタップ','10 taps'));
    h+=box(fx0+u*38,yB,u*17,'Diffuser',['diff'],T('オールパス×4','all-pass ×4'));
    h+=box(fx0+u*59,yB,u*25,T('遅延×8＋行列','8 delays + matrix'),['decay','size','mod'],'Decay / Mod');
    h+=box(fx0+u*59,yB-bh-14,u*25,'Damp',['damp'],T('ループ内の高域カット','high cut in the loop'));
    h+=box(fx0+u*89,(yA+yB)/2,u*11,T('出力','Out'),['mix']);
    h+=ar(fx0+u*12,cy((yA+yB)/2),fx0+u*17,cy((yA+yB)/2));
    h+=ar(fx0+u*32,cy((yA+yB)/2)-4,fx0+u*38,cy(yA))+ar(fx0+u*32,cy((yA+yB)/2)+4,fx0+u*38,cy(yB));
    h+=ar(fx0+u*55,cy(yB),fx0+u*59,cy(yB));
    h+=ar(fx0+u*62,cy(yA),fx0+u*89,cy((yA+yB)/2)-4)+ar(fx0+u*84,cy(yB),fx0+u*89,cy((yA+yB)/2)+4);
    // feedback loop: matrix → damp → back into the delays
    h+=`<path d="M${fx0+u*84} ${cy(yB)-6} C${fx0+u*88} ${cy(yB)-6} ${fx0+u*88} ${cy(yB-bh-14)} ${fx0+u*84+1} ${cy(yB-bh-14)}" fill="none" stroke="#a5472a" stroke-width="1.2" marker-end="url(#v-ar)"/>`;
    h+=`<path d="M${fx0+u*59} ${cy(yB-bh-14)} C${fx0+u*56} ${cy(yB-bh-14)} ${fx0+u*56} ${cy(yB)-6} ${fx0+u*59-1} ${cy(yB)-6}" fill="none" stroke="#a5472a" stroke-width="1.2" marker-end="url(#v-ar)"/>`;
    h+=`<text x="${fx0+u*71.5}" y="${yB+bh+12}" font-size="9.5" text-anchor="middle" fill="#a5472a">${T('フィードバック（回るたびに Decay 分だけ小さく）','feedback (quieter each pass, set by Decay)')}</text>`;
    svg.innerHTML=h;}
  function now(){let t=`Pre-delay <b>${Math.round(S.pre)} ms</b> / Size <b>×${S.size.toFixed(2)}</b> / Decay <b>${KD.decay.fmt(S.decay)}</b>`;
    if(R){if(R.first>=0)t+=`<br>${T('最初の反射','First reflection')} <b>${R.first.toFixed(1)} ms</b>`;if(isFinite(R.rt))t+=`　RT60 ${T('実測','measured')} <b>${R.rt.toFixed(2)} s</b>`;
      const lo=R.bands[0].rt,hi=R.bands[3].rt;if(isFinite(lo)&&isFinite(hi))t+=`<br>125 Hz <b>${lo.toFixed(2)} s</b> / 8 kHz <b>${hi.toFixed(2)} s</b>${hi<lo*0.8?T('（高域ほど早く消える）',' (highs die sooner)'):''}`;}
    if(S.byp)t+=T('　<b>Bypass 中</b>','  <b>Bypassed</b>');
    $('#v-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  let kd=null,tm=0;
  function changed(){ui();post();if(ctx)setSrc();clearTimeout(tm);tm=setTimeout(calc,kd?120:0);now();}
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k;kd={id,y:e.clientY,r:norm(KD[id],S[id])};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;KD[kd.id].set(denorm(KD[kd.id],kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180)));changed();});
  addEventListener('pointerup',()=>{if(kd){kd=null;calc();}});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];d.set(denorm(d,norm(d,S[id])-Math.sign(e.deltaY)*0.01));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];d.set(denorm(d,norm(d,S[id])+s*0.01));changed();root.querySelector(`[data-k="${id}"] svg`).focus();});
  $('#v-src').addEventListener('change',e=>{S.src=e.target.value;changed();});
  $('#v-byp').addEventListener('click',()=>{S.byp=!S.byp;changed();});
  $('#v-play').addEventListener('click',()=>toggle());
  $('#v-reset').addEventListener('click',()=>step&&apply(step));
  addEventListener('resize',()=>draw());
  function apply(st){step=st;S={...DEF,...(st.state||{}),hot:st.hot||[]};changed();}
  self.__rv={get st(){return S},changed,get R(){return R},get wet(){return wet}};
  return {read:()=>({...S}),apply,toggle,locate:LC.locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.rev={mount};
})();
