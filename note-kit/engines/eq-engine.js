// Study Note — EQ engine for a small mix: every stem has its own EQ (same DSP as the EQ note, eq-worklet.js).
// stem -> fader -> EQ worklet -> mix -> out. Solo hears only the selected track; Bypass hears the selected track without EQ.
// Meters and the spectrum read the selected track (before / after its EQ).
(function(){
const base=document.currentScript?new URL('.',document.currentScript.src).href:'/note-kit/engines/';
const NAMES=['drums','hats','bass','keys','lead'];
function create(opt){
  const E={target:opt.target||'lead',bands:{},qMode:'const',bypass:false,solo:false,playing:false,dyn:null,onDyn:null,onState:null,names:NAMES};
  let ctx=null,stems=null,srcs=[],T={},mix,master,ready=null;
  // build the stems right after the page loads (no AudioContext needed), so Play starts at once
  const offline={sampleRate:48000,createBuffer:(c,n,sr)=>new AudioBuffer({numberOfChannels:c,length:n,sampleRate:sr})};
  setTimeout(()=>{if(!stems){const t=performance.now();stems=SNStems.make(offline);E.buildMs=performance.now()-t;}},30);
  async function init(){
    if(ready)return ready;
    ready=(async()=>{
      ctx=new (window.AudioContext||window.webkitAudioContext)();
      const txt=await Promise.all(['eq-core.js','eq-worklet.js'].map(f=>fetch(base+f).then(r=>r.text())));
      await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([txt.join('\n')],{type:'application/javascript'})));
      if(!stems)stems=SNStems.make(offline);
      mix=ctx.createGain();master=ctx.createGain();master.gain.value=0;mix.connect(master);master.connect(ctx.destination);
      for(const n of NAMES){
        const fader=ctx.createGain(),w=new AudioWorkletNode(ctx,'eqlab-proc',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
        const anIn=ctx.createAnalyser(),anOut=ctx.createAnalyser();for(const a of [anIn,anOut]){a.fftSize=8192;a.smoothingTimeConstant=0.8;}
        fader.connect(w);w.connect(mix);fader.connect(anIn);w.connect(anOut);
        w.port.onmessage=e=>{if(e.data&&e.data.amt&&n===E.target){E.dyn=e.data.amt;E.onDyn&&E.onDyn(E.dyn);}};
        T[n]={fader,w,anIn,anOut};post(n);
      }
      levels();
    })();
    return ready;
  }
  function levels(){if(!ctx)return;const t=ctx.currentTime;for(const n of NAMES){const v=(E.solo&&n!==E.target)?0:1;T[n].fader.gain.setTargetAtTime(v,t,0.015);}}
  function post(n){const t=T[n];if(!t)return;const B=E.bands[n]||[];
    t.w.port.postMessage({bands:B.map(b=>({on:b.on!==false,type:b.type,f:b.f,g:b.g||0,q:b.q||0.707,slope:b.slope||12,dyn:!!b.dyn,thr:b.thr==null?-25:b.thr,spd:b.spd==null?1:b.spd})),qMode:E.qMode,lat:0,out:(E.bypass&&n===E.target)?'dry':'wet'});}
  function fade(v,d){const t=ctx.currentTime;master.gain.cancelScheduledValues(t);master.gain.setValueAtTime(master.gain.value,t);master.gain.linearRampToValueAtTime(v,t+d);}
  E.setBands=(b,n)=>{n=n||E.target;E.bands[n]=b;post(n);};
  E.setAll=all=>{for(const n of NAMES){E.bands[n]=all[n]||[];post(n);}};
  E.setBypass=v=>{E.bypass=!!v;NAMES.forEach(post);};
  E.setSolo=v=>{E.solo=!!v;levels();};
  E.setTarget=n=>{E.target=n;E.dyn=null;levels();NAMES.forEach(post);};
  E.play=async()=>{await init();if(ctx.state!=='running')await ctx.resume();
    const t=ctx.currentTime+0.03;srcs=NAMES.map(n=>{const s=ctx.createBufferSource();s.buffer=stems[n];s.loop=true;s.connect(T[n].fader);s.start(t);return s;});
    fade(0.8,0.02);E.playing=true;E.onState&&E.onState(true);};
  E.stop=()=>{if(!ctx)return;fade(0,0.04);const old=srcs;srcs=[];setTimeout(()=>old.forEach(s=>{try{s.stop();}catch(e){}s.disconnect();}),60);E.playing=false;E.onState&&E.onState(false);};
  E.toggle=()=>E.playing?E.stop():E.play();
  const an=w=>T[E.target]&&T[E.target][w==='in'?'anIn':'anOut'];
  E.spectrum=w=>{const a=an(w);if(!a)return null;const d=new Float32Array(a.frequencyBinCount);a.getFloatFrequencyData(d);return {d,sr:ctx.sampleRate,n:a.fftSize};};
  E.rms=w=>{const a=an(w);if(!a)return -90;const d=new Float32Array(2048);a.getFloatTimeDomainData(d);let s=0;for(const v of d)s+=v*v;return 10*Math.log10(s/d.length+1e-12);};
  return E;
}
self.SNEQ={create,NAMES};
})();
