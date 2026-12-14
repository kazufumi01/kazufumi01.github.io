// Study Note — small-mix engine. Every channel (5 tracks + 2 buses) has the same strip:
//   track: stem -> trim (Gain) -> EQ worklet -> strip worklet (sat, comp) -> fader -> pan -> mute/solo -> bus or mix
//   bus:   sum  ->              EQ worklet -> strip worklet            -> fader -> pan -> mute/solo -> mix
// The EQ / strip panels read the selected channel (before / after its processing); the mixer reads every channel after the fader.
(function(){
const base=document.currentScript?new URL('.',document.currentScript.src).href:'/note-kit/engines/';
const NAMES=['drums','hats','bass','keys','lead'],BUSES=['drbus','inbus'];
const db=v=>v<=-60?0:Math.pow(10,v/20);
function create(opt){
  const E={target:opt.target||'lead',bands:{},strip:{},byp:{eq:false,sat:false,comp:false},qMode:'const',bypass:false,onLv:null,solo:false,playing:false,dyn:null,onDyn:null,onState:null,
    names:NAMES,buses:BUSES,vol:{},pan:{},trim:{},raw:opt.raw||{},mute:{},solos:new Set(),route:{}};
  let ctx=null,stems=null,srcs=[],T={},mix,master,anM,ready=null;
  const offline={sampleRate:48000,createBuffer:(c,n,sr)=>new AudioBuffer({numberOfChannels:c,length:n,sampleRate:sr})};
  setTimeout(()=>{if(!stems){const t=performance.now();stems=SNStems.make(offline);E.buildMs=performance.now()-t;}},30);
  const isBus=n=>BUSES.includes(n);
  async function init(){
    if(ready)return ready;
    ready=(async()=>{
      ctx=new (window.AudioContext||window.webkitAudioContext)();
      const txt=await Promise.all(['eq-core.js','eq-worklet.js','strip-worklet.js'].map(f=>fetch(base+f).then(r=>r.text())));
      await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([txt.join('\n')],{type:'application/javascript'})));
      if(!stems)stems=SNStems.make(offline);
      mix=ctx.createGain();master=ctx.createGain();master.gain.value=0;anM=ctx.createAnalyser();anM.fftSize=2048;
      mix.connect(master);master.connect(ctx.destination);master.connect(anM);
      const W=name=>new AudioWorkletNode(ctx,name,{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
      for(const n of BUSES.concat(NAMES)){
        const inG=ctx.createGain(),w=W('eqlab-proc'),st=W('sn-strip'),vol=ctx.createGain(),pan=ctx.createStereoPanner(),mg=ctx.createGain();
        const anIn=ctx.createAnalyser(),anOut=ctx.createAnalyser(),anPost=ctx.createAnalyser();
        for(const a of [anIn,anOut]){a.fftSize=8192;a.smoothingTimeConstant=0.8;}anPost.fftSize=2048;
        st.port.onmessage=e=>{if(e.data.lv&&n===E.target&&E.onLv)E.onLv(e.data.lv);};
        w.port.onmessage=e=>{if(e.data&&e.data.amt&&n===E.target){E.dyn=e.data.amt;E.onDyn&&E.onDyn(E.dyn);}};
        inG.connect(w);w.connect(st);st.connect(vol);vol.connect(pan);pan.connect(mg);inG.connect(anIn);st.connect(anOut);mg.connect(anPost);
        T[n]={inG,w,st,vol,pan,mg,anIn,anOut,anPost};post(n);postStrip(n);
      }
      routeAll();levels();
    })();
    return ready;
  }
  function routeAll(){if(!ctx)return;for(const n of NAMES){const t=T[n];t.mg.disconnect();const b=E.route[n];t.mg.connect(b&&T[b]?T[b].inG:mix);t.mg.connect(t.anPost);}for(const b of BUSES)T[b].mg.connect(mix);}
  function audible(n){
    if(E.mute[n])return false;
    if(E.route[n]&&E.mute[E.route[n]])return false;
    const S=E.solos;if(!S.size)return true;
    if(S.has(n))return true;
    if(isBus(n))return NAMES.some(k=>E.route[k]===n&&S.has(k));
    return !!(E.route[n]&&S.has(E.route[n]));
  }
  function levels(){if(!ctx)return;const t=ctx.currentTime;
    for(const n of BUSES.concat(NAMES)){const c=T[n];
      c.mg.gain.setTargetAtTime(audible(n)?1:0,t,0.015);
      c.vol.gain.setTargetAtTime(db(E.vol[n]==null?0:E.vol[n]),t,0.02);
      c.pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,E.pan[n]||0)),t,0.02);
      if(!isBus(n))c.inG.gain.setTargetAtTime(db((E.raw[n]||0)+(E.trim[n]||0)),t,0.02);}}
  E.levels=levels;
  function post(n){const t=T[n];if(!t)return;const B=E.bands[n]||[];
    t.w.port.postMessage({bands:B.map(b=>({on:b.on!==false,type:b.type,f:b.f,g:b.g||0,q:b.q||0.707,slope:b.slope||12,dyn:!!b.dyn,thr:b.thr==null?-25:b.thr,spd:b.spd==null?1:b.spd})),qMode:E.qMode,lat:0,out:(E.byp.eq&&n===E.target)?'dry':'wet'});}
  function postStrip(n){const t=T[n];if(!t)return;const s=E.strip[n]||{};t.st.port.postMessage({sat:s.sat||{on:false},comp:s.comp||{on:false},byp:{sat:E.byp.sat&&n===E.target,comp:E.byp.comp&&n===E.target}});}
  const ALL=()=>BUSES.concat(NAMES);
  function fade(v,d){const t=ctx.currentTime;master.gain.cancelScheduledValues(t);master.gain.setValueAtTime(master.gain.value,t);master.gain.linearRampToValueAtTime(v,t+d);}
  E.setBands=(b,n)=>{n=n||E.target;E.bands[n]=b;post(n);};
  E.setAll=all=>{for(const n of ALL()){E.bands[n]=all[n]||[];post(n);}};
  E.setAllStrip=all=>{for(const n of ALL()){E.strip[n]=all[n]||{};postStrip(n);}};
  E.setBypass=(v,dev)=>{dev=dev||'eq';E.byp[dev]=!!v;E.bypass=E.byp.eq;ALL().forEach(n=>{post(n);postStrip(n);});};
  E.setStrip=(s,n)=>{n=n||E.target;E.strip[n]=s;postStrip(n);};
  E.setSolo=v=>{E.solo=!!v;E.solos=new Set(v?[E.target]:[]);levels();};
  E.setTarget=n=>{E.target=n;E.dyn=null;if(E.solo)E.solos=new Set([n]);levels();ALL().forEach(n=>{post(n);postStrip(n);});};
  // mixer: {vol, pan, trim, mute, route} (partial objects are merged), solos = array of channel names
  E.setMix=m=>{for(const k of ['vol','pan','trim','mute'])if(m[k])Object.assign(E[k],m[k]);if(m.route){E.route={...m.route};routeAll();}if(m.solos)E.solos=new Set(m.solos);levels();};
  E.play=async()=>{await init();if(ctx.state!=='running')await ctx.resume();
    const t=ctx.currentTime+0.03;srcs=NAMES.map(n=>{const s=ctx.createBufferSource();s.buffer=stems[n];s.loop=true;s.connect(T[n].inG);s.start(t);return s;});
    fade(0.8,0.02);E.playing=true;E.onState&&E.onState(true);};
  E.stop=()=>{if(!ctx)return;fade(0,0.04);const old=srcs;srcs=[];setTimeout(()=>old.forEach(s=>{try{s.stop();}catch(e){}s.disconnect();}),60);E.playing=false;E.onState&&E.onState(false);};
  E.toggle=()=>E.playing?E.stop():E.play();
  const an=w=>T[E.target]&&T[E.target][w==='in'?'anIn':'anOut'];
  E.spectrum=w=>{const a=an(w);if(!a)return null;const d=new Float32Array(a.frequencyBinCount);a.getFloatFrequencyData(d);return {d,sr:ctx.sampleRate,n:a.fftSize};};
  const buf=new Float32Array(2048);
  const rmsOf=a=>{a.getFloatTimeDomainData(buf);let s=0;for(const v of buf)s+=v*v;return 10*Math.log10(s/buf.length+1e-12);};
  E.rms=w=>{const a=an(w);return a?rmsOf(a):-90;};
  // level after the fader (mixer meters); 'master' = the 2-mix. {rms, peak} in dBFS
  E.meter=n=>{const a=n==='master'?anM:T[n]&&T[n].anPost;if(!a)return {rms:-90,peak:-90};a.getFloatTimeDomainData(buf);let s=0,p=0;for(const v of buf){s+=v*v;const q=v<0?-v:v;if(q>p)p=q;}
    return {rms:10*Math.log10(s/buf.length+1e-12),peak:20*Math.log10(p+1e-9)};};
  return E;
}
self.SNEQ={create,NAMES,BUSES};
})();
