// Study Note — filter lab (Advanced 1 EQ internals, Advanced 2 phase and all-pass).
// One or two filter bands (Web Audio biquads, RBJ cookbook) on a looping stem or a click train.
// Display: magnitude (top), phase (middle) and impulse response (bottom). The response shown is the whole
// path: (1 − Mix)·dry + Mix·filtered, so an all-pass mixed with the dry signal shows its notch.
// Linear phase: the magnitude of the biquads is turned into a symmetric FIR (zero phase, then delayed by N/2).
// Note: for Web Audio high-pass / low-pass biquads, Q is in dB (Butterworth 0.7071 = −3.01 dB).
(function(){
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const TYPES={peaking:['ピーキング','Peak'],lowshelf:['ローシェルフ','Low shelf'],highshelf:['ハイシェルフ','High shelf'],highpass:['ハイパス','High-pass'],lowpass:['ローパス','Low-pass'],allpass:['オールパス','All-pass']};
const SRCS={click:['クリック（インパルス）','Click (impulse)'],drums:['ドラム','Drums'],bass:['ベース','Bass'],lead:['リード','Lead'],keys:['キーボード','Keys'],mix:['2MIX（4トラックのミックス）','2-mix (4-track mix)']};
const NF=4096;
function fft(re,im,inv){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
  for(let len=2;len<=n;len<<=1){const a=(inv?2:-2)*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<len/2;k++){const ur=re[i+k],ui=im[i+k],vr=re[i+k+len/2]*cr-im[i+k+len/2]*ci,vi=re[i+k+len/2]*ci+im[i+k+len/2]*cr;re[i+k]=ur+vr;im[i+k]=ui+vi;re[i+k+len/2]=ur-vr;im[i+k+len/2]=ui-vi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}
  if(inv)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}}
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja,TY=C.types||Object.keys(TYPES);
  const DEF={src:'drums',bands:[{type:'peaking',f:1000,g:6,q:1,slope:12}],sel:0,lin:false,mix:1,lfo:false,byp:false};
  let S=JSON.parse(JSON.stringify({...DEF,hot:[]})),step=null,ctx=null,playing=false,raf=0,nodes=[],srcN=null,stems=null,ir=null,irBusy=false,irAgain=false,pk=0,pkH=0,lfoT=0;
  let G={};
  root.innerHTML=`
  <div class="sn-bar"><h2>${C.mode==='ap'?T('オールパスと位相','All-pass and phase'):T('EQ の中身（振幅・位相・インパルス）','Inside an EQ (level, phase, impulse)')}</h2>
    <button class="sn-btn pri" id="e-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="e-byp" type="button" aria-pressed="false">Bypass</button>
    <select id="e-src" aria-label="${T('音源','Source')}">${(C.srcs||Object.keys(SRCS)).map(k=>`<option value="${k}">${SRCS[k][L==='en'?1:0]}</option>`).join('')}</select>
    <span class="sn-sp"></span>
    <button class="sn-btn" id="e-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp mx"><svg id="e-g" aria-label="${T('周波数特性・位相・インパルス応答','Response, phase and impulse')}"></svg></div>
  <div class="sn-strip">
    <div class="sn-grp"><small id="e-bl">Band</small><div class="sn-knobs" id="e-k"></div></div>
    <div class="sn-grp"><small>Type</small><div class="sn-bands" id="e-ty"></div></div>
    <div class="sn-grp"><small>${T('方式','Mode')}</small><div class="sn-bands" id="e-md"></div></div>
    <div class="sn-now" id="e-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#e-g');
  const band=()=>S.bands[S.sel];
  const hasG=t=>t==='peaking'||t==='lowshelf'||t==='highshelf',hasQ=t=>t!=='lowshelf'&&t!=='highshelf';
  const KD={f:{lab:'Freq',min:20,max:20000,log:1,fmt:fHz,get:b=>b.f,set:(b,v)=>b.f=Math.round(v)},
    g:{lab:'Gain',min:-18,max:18,fmt:v=>(v>0?'+':v<0?'−':'')+Math.abs(v)+' dB',get:b=>b.g,set:(b,v)=>b.g=Math.round(v*2)/2},
    q:{lab:'Q',min:0.3,max:12,log:1,fmt:v=>v.toFixed(v<1?2:1),get:b=>b.q,set:(b,v)=>b.q=Math.round(v*100)/100},
    mix:{lab:'Mix',min:0,max:1,fmt:v=>Math.round(v*100)+'%',get:()=>S.mix,set:(b,v)=>S.mix=Math.round(v*20)/20}};
  const norm=(d,v)=>d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){if(self.SN_KNOB)return SN_KNOB(r);const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  function ui(){const b=band(),ids=['f'].concat(hasG(b.type)?['g']:[]).concat(hasQ(b.type)&&!(b.type==='highpass'||b.type==='lowpass')||b.type==='allpass'||b.type==='peaking'?['q']:[]).concat(C.mix?['mix']:[]);
    $('#e-bl').textContent=S.bands.length>1?`Band ${S.sel+1}`:'Band';
    $('#e-k').innerHTML=(S.bands.length>1?`<div class="sn-bands" style="flex-direction:row">${S.bands.map((x,i)=>`<button type="button" class="sn-btn" data-b="${i}" aria-pressed="${i===S.sel}">${i+1}</button>`).join('')}</div>`:'')+ids.map(id=>{const d=KD[id],v=d.get(b);return `<div class="sn-knob ${S.hot.includes(id)?'hot':''}" data-k="${id}">${knobSVG(norm(d,v))}<label>${d.lab}</label><span class="val">${d.fmt(v)}</span></div>`;}).join('');
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const d=KD[el.parentNode.dataset.k];el.setAttribute('aria-label',d.lab);el.setAttribute('aria-valuetext',d.fmt(d.get(band())));});
    $('#e-ty').innerHTML=TY.map(k=>`<button type="button" class="sn-btn ${S.hot.includes('type')?'hot':''}" data-ty="${k}" aria-pressed="${b.type===k}">${TYPES[k][L==='en'?1:0]}</button>`).join('');
    let md='';if(b.type==='highpass'||b.type==='lowpass')md+=[12,24].map(k=>`<button type="button" class="sn-btn ${S.hot.includes('slope')?'hot':''}" data-sl="${k}" aria-pressed="${(b.slope||12)===k}">${k} dB/oct</button>`).join('');
    if(C.lin)md+=`<button type="button" class="sn-btn ${S.hot.includes('lin')?'hot':''}" data-lin="0" aria-pressed="${!S.lin}">${T('最小位相（普通）','Minimum phase')}</button><button type="button" class="sn-btn ${S.hot.includes('lin')?'hot':''}" data-lin="1" aria-pressed="${S.lin}">${T('リニアフェイズ','Linear phase')}</button>`;
    if(C.lfo)md+=`<button type="button" class="sn-btn ${S.hot.includes('lfo')?'hot':''}" data-lfo="1" aria-pressed="${S.lfo}">${T('Freq を揺らす（LFO）','Sweep Freq (LFO)')}</button>`;
    $('#e-md').innerHTML=md||'—';$('#e-md').parentNode.style.display=md?'':'none';
    $('#e-src').value=S.src;$('#e-src').classList.toggle('hot',S.hot.includes('src'));$('#e-byp').setAttribute('aria-pressed',S.byp);}
  // ---- audio ----
  function clickBuf(){const sr=ctx.sampleRate,b=ctx.createBuffer(2,sr,sr);for(let c=0;c<2;c++){const d=b.getChannelData(c);d[Math.round(sr*0.1)]=0.9;d[Math.round(sr*0.6)]=0.9;}return b;}
  let dryG,wetG,dly,conv,inN,outN,an;
  function build(){if(!ctx)return;for(const n of nodes)n.disconnect();nodes=[];inN.disconnect();
    for(const b of S.bands){const k=(b.type==='highpass'||b.type==='lowpass')&&b.slope===24?2:1;for(let i=0;i<k;i++){const n=ctx.createBiquadFilter();n.type=b.type;n.frequency.value=b.f;n.Q.value=(b.type==='highpass'||b.type==='lowpass')?20*Math.log10(k===2?[0.5412,1.3066][i]:0.7071):b.q;n.gain.value=b.g||0;nodes.push(n);}}
    inN.connect(dryG);
    if(S.lin){conv.buffer=linIR();inN.connect(conv);dly.delayTime.value=(NF/2)/ctx.sampleRate;}else{let p=inN;for(const n of nodes){p.connect(n);p=n;}p.connect(wetG);dly.delayTime.value=0;}
    const w=S.byp?0:S.mix;wetG.gain.value=w;dryG.gain.value=S.byp?1:1-S.mix;}
  function linIR(){const fs=ctx.sampleRate,M=NF/2+1,fr=new Float32Array(M);for(let i=0;i<M;i++)fr[i]=i*fs/NF;fr[0]=1;
    const mag=new Float32Array(M).fill(1),m=new Float32Array(M),p=new Float32Array(M);for(const n of nodes){n.getFrequencyResponse(fr,m,p);for(let i=0;i<M;i++)mag[i]*=m[i];}
    const re=new Float32Array(NF),im=new Float32Array(NF);for(let i=0;i<M;i++){re[i]=mag[i];if(i>0&&i<NF/2)re[NF-i]=mag[i];}fft(re,im,true);
    const b=ctx.createBuffer(1,NF,fs),d=b.getChannelData(0);for(let i=0;i<NF;i++){const j=(i+NF/2)%NF,w=0.5-0.5*Math.cos(2*Math.PI*i/(NF-1));d[i]=re[j]*w;}return b;}
  function setSrc(){if(!ctx)return;if(srcN){try{srcN.stop();}catch(e){}srcN.disconnect();}srcN=ctx.createBufferSource();srcN.buffer=S.src==='click'?clickBuf():stems[S.src];srcN.loop=true;srcN.connect(inN);srcN.start();G.src=S.src;}
  async function start(){if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();stems=SNStems.make(ctx);{const b=ctx.createBuffer(2,stems.len,stems.sr);for(let c=0;c<2;c++){const o=b.getChannelData(c);for(const [k,g] of [['drums',0.6],['bass',0.4],['keys',0.3],['lead',0.4]]){const d=stems[k].getChannelData(c);for(let i=0;i<stems.len;i++)o[i]+=d[i]*g;}}stems.mix=b;}
      inN=ctx.createGain();dryG=ctx.createGain();wetG=ctx.createGain();dly=ctx.createDelay(1);conv=ctx.createConvolver();conv.normalize=false;outN=ctx.createGain();an=ctx.createAnalyser();an.fftSize=2048;
      dryG.connect(dly);dly.connect(outN);conv.connect(wetG);wetG.connect(outN);outN.connect(an);an.connect(SNMon.out(ctx,SNMon.pageTrim()));build();setSrc();calcIR();calcPeak();}
    else if(G.src!==S.src)setSrc();
    await ctx.resume();playing=true;$('#e-play').innerHTML='■ '+T('停止','Stop');$('#e-play').classList.add('on');loop();}
  function stop(){if(ctx)ctx.suspend();playing=false;cancelAnimationFrame(raf);$('#e-play').innerHTML='▶ '+T('再生','Play');$('#e-play').classList.remove('on');draw();now();}
  function toggle(){playing?stop():start();}
  const td=new Float32Array(2048);
  function loop(){if(S.lfo&&nodes.length){lfoT+=1/60;const f=Math.exp(Math.log(200)+(Math.log(3000)-Math.log(200))*(0.5-0.5*Math.cos(2*Math.PI*0.25*lfoT)));band().f=Math.round(f);for(const n of nodes)n.frequency.value=f;}
    an.getFloatTimeDomainData(td);let m=0;for(const v of td)m=Math.max(m,Math.abs(v));pk=Math.max(m,pk*0.995);
    draw();now();raf=requestAnimationFrame(loop);}
  function chain(oc,s,wg){let p=s;for(const b2 of S.bands){const k=(b2.type==='highpass'||b2.type==='lowpass')&&b2.slope===24?2:1;for(let i=0;i<k;i++){const n=oc.createBiquadFilter();n.type=b2.type;n.frequency.value=b2.f;n.Q.value=(b2.type==='highpass'||b2.type==='lowpass')?20*Math.log10(k===2?[0.5412,1.3066][i]:0.7071):b2.q;n.gain.value=b2.g||0;p.connect(n);p=n;}}p.connect(wg);}
  // peak of the whole loop through the current path (and dry), rendered offline so it does not depend on timing
  let lp=null,lpBusy=false,lpAgain=false;
  async function calcPeak(){if(!ctx||S.src==='click'||S.lin)return lp=null;if(lpBusy){lpAgain=true;return;}lpBusy=true;const buf=stems[S.src],fs=buf.sampleRate,oc=new OfflineAudioContext(1,buf.length,fs);
    const s=oc.createBufferSource(),c=oc.createBuffer(1,buf.length,fs),a=buf.getChannelData(0),d=c.getChannelData(0);d.set(a);s.buffer=c;const dg=oc.createGain(),wg=oc.createGain();dg.gain.value=1-S.mix;wg.gain.value=S.mix;s.connect(dg);chain(oc,s,wg);dg.connect(oc.destination);wg.connect(oc.destination);s.start();
    const r=(await oc.startRendering()).getChannelData(0);let m=0,m0=0;for(let i=0;i<r.length;i++){m=Math.max(m,Math.abs(r[i]));m0=Math.max(m0,Math.abs(a[i]));}
    lp={wet:20*Math.log10(m+1e-9),dry:20*Math.log10(m0+1e-9)};lpBusy=false;if(lpAgain){lpAgain=false;calcPeak();}else now();}
  // impulse response: render the real nodes offline
  async function calcIR(){if(irBusy){irAgain=true;return;}irBusy=true;const fs=(ctx&&ctx.sampleRate)||48000,len=Math.round(fs*0.06);
    const oc=new OfflineAudioContext(1,len+NF,fs),b=oc.createBuffer(1,len+NF,fs);b.getChannelData(0)[Math.round(fs*0.01)]=1;const s=oc.createBufferSource();s.buffer=b;
    const dg=oc.createGain(),wg=oc.createGain();dg.gain.value=S.byp?1:1-S.mix;wg.gain.value=S.byp?0:S.mix;
    if(S.lin&&ctx){const c=oc.createConvolver();c.normalize=false;const lb=linIR(),cb=oc.createBuffer(1,NF,fs);cb.copyToChannel(lb.getChannelData(0),0);c.buffer=cb;s.connect(c);c.connect(wg);const d=oc.createDelay(1);d.delayTime.value=(NF/2)/fs;s.connect(d);d.connect(dg);}
    else{chain(oc,s,wg);s.connect(dg);}
    dg.connect(oc.destination);wg.connect(oc.destination);s.start();const r=await oc.startRendering();const d=r.getChannelData(0);
    const off=S.lin?NF/2:0;ir={d:d.slice(off,off+len),fs,t0:0.01};irBusy=false;if(irAgain){irAgain=false;calcIR();}else if(!playing)draw();}
  // response of the whole path, computed from biquad coefficients (no audio needed)
  function resp(fr){const fs=(ctx&&ctx.sampleRate)||48000,n=fr.length,re=new Float32Array(n).fill(1),im=new Float32Array(n);
    for(const b of S.bands){const k=(b.type==='highpass'||b.type==='lowpass')&&b.slope===24?2:1;for(let j=0;j<k;j++){const q=(b.type==='highpass'||b.type==='lowpass')?(k===2?[0.5412,1.3066][j]:0.7071):b.q;const c=coef(b.type,b.f,b.g||0,q,fs);
      for(let i=0;i<n;i++){const w=2*Math.PI*fr[i]/fs,c1=Math.cos(w),s1=Math.sin(w),c2=Math.cos(2*w),s2=Math.sin(2*w);const nr=c.b0+c.b1*c1+c.b2*c2,ni=-(c.b1*s1+c.b2*s2),dr=1+c.a1*c1+c.a2*c2,di=-(c.a1*s1+c.a2*s2),dd=dr*dr+di*di;
        const hr=(nr*dr+ni*di)/dd,hi=(ni*dr-nr*di)/dd,r2=re[i]*hr-im[i]*hi;im[i]=re[i]*hi+im[i]*hr;re[i]=r2;}}}
    if(S.lin)for(let i=0;i<n;i++){re[i]=Math.hypot(re[i],im[i]);im[i]=0;}
    const w=S.byp?0:S.mix;for(let i=0;i<n;i++){re[i]=(1-w)+w*re[i];im[i]=w*im[i];}return {re,im};}
  function coef(t,f,g,Q,fs){const A=Math.pow(10,g/40),w=2*Math.PI*f/fs,cs=Math.cos(w),sn=Math.sin(w),al=sn/(2*Q);let b0,b1,b2,a0,a1,a2;
    if(t==='peaking'){b0=1+al*A;b1=-2*cs;b2=1-al*A;a0=1+al/A;a1=-2*cs;a2=1-al/A;}
    else if(t==='lowshelf'||t==='highshelf'){const sq=2*Math.sqrt(A)*(sn/2*Math.SQRT2); // shelf slope S = 1, as in Web Audio
      if(t==='lowshelf'){b0=A*((A+1)-(A-1)*cs+sq);b1=2*A*((A-1)-(A+1)*cs);b2=A*((A+1)-(A-1)*cs-sq);a0=(A+1)+(A-1)*cs+sq;a1=-2*((A-1)+(A+1)*cs);a2=(A+1)+(A-1)*cs-sq;}
      else{b0=A*((A+1)+(A-1)*cs+sq);b1=-2*A*((A-1)+(A+1)*cs);b2=A*((A+1)+(A-1)*cs-sq);a0=(A+1)-(A-1)*cs+sq;a1=2*((A-1)-(A+1)*cs);a2=(A+1)-(A-1)*cs-sq;}}
    else if(t==='highpass'){b0=(1+cs)/2;b1=-(1+cs);b2=(1+cs)/2;a0=1+al;a1=-2*cs;a2=1-al;}
    else if(t==='lowpass'){b0=(1-cs)/2;b1=1-cs;b2=(1-cs)/2;a0=1+al;a1=-2*cs;a2=1-al;}
    else{b0=1-al;b1=-2*cs;b2=1+al;a0=1+al;a1=-2*cs;a2=1-al;}
    return {b0:b0/a0,b1:b1/a0,b2:b2/a0,a1:a1/a0,a2:a2/a0};}
  let pkTxt=null;
  const LC=SNLOC(svg);
  function draw(){const r=svg.getBoundingClientRect(),W=Math.max(300,r.width),H=Math.max(260,r.height);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const fs=(ctx&&ctx.sampleRate)||48000,X0=48,X1=W-16,fx=f=>X0+Math.log(f/20)/Math.log(20000/20)*(X1-X0);
    const h1=(H-74)*0.42,h2=(H-74)*0.28,h3=(H-74)*0.30,y1=16,y2=y1+h1+16,y3=y2+h2+24;
    const N=300,fr=new Float32Array(N);for(let i=0;i<N;i++)fr[i]=20*Math.pow(1000,i/(N-1));const R=resp(fr);
    const gR=24,dy=d=>y1+h1/2-Math.max(-gR,Math.min(gR,d))/gR*(h1/2),py=p=>y2+h2/2-p/180*(h2/2);
    let h='';LC.clear(W);LC.set('amp',X0,y1,X1-X0,h1,fx);LC.set('phase',X0,y2,X1-X0,h2,fx);
    for(const f of [50,100,200,500,1000,2000,5000,10000])h+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="${y1}" y2="${y2+h2}" stroke="#eee7d8"/><text x="${fx(f)}" y="${y2+h2+10}" font-size="9.5" text-anchor="middle" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${fHz(f).replace(' ','')}</text>`;
    for(const d of [-24,-12,0,12,24])h+=`<line x1="${X0}" x2="${X1}" y1="${dy(d)}" y2="${dy(d)}" stroke="${d?'#eee7d8':'#c9bda6'}"/><text x="${X0-6}" y="${dy(d)+3}" font-size="9.5" text-anchor="end" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${d>0?'+':''}${d}</text>`;
    for(const p of [-180,-90,0,90,180])h+=`<line x1="${X0}" x2="${X1}" y1="${py(p)}" y2="${py(p)}" stroke="${p?'#eee7d8':'#c9bda6'}"/><text x="${X0-6}" y="${py(p)+3}" font-size="9.5" text-anchor="end" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${p}°</text>`;
    let pm='',pp='';for(let i=0;i<N;i++){const m=20*Math.log10(Math.hypot(R.re[i],R.im[i])+1e-9),ph=Math.atan2(R.im[i],R.re[i])*180/Math.PI;pm+=(i?' L':'M')+fx(fr[i]).toFixed(1)+' '+dy(m).toFixed(1);pp+=(i?' L':'M')+fx(fr[i]).toFixed(1)+' '+py(ph).toFixed(1);}
    h+=`<path d="${pm}" fill="none" stroke="#a5472a" stroke-width="2.2"/><path d="${pp}" fill="none" stroke="#2f5d8a" stroke-width="1.8"/>`;
    h+=`<text x="${X0+6}" y="${y1+12}" font-size="10.5" fill="#a5472a">${T('振幅（dB）','Level (dB)')}</text><text x="${X0+6}" y="${y2+12}" font-size="10.5" fill="#2f5d8a">${T('位相（度）','Phase (degrees)')}${S.lin?T('　リニアフェイズ：全帯域が同じだけ遅れる（'+(NF/2/fs*1000).toFixed(0)+' ms）ので、ずれは 0','  Linear phase: every band is delayed the same ('+(NF/2/fs*1000).toFixed(0)+' ms), so no shift'):''}</text>`;
    // impulse
    const tx0=X0,tx1=X1,tMin=-0.01,tMax=0.05,tx=t=>tx0+(t-tMin)/(tMax-tMin)*(tx1-tx0),iy=v=>y3+h3/2-Math.max(-1.2,Math.min(1.2,v))*(h3/2-8);
    LC.set('imp',tx0,y3,tx1-tx0,h3,t=>tx(t/1000));h+=`<rect x="${tx0}" y="${y3}" width="${tx1-tx0}" height="${h3}" fill="#ffffff" stroke="#d2c6af"/><line x1="${tx0}" x2="${tx1}" y1="${iy(0)}" y2="${iy(0)}" stroke="#c9bda6"/><line x1="${tx(0)}" x2="${tx(0)}" y1="${y3}" y2="${y3+h3}" stroke="#c9bda6" stroke-dasharray="3 3"/>`;
    for(const t of [0,0.01,0.02,0.03,0.04])h+=`<text x="${tx(t)}" y="${y3+h3+11}" font-size="9.5" text-anchor="middle" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${t*1000} ms</text>`;
    if(ir){const d=ir.d,fs2=ir.fs;let mx=1e-9;for(const v of d)mx=Math.max(mx,Math.abs(v));const sc=1/Math.max(1,mx);let p='';const n0=Math.round((ir.t0+tMin)*fs2),n1=Math.min(d.length,Math.round((ir.t0+tMax)*fs2)),st=Math.max(1,Math.floor((n1-n0)/(tx1-tx0)/1.5));
      for(let i=Math.max(0,n0);i<n1;i+=st){let a=d[i];for(let j=1;j<st&&i+j<n1;j++)if(Math.abs(d[i+j])>Math.abs(a))a=d[i+j];const v=a*sc;p+=(p?' L':'M')+tx(i/fs2-ir.t0).toFixed(1)+' '+iy(Math.sign(v)*Math.pow(Math.abs(v),0.35)).toFixed(1);}
      h+=`<path d="${p}" fill="none" stroke="#2b2722" stroke-width="1.3"/>`;}
    h+=`<text x="${tx0+6}" y="${y3+13}" font-size="10.5" fill="#776d60">${T('インパルス応答：0 ms の「パチッ」1回が、どう伸びるか（左にはみ出す＝プリリンギング。小さな揺れも見えるよう縦は圧縮）','Impulse response: how one click at 0 ms spreads (left of 0 = pre-ringing; vertical scale compressed to show small swings)')}</text>`;
    svg.innerHTML=h;}
  function now(){const b=band();let t=`${TYPES[b.type][L==='en'?1:0]} <b>${fHz(b.f)}${hasG(b.type)?' / '+KD.g.fmt(b.g):''}${b.type==='peaking'||b.type==='allpass'?' / Q '+KD.q.fmt(b.q):''}${(b.type==='highpass'||b.type==='lowpass')?' / '+(b.slope||12)+' dB/oct':''}</b>${S.lin?' / '+T('リニアフェイズ','Linear phase'):''}${C.mix&&S.mix<1?' / Mix '+Math.round(S.mix*100)+'%':''}${S.byp?T('　<b>Bypass 中</b>','  <b>Bypassed</b>'):''}`;
    const fr=new Float32Array([b.f]),R=resp(fr);t+=`<br>${T(fHz(b.f)+' での振幅','Level at '+fHz(b.f))} <b>${(()=>{const m=20*Math.log10(Math.hypot(R.re[0],R.im[0])+1e-12);return m<-100?'−∞':m.toFixed(1);})()} dB</b>　${T('位相','phase')} <b>${(Math.round(Math.atan2(R.im[0],R.re[0])*180/Math.PI)+0)}°</b>`;
    if(lp)t+=`<br>${T('ループ全体の最大ピーク','Loop peak')} <b>${S.byp?lp.dry.toFixed(1):lp.wet.toFixed(1)} dBFS</b>${S.byp?'':T('（Bypass では '+lp.dry.toFixed(1)+'）',' (Bypass: '+lp.dry.toFixed(1)+')')}`;
    $('#e-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  function changed(rebuild){ui();if(ctx){build();if(G.src!==S.src)setSrc();}calcIR();if(!kd)calcPeak();now();if(!playing)draw();}
  let kd=null;
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k;kd={id,y:e.clientY,r:norm(KD[id],KD[id].get(band()))};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;KD[kd.id].set(band(),denorm(KD[kd.id],kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180)));changed();});
  addEventListener('pointerup',()=>{if(kd){kd=null;calcPeak();}});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];d.set(band(),denorm(d,norm(d,d.get(band()))-Math.sign(e.deltaY)*0.01));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];d.set(band(),denorm(d,norm(d,d.get(band()))+s*0.01));changed();root.querySelector(`[data-k="${id}"] svg`).focus();});
  root.addEventListener('click',e=>{let b;
    if(b=e.target.closest('[data-ty]')){band().type=b.dataset.ty;changed();}
    else if(b=e.target.closest('[data-sl]')){band().slope=+b.dataset.sl;changed();}
    else if(b=e.target.closest('[data-lin]')){S.lin=b.dataset.lin==='1';changed();}
    else if(b=e.target.closest('[data-lfo]')){S.lfo=!S.lfo;changed();}
    else if(b=e.target.closest('[data-b]')){S.sel=+b.dataset.b;ui();now();}});
  $('#e-src').addEventListener('change',e=>{S.src=e.target.value;changed();});
  $('#e-byp').addEventListener('click',()=>{S.byp=!S.byp;changed();});
  $('#e-play').addEventListener('click',()=>toggle());
  $('#e-reset').addEventListener('click',()=>step&&apply(step));
  addEventListener('resize',()=>{if(!playing)draw();});
  function apply(st){step=st;S=JSON.parse(JSON.stringify({...DEF,...(st.state||{}),hot:st.hot||[]}));S.sel=Math.min(S.sel||0,S.bands.length-1);changed();}
  self.__fl={get lp(){return lp},get st(){return S},changed,get ir(){return ir},get pk(){return pk},resp:f=>resp(new Float32Array(f))};
  return {read:()=>{const b=S.bands[S.sel]||{};return {type:b.type,f:b.f,g:b.g,q:b.q,slope:b.slope||12,lin:S.lin?1:0,mix:S.mix};},apply,toggle,locate:LC.locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.filt={mount};
})();
