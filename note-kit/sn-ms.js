// Study Note — M/S panel (Advanced 3). A small stereo mix (stems with panning and a Haas-widened keys part)
// is encoded to Mid = (L+R)/2 and Side = (L−R)/2, one EQ band is applied to Stereo, Mid or Side, and the
// result is decoded back (L = M+S, R = M−S). Display: the EQ curve and live spectra of Mid and Side.
(function(){
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const TYPES={peaking:['ピーキング','Peak'],lowshelf:['ローシェルフ','Low shelf'],highshelf:['ハイシェルフ','High shelf'],highpass:['ハイパス','High-pass'],lowpass:['ローパス','Low-pass']};
const TGT={st:['ステレオ（L/R 両方）','Stereo (both)'],mid:['ミッドだけ','Mid only'],side:['サイドだけ','Side only']};
const LIS={st:['ステレオ','Stereo'],mid:['M だけ聴く','Mid solo'],side:['S だけ聴く','Side solo'],mono:['Mono','Mono']};
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja;
  const DEF={tgt:'side',lis:'st',band:{type:'highpass',f:150,g:0,q:0.71},sgain:0,byp:false};
  let S=JSON.parse(JSON.stringify({...DEF,hot:[]})),step=null,ctx=null,playing=false,raf=0,src=null,aM,aS,fM,fS,mM=0,mS=0;
  const probe=new OfflineAudioContext(1,1,48000),pn=probe.createBiquadFilter();
  root.innerHTML=`
  <div class="sn-bar"><h2>${T('M/S 処理（ミッドとサイド）','M/S processing (mid and side)')}</h2>
    <button class="sn-btn pri" id="m-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="m-byp" type="button" aria-pressed="false">Bypass</button>
    <span class="sn-sp"></span>
    <button class="sn-btn" id="m-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp mx"><svg id="m-g" aria-label="${T('EQ カーブと M/S のスペクトラム','EQ curve and M/S spectra')}"></svg></div>
  <div class="sn-strip">
    <div class="sn-grp"><small>EQ</small><div class="sn-knobs" id="m-k"></div></div>
    <div class="sn-grp"><small>Type</small><div class="sn-bands" id="m-ty"></div></div>
    <div class="sn-grp"><small>${T('かける場所','Apply to')}</small><div class="sn-bands" id="m-tg"></div></div>
    <div class="sn-grp"><small>${T('聴き方','Listen')}</small><div class="sn-bands" id="m-li"></div></div>
    <div class="sn-now" id="m-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#m-g'),B=()=>S.band;
  const hasG=t=>t==='peaking'||t==='lowshelf'||t==='highshelf';
  const KD={f:{lab:'Freq',min:20,max:20000,log:1,fmt:fHz,get:()=>B().f,set:v=>B().f=Math.round(v)},
    g:{lab:'Gain',min:-12,max:12,fmt:v=>(v>0?'+':v<0?'−':'')+Math.abs(v)+' dB',get:()=>B().g,set:v=>B().g=Math.round(v*2)/2},
    q:{lab:'Q',min:0.3,max:8,log:1,fmt:v=>v.toFixed(v<1?2:1),get:()=>B().q,set:v=>B().q=Math.round(v*100)/100},
    sgain:{lab:'Side',min:-12,max:6,fmt:v=>(v>0?'+':v<0?'−':'±')+Math.abs(v)+' dB',get:()=>S.sgain,set:v=>S.sgain=Math.round(v*2)/2}};
  const norm=(d,v)=>d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){if(self.SN_KNOB)return SN_KNOB(r);const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  function ui(){const b=B(),ids=['f'].concat(hasG(b.type)?['g']:[]).concat(b.type==='peaking'?['q']:[]).concat(['sgain']);
    $('#m-k').innerHTML=ids.map(id=>{const d=KD[id],v=d.get();return `<div class="sn-knob ${S.hot.includes(id)?'hot':''}" data-k="${id}">${knobSVG(norm(d,v))}<label>${d.lab}</label><span class="val">${d.fmt(v)}</span></div>`;}).join('');
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const d=KD[el.parentNode.dataset.k];el.setAttribute('aria-label',d.lab);el.setAttribute('aria-valuetext',d.fmt(d.get()));});
    const bt=(m,k,on,lab,hot)=>`<button type="button" class="sn-btn ${hot?'hot':''}" data-${m}="${k}" aria-pressed="${on}">${lab}</button>`;
    $('#m-ty').innerHTML=Object.keys(TYPES).map(k=>bt('ty',k,b.type===k,TYPES[k][L==='en'?1:0],S.hot.includes('type'))).join('');
    $('#m-tg').innerHTML=Object.keys(TGT).map(k=>bt('tg',k,S.tgt===k,TGT[k][L==='en'?1:0],S.hot.includes('tgt'))).join('');
    $('#m-li').innerHTML=Object.keys(LIS).map(k=>bt('li',k,S.lis===k,LIS[k][L==='en'?1:0],S.hot.includes('lis'))).join('');
    $('#m-byp').setAttribute('aria-pressed',S.byp);}
  // ---- a small stereo mix: drums C, hats 60% R, bass C, lead C, keys widened (Haas 14 ms) ----
  function mixBuf(){const st=SNStems.make(ctx),len=st.len,sr=st.sr,b=ctx.createBuffer(2,len,sr),oL=b.getChannelData(0),oR=b.getChannelData(1),hz=Math.round(sr*0.014);
    const add=(buf,g,pan,haas)=>{const l=buf.getChannelData(0),r=buf.getChannelData(1),gl=g*Math.cos((pan+1)*Math.PI/4)*Math.SQRT2,gr=g*Math.sin((pan+1)*Math.PI/4)*Math.SQRT2;
      for(let i=0;i<len;i++){oL[i]+=l[i]*gl;oR[i]+=(haas?(i>=hz?r[i-hz]:0):r[i])*gr;}};
    add(st.drums,0.7,0,0);add(st.hats,0.5,0.6,0);add(st.bass,0.45,0,0);add(st.lead,0.55,0,0);add(st.keys,0.5,0,1);
    let m=1e-9;for(let i=0;i<len;i++)m=Math.max(m,Math.abs(oL[i]),Math.abs(oR[i]));const g=0.5/m;for(let i=0;i<len;i++){oL[i]*=g;oR[i]*=g;}return b;}
  let nd={};
  function build(){if(!ctx)return;src.disconnect();for(const k in nd)if(nd[k].disconnect)nd[k].disconnect();
    const sp=ctx.createChannelSplitter(2),mg=ctx.createChannelMerger(2),g=v=>{const n=ctx.createGain();n.gain.value=v;return n;};
    const M=g(1),Sd=g(1),l2m=g(0.5),r2m=g(0.5),l2s=g(0.5),r2s=g(-0.5);
    sp.connect(l2m,0);sp.connect(r2m,1);sp.connect(l2s,0);sp.connect(r2s,1);l2m.connect(M);r2m.connect(M);l2s.connect(Sd);r2s.connect(Sd);
    const sg=g(S.byp?1:Math.pow(10,S.sgain/20));let mOut=M,sOut=Sd;Sd.connect(sg);sOut=sg;
    const mk=()=>{const n=ctx.createBiquadFilter();n.type=B().type;n.frequency.value=B().f;n.Q.value=B().type==='peaking'?B().q:(B().type==='highpass'||B().type==='lowpass')?-3.01:0.7071;n.gain.value=B().g||0;return n;};
    if(!S.byp){if(S.tgt!=='side'){const f=mk();mOut.connect(f);mOut=f;}if(S.tgt!=='mid'){const f=mk();sOut.connect(f);sOut=f;}}
    mOut.connect(aM);sOut.connect(aS);
    // decode, with listen options
    const lis=S.lis,mL=g(lis==='side'?0:1),mR=g(lis==='side'?0:1),sL=g(lis==='mid'||lis==='mono'?0:1),sR=g(lis==='mid'||lis==='mono'?0:lis==='side'?1:-1);
    mOut.connect(mL);mOut.connect(mR);sOut.connect(sL);sOut.connect(sR);mL.connect(mg,0,0);sL.connect(mg,0,0);mR.connect(mg,0,1);sR.connect(mg,0,1);
    src.connect(sp);mg.connect(SNMon.out(ctx,SNMon.pageTrim()));nd={sp,mg,M,Sd,sg,l2m,r2m,l2s,r2s,mL,mR,sL,sR,mOut,sOut};}
  async function start(){if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();src=ctx.createBufferSource();src.buffer=mixBuf();src.loop=true;
      aM=ctx.createAnalyser();aS=ctx.createAnalyser();aM.fftSize=aS.fftSize=8192;aM.smoothingTimeConstant=aS.smoothingTimeConstant=0.8;fM=new Float32Array(4096);fS=new Float32Array(4096);build();src.start();calcRatio();}
    await ctx.resume();playing=true;$('#m-play').innerHTML='■ '+T('停止','Stop');$('#m-play').classList.add('on');loop();}
  function stop(){if(ctx)ctx.suspend();playing=false;cancelAnimationFrame(raf);$('#m-play').innerHTML='▶ '+T('再生','Play');$('#m-play').classList.remove('on');draw();now();}
  function toggle(){playing?stop():start();}
  const tm=new Float32Array(8192),ts=new Float32Array(8192);
  function loop(){aM.getFloatTimeDomainData(tm);aS.getFloatTimeDomainData(ts);let a=0,b=0;for(let i=0;i<8192;i++){a+=tm[i]*tm[i];b+=ts[i]*ts[i];}mM=mM*0.9+a/8192*0.1;mS=mS*0.9+b/8192*0.1;draw();now();raf=requestAnimationFrame(loop);}
  let LOC={},LW=800,LFX=null;
  function locate(m){let r=LOC[m.k||'spec'];if(!r)return null;if(m.f!=null&&LFX){const f=Array.isArray(m.f)?m.f:[m.f/1.18,m.f*1.18],x0=LFX(Math.max(20,f[0])),x1=LFX(Math.min(20000,f[1]));r=[x0,r[1],x1-x0,r[3]];}
    if(m.y)r=[r[0],r[1]+r[3]*m.y[0],r[2],r[3]*(m.y[1]-m.y[0])];return {svg,W:LW,x:r[0],y:r[1],w:r[2],h:r[3]};}
  function draw(){const r=svg.getBoundingClientRect(),W=Math.max(300,r.width),H=Math.max(240,r.height);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const X0=48,X1=W-16,top=24,bot=H-28,fx=f=>X0+Math.log(f/20)/Math.log(20000/20)*(X1-X0),dy=d=>top+(-Math.max(-100,Math.min(-10,d))-10)/90*(bot-top),ey=d=>top+(bot-top)*0.18-d/12*(bot-top)*0.16;
    let h='';LW=W;LFX=fx;LOC={spec:[X0,dy(-10),X1-X0,bot-dy(-10)],eq:[X0,top,X1-X0,(bot-top)*0.36]};
    for(const f of [50,100,200,500,1000,2000,5000,10000])h+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="${top}" y2="${bot}" stroke="#eee7d8"/><text x="${fx(f)}" y="${bot+14}" font-size="10" text-anchor="middle" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${fHz(f).replace(' ','')}</text>`;
    for(const d of [-20,-40,-60,-80,-100])h+=`<line x1="${X0}" x2="${X1}" y1="${dy(d)}" y2="${dy(d)}" stroke="#eee7d8"/><text x="${X0-6}" y="${dy(d)+3}" font-size="10" text-anchor="end" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${d}</text>`;
    if(playing){aM.getFloatFrequencyData(fM);aS.getFloatFrequencyData(fS);const bw=ctx.sampleRate/8192,line=(fd)=>{let p='';for(let x=X0;x<=X1;x+=2){const f1=20*Math.pow(1000,(x-X0)/(X1-X0)),f2=20*Math.pow(1000,(x+2-X0)/(X1-X0));let m=-200;for(let j=Math.floor(f1/bw);j<=Math.max(Math.floor(f1/bw),Math.floor(f2/bw))&&j<fd.length;j++)if(fd[j]>m)m=fd[j];p+=(p?' L':'M')+x+' '+dy(m).toFixed(1);}return p;};
      h+=`<path d="${line(fM)}" fill="none" stroke="#8a8073" stroke-width="1.6"/><path d="${line(fS)}" fill="none" stroke="#2f5d8a" stroke-width="1.6"/>`;}
    // EQ curve, on its own scale at the top
    const N=240,fr=new Float32Array(N),mg=new Float32Array(N),ph=new Float32Array(N);for(let i=0;i<N;i++)fr[i]=20*Math.pow(1000,i/(N-1));
    pn.type=B().type;pn.frequency.value=B().f;pn.Q.value=B().type==='peaking'?B().q:(B().type==='highpass'||B().type==='lowpass')?-3.01:0.7071;pn.gain.value=B().g||0;pn.getFrequencyResponse(fr,mg,ph);
    let pe='';for(let i=0;i<N;i++)pe+=(i?' L':'M')+fx(fr[i]).toFixed(1)+' '+ey(S.byp?0:Math.max(-12,Math.min(12,20*Math.log10(mg[i]+1e-9)))).toFixed(1);
    h+=`<line x1="${X0}" x2="${X1}" y1="${ey(0)}" y2="${ey(0)}" stroke="#c9bda6" stroke-dasharray="2 4"/><path d="${pe}" fill="none" stroke="#a5472a" stroke-width="2.4"/>`;
    h+=`<text x="${X0}" y="${top-8}" font-size="10.5" fill="#776d60">${T('赤＝EQ カーブ（','Red = EQ curve (')}${TGT[S.tgt][L==='en'?1:0]}${T('）　灰＝ミッドのスペクトラム　青＝サイドのスペクトラム',')   grey = Mid spectrum   blue = Side spectrum')}</text>`;
    svg.innerHTML=h;}
  function now(){const b=B();let t=`${TYPES[b.type][L==='en'?1:0]} <b>${fHz(b.f)}${hasG(b.type)?' '+KD.g.fmt(b.g):''}</b> → <b>${TGT[S.tgt][L==='en'?1:0]}</b>${S.sgain?'　Side '+KD.sgain.fmt(S.sgain):''}　${T('聴き方','Listening')} <b>${LIS[S.lis][L==='en'?1:0]}</b>${S.byp?T('　<b>Bypass 中</b>','  <b>Bypassed</b>'):''}`;
    if(ratio!=null){const r=ratio;t+=`<br>${T('ループ全体のサイドの大きさ（ミッドに対して）','Side level vs Mid, whole loop')} <b>${r.toFixed(1)} dB</b>　${T('（大きいほど広い）','(higher = wider)')}`;}
    $('#m-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  // Side vs Mid over the whole loop, rendered offline so the number does not depend on where the loop is
  let ratio=null,rb=false,ra=false;
  async function calcRatio(){if(!ctx)return;if(rb){ra=true;return;}rb=true;const buf=src.buffer,oc=new OfflineAudioContext(2,buf.length,buf.sampleRate),s0=oc.createBufferSource();s0.buffer=buf;
    const sp=oc.createChannelSplitter(2),mg=oc.createChannelMerger(2),g=v=>{const n=oc.createGain();n.gain.value=v;return n;},M=g(1),Sd=g(1);
    const a=g(0.5),b=g(0.5),c=g(0.5),d=g(-0.5);s0.connect(sp);sp.connect(a,0);sp.connect(b,1);sp.connect(c,0);sp.connect(d,1);a.connect(M);b.connect(M);c.connect(Sd);d.connect(Sd);
    let mO=M,sO=g(S.byp?1:Math.pow(10,S.sgain/20));Sd.connect(sO);const mk=()=>{const n=oc.createBiquadFilter();n.type=B().type;n.frequency.value=B().f;n.Q.value=B().type==='peaking'?B().q:(B().type==='highpass'||B().type==='lowpass')?-3.01:0.7071;n.gain.value=B().g||0;return n;};
    if(!S.byp){if(S.tgt!=='side'){const f=mk();mO.connect(f);mO=f;}if(S.tgt!=='mid'){const f=mk();sO.connect(f);sO=f;}}
    mO.connect(mg,0,0);sO.connect(mg,0,1);mg.connect(oc.destination);s0.start();const r=await oc.startRendering(),m=r.getChannelData(0),sd=r.getChannelData(1);let em=0,es=0;for(let i=0;i<m.length;i++){em+=m[i]*m[i];es+=sd[i]*sd[i];}
    ratio=10*Math.log10(es/em);rb=false;if(ra){ra=false;calcRatio();}else now();}
  function changed(){ui();build();if(!kd)calcRatio();now();if(!playing)draw();}
  let kd=null;
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k;kd={id,y:e.clientY,r:norm(KD[id],KD[id].get())};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;KD[kd.id].set(denorm(KD[kd.id],kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180)));changed();});
  addEventListener('pointerup',()=>{if(kd){kd=null;calcRatio();}});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const d=KD[k.parentNode.dataset.k];d.set(denorm(d,norm(d,d.get())-Math.sign(e.deltaY)*0.01));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];d.set(denorm(d,norm(d,d.get())+s*0.01));changed();root.querySelector(`[data-k="${id}"] svg`).focus();});
  root.addEventListener('click',e=>{let b;if(b=e.target.closest('[data-ty]')){B().type=b.dataset.ty;changed();}else if(b=e.target.closest('[data-tg]')){S.tgt=b.dataset.tg;changed();}else if(b=e.target.closest('[data-li]')){S.lis=b.dataset.li;changed();}});
  $('#m-byp').addEventListener('click',()=>{S.byp=!S.byp;changed();});
  $('#m-play').addEventListener('click',()=>toggle());
  $('#m-reset').addEventListener('click',()=>step&&apply(step));
  addEventListener('resize',()=>{if(!playing)draw();});
  function apply(st){step=st;S=JSON.parse(JSON.stringify({...DEF,...(st.state||{}),hot:st.hot||[]}));changed();}
  self.__ms={get st(){return S},changed,get side(){return ratio},band:f=>{const a=new Float32Array([f]),m=new Float32Array(1),p=new Float32Array(1);return [mM,mS];}};
  return {read:()=>({tgt:S.tgt,lis:S.lis,type:S.band.type,f:S.band.f,g:S.band.g,q:S.band.q,sgain:S.sgain}),apply,toggle,locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.ms={mount};
})();
