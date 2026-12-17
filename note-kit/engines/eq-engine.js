// Study Note — small-mix engine. Every channel (5 tracks + 2 buses) has the same strip:
//   track: stem -> trim (Gain) -> EQ worklet -> strip worklet (sat, comp) -> fader -> pan -> mute/solo -> bus or mix
//   bus:   sum  ->              EQ worklet -> strip worklet            -> fader -> pan -> mute/solo -> mix
// The EQ / strip panels read the selected channel (before / after its processing); the mixer reads every channel after the fader.
(function(){
const base=document.currentScript?new URL('.',document.currentScript.src).href:'/note-kit/engines/';
const NAMES=['drums','hats','bass','keys','lead'],BUSES=['drbus','inbus'],ALLCH=['master'].concat(BUSES,NAMES);
const db=v=>v<=-60?0:Math.pow(10,v/20);
function create(opt){
  const E={target:opt.target||'lead',bands:{},strip:{},byp:{eq:false,sat:false,comp:false,mod:false,img:false,lim:false,all:false},outTrim:0,mono:false,qMode:'const',bypass:false,onLv:null,solo:false,playing:false,dyn:null,onDyn:null,onState:null,
    names:NAMES,buses:BUSES,vol:{},pan:{},trim:{},raw:opt.raw||{},mute:{},solos:new Set(),route:{},
    sends:{},fx:{rev:{pre:20,decay:1.4,damp:6000,lc:200,hc:12000,ret:0},dly:{time:652,fb:0.3,lc:200,hc:4000,ret:0,toRev:-60}}};
  E.byp.rev=false;E.byp.dly=false;let R={};
  let ctx=null,stems=null,srcs=[],T={},mix,master,anM,ready=null;
  const offline={sampleRate:48000,createBuffer:(c,n,sr)=>new AudioBuffer({numberOfChannels:c,length:n,sampleRate:sr})};
  setTimeout(()=>{if(!stems){const t=performance.now();stems=SNStems.make(offline);E.buildMs=performance.now()-t;}},30);
  const isBus=n=>BUSES.includes(n)||n==='master';
  async function init(){
    if(ready)return ready;
    ready=(async()=>{
      ctx=new (window.AudioContext||window.webkitAudioContext)();
      const txt=await Promise.all(['eq-core.js','eq-worklet.js','strip-worklet.js'].map(f=>fetch(base+f).then(r=>r.text())));
      await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([txt.join('\n')],{type:'application/javascript'})));
      if(!stems)stems=SNStems.make(offline);
      mix=ctx.createGain();master=ctx.createGain();master.gain.value=0;anM=ctx.createAnalyser();anM.fftSize=2048;
      master.connect(SNMon.out(ctx,SNMon.pageTrim()));master.connect(anM);
      const W=name=>new AudioWorkletNode(ctx,name,{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
      for(const n of ALLCH){
        const inG=ctx.createGain(),w=W('eqlab-proc'),st=W('sn-strip'),vol=ctx.createGain(),pan=ctx.createStereoPanner(),mg=ctx.createGain();
        const anIn=ctx.createAnalyser(),anOut=ctx.createAnalyser(),anPost=ctx.createAnalyser();
        for(const a of [anIn,anOut]){a.fftSize=8192;a.smoothingTimeConstant=0.8;}anPost.fftSize=2048;
        st.port.onmessage=e=>{if(n==='master'){E.mStat=e.data;E.onMaster&&E.onMaster(e.data);}if(e.data.lv&&n===E.target&&E.onLv)E.onLv(e.data.lv,e.data);};
        w.port.onmessage=e=>{if(e.data&&e.data.amt&&n===E.target){E.dyn=e.data.amt;E.onDyn&&E.onDyn(E.dyn);}};
        inG.connect(w);w.connect(st);st.connect(vol);vol.connect(pan);pan.connect(mg);inG.connect(anIn);st.connect(anOut);mg.connect(anPost);
        T[n]={inG,w,st,vol,pan,mg,anIn,anOut,anPost};post(n);postStrip(n);
      }
      // send / return effects: reverb (convolver with a generated IR) and a tempo delay with filtered feedback
      const rIn=ctx.createGain(),pre=ctx.createDelay(1),conv=ctx.createConvolver(),rLc=ctx.createBiquadFilter(),rHc=ctx.createBiquadFilter(),rRet=ctx.createGain(),anRev=ctx.createAnalyser();
      conv.normalize=false;rLc.type='highpass';rHc.type='lowpass';rIn.connect(pre);pre.connect(conv);conv.connect(rLc);rLc.connect(rHc);rHc.connect(rRet);rRet.connect(mix);rRet.connect(anRev);
      const dIn=ctx.createGain(),dl=ctx.createDelay(3),fb=ctx.createGain(),dHc=ctx.createBiquadFilter(),dLc=ctx.createBiquadFilter(),dRet=ctx.createGain(),anDly=ctx.createAnalyser();
      dHc.type='lowpass';dLc.type='highpass';dIn.connect(dl);dl.connect(dHc);dHc.connect(dLc);dLc.connect(fb);fb.connect(dl);dLc.connect(dRet);dRet.connect(mix);dRet.connect(anDly);
      const d2r=ctx.createGain();d2r.gain.value=0;dRet.connect(d2r);d2r.connect(rIn);
      for(const a of [anRev,anDly]){a.fftSize=2048;}
      R={rIn,pre,conv,rLc,rHc,rRet,anRev,dIn,dl,fb,dHc,dLc,dRet,anDly,d2r,irKey:''};
      for(const n of NAMES){const sr=ctx.createGain(),sd=ctx.createGain();sr.gain.value=0;sd.gain.value=0;T[n].mg.connect(sr);T[n].mg.connect(sd);sr.connect(rIn);sd.connect(dIn);T[n].sRev=sr;T[n].sDly=sd;}
      mix.connect(T.master.inG);T.master.mg.disconnect();T.master.mg.connect(master);T.master.mg.connect(T.master.anPost);
      routeAll();levels();fxApply();
    })();
    return ready;
  }
  function routeAll(){if(!ctx)return;for(const n of NAMES){const t=T[n];t.mg.disconnect();const b=E.route[n];t.mg.connect(b&&T[b]?T[b].inG:mix);t.mg.connect(t.anPost);if(t.sRev){t.mg.connect(t.sRev);t.mg.connect(t.sDly);}}for(const b of BUSES)T[b].mg.connect(mix);}
  function audible(n){
    if(n==='master')return true;
    if(E.mute[n])return false;
    if(E.route[n]&&E.mute[E.route[n]])return false;
    const S=E.solos;if(!S.size)return true;
    if(S.has(n))return true;
    if(isBus(n))return NAMES.some(k=>E.route[k]===n&&S.has(k));
    return !!(E.route[n]&&S.has(E.route[n]));
  }
  function levels(){if(!ctx)return;const t=ctx.currentTime;
    for(const n of ALLCH){const c=T[n];
      c.mg.gain.setTargetAtTime(audible(n)?1:0,t,0.015);
      c.vol.gain.setTargetAtTime(db(E.vol[n]==null?0:E.vol[n]),t,0.02);
      c.pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,E.pan[n]||0)),t,0.02);
      if(!isBus(n))c.inG.gain.setTargetAtTime(db((E.raw[n]||0)+(E.trim[n]||0)),t,0.02);}}
  E.levels=levels;
  // reverb IR: stereo noise, exponential decay (−60 dB at `decay` s), darker over time (damping)
  function makeIR(decay,damp){const sr=ctx.sampleRate,n=Math.floor(sr*Math.min(6,decay*1.2+0.1)),b=ctx.createBuffer(2,n,sr);
    for(let c=0;c<2;c++){const d=b.getChannelData(c);let lp=0;for(let i=0;i<n;i++){const t=i/sr,fc=damp*Math.pow(0.25,t/Math.max(0.2,decay)),a=Math.exp(-2*Math.PI*fc/sr);
      lp=lp*a+(Math.random()*2-1)*(1-a);d[i]=lp*Math.exp(-6.91*t/decay);}
      let m=0;for(let i=0;i<n;i++)m+=d[i]*d[i];const k=0.7/Math.sqrt(m+1e-12);for(let i=0;i<n;i++)d[i]*=k;}
    return b;}
  let irT=0;
  function fxApply(){if(!ctx||!R.rIn)return;const t=ctx.currentTime,r=E.fx.rev,d=E.fx.dly;
    R.pre.delayTime.setTargetAtTime(r.pre/1000,t,0.01);R.rLc.frequency.setTargetAtTime(r.lc,t,0.01);R.rHc.frequency.setTargetAtTime(r.hc,t,0.01);
    R.rRet.gain.setTargetAtTime(E.byp.rev?0:db(r.ret),t,0.02);
    const key=r.decay+'/'+r.damp;if(key!==R.irKey){R.irKey=key;clearTimeout(irT);irT=setTimeout(()=>{R.conv.buffer=makeIR(r.decay,r.damp);},R.conv.buffer?120:0);}
    R.dl.delayTime.setTargetAtTime(d.time/1000,t,0.03);R.fb.gain.setTargetAtTime(Math.min(0.9,d.fb),t,0.02);R.dHc.frequency.setTargetAtTime(d.hc,t,0.01);R.dLc.frequency.setTargetAtTime(d.lc,t,0.01);
    R.dRet.gain.setTargetAtTime(E.byp.dly?0:db(d.ret),t,0.02);R.d2r.gain.setTargetAtTime(db(d.toRev==null?-60:d.toRev),t,0.02);
    for(const n of NAMES){const s=E.sends[n]||{};T[n].sRev.gain.setTargetAtTime(db(s.rev==null?-60:s.rev),t,0.02);T[n].sDly.gain.setTargetAtTime(db(s.dly==null?-60:s.dly),t,0.02);}}
  // fx: {rev:{...}, dly:{...}} merged; sends: {track:{rev:dB, dly:dB}}
  E.setFx=(fx,sends)=>{if(fx){if(fx.rev)Object.assign(E.fx.rev,fx.rev);if(fx.dly)Object.assign(E.fx.dly,fx.dly);}if(sends)E.sends=JSON.parse(JSON.stringify(sends));fxApply();};
  E.fxMeter=w=>{const a=R[w==='rev'?'anRev':'anDly'];if(!a)return -90;a.getFloatTimeDomainData(buf);let s=0;for(const v of buf)s+=v*v;return 10*Math.log10(s/buf.length+1e-12);};
  function post(n){const t=T[n];if(!t)return;const B=E.bands[n]||[];
    t.w.port.postMessage({bands:B.map(b=>({on:b.on!==false,type:b.type,f:b.f,g:b.g||0,q:b.q||0.707,slope:b.slope||12,dyn:!!b.dyn,thr:b.thr==null?-25:b.thr,spd:b.spd==null?1:b.spd})),qMode:E.qMode,lat:0,out:((E.byp.eq&&n===E.target)||(E.byp.all&&n==='master'))?'dry':'wet'});}
  const DEV=['mod','sat','comp','img','lim'];
  function postStrip(n){const t=T[n];if(!t)return;const s=E.strip[n]||{},m={byp:{},meas:n==='master'};
    for(const d of DEV){m[d]=s[d]?{...s[d]}:{on:false};m.byp[d]=!!((E.byp[d]&&n===E.target)||(E.byp.all&&n==='master'));}
    m.img={width:1,haas:0,pol:false,mono:false,...m.img};if(n==='master'&&E.mono){m.img.on=true;m.img.mono=true;}
    t.st.port.postMessage(m);}
  const ALL=()=>ALLCH;
  function fade(v,d){const t=ctx.currentTime;master.gain.cancelScheduledValues(t);master.gain.setValueAtTime(master.gain.value,t);master.gain.linearRampToValueAtTime(v,t+d);}
  E.setBands=(b,n)=>{n=n||E.target;E.bands[n]=b;post(n);};
  E.setAll=all=>{for(const n of ALL()){E.bands[n]=all[n]||[];post(n);}};
  E.setAllStrip=all=>{for(const n of ALL()){E.strip[n]=all[n]||{};postStrip(n);}};
  E.setBypass=(v,dev)=>{dev=dev||'eq';E.byp[dev]=!!v;E.bypass=E.byp.eq;ALL().forEach(n=>{post(n);postStrip(n);});fxApply();};
  E.setStrip=(s,n)=>{n=n||E.target;E.strip[n]=s;postStrip(n);};
  // playback gain after the whole mix (dB): loudness-matched A/B and the streaming-normalisation demo
  E.setOutTrim=v=>{E.outTrim=v;if(master&&E.playing)master.gain.setTargetAtTime(0.8*db(v),ctx.currentTime,0.03);};
  E.setMono=v=>{E.mono=!!v;postStrip('master');};
  E.setSolo=v=>{E.solo=!!v;E.solos=new Set(v?[E.target]:[]);levels();};
  E.setTarget=n=>{E.target=n;E.dyn=null;if(E.solo)E.solos=new Set([n]);levels();ALL().forEach(n=>{post(n);postStrip(n);});};
  // mixer: {vol, pan, trim, mute, route} (partial objects are merged), solos = array of channel names
  E.setMix=m=>{for(const k of ['vol','pan','trim','mute'])if(m[k])Object.assign(E[k],m[k]);if(m.route){E.route={...m.route};routeAll();}if(m.solos)E.solos=new Set(m.solos);levels();};
  E.play=async()=>{await init();if(ctx.state!=='running')await ctx.resume();
    const t=ctx.currentTime+0.03;srcs=NAMES.map(n=>{const s=ctx.createBufferSource();s.buffer=stems[n];s.loop=true;s.connect(T[n].inG);s.start(t);return s;});
    fade(0.8*db(E.outTrim),0.02);E.playing=true;E.onState&&E.onState(true);};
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
self.SNEQ={create,NAMES,BUSES,ALLCH};
})();
