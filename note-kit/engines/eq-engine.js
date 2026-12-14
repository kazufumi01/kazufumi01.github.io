// Study Note — EQ engine for one track inside a small mix.
// stems (stems.js) -> target track -> EQ AudioWorklet (eq-worklet.js, same DSP as the EQ note) -> mix -> out
// Solo mutes the other stems; Bypass hears the target without EQ. Meters and the spectrum read the target track.
(function(){
const base=document.currentScript?new URL('.',document.currentScript.src).href:'/note-kit/engines/';
function create(opt){
  const E={target:opt.target||'lead',bands:[],qMode:'const',bypass:false,solo:false,playing:false,dyn:null,onDyn:null,onState:null};
  let ctx=null,stems=null,wnode=null,srcs=[],gains={},mix,master,anIn,anOut,eqIn,eqOut,ready=null;
  const NAMES=['drums','bass','keys','lead'];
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
      eqIn=ctx.createGain();eqOut=ctx.createGain();
      wnode=new AudioWorkletNode(ctx,'eqlab-proc',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
      wnode.port.onmessage=e=>{if(e.data&&e.data.amt){E.dyn=e.data.amt;E.onDyn&&E.onDyn(E.dyn);}};
      eqIn.connect(wnode);wnode.connect(eqOut);eqOut.connect(mix);
      anIn=ctx.createAnalyser();anIn.fftSize=8192;anIn.smoothingTimeConstant=0.8;eqIn.connect(anIn);
      anOut=ctx.createAnalyser();anOut.fftSize=8192;anOut.smoothingTimeConstant=0.8;eqOut.connect(anOut);
      for(const n of NAMES){const g=ctx.createGain();gains[n]=g;}
      route();post();
    })();
    return ready;
  }
  function route(){ // target stem -> EQ, others -> mix directly
    for(const n of NAMES){const g=gains[n];g.disconnect();g.connect(n===E.target?eqIn:mix);}
    levels();
  }
  function levels(){const t=ctx.currentTime;for(const n of NAMES){const v=(E.solo&&n!==E.target)?0:1;gains[n].gain.setTargetAtTime(v,t,0.015);}}
  function post(){if(!wnode)return;wnode.port.postMessage({bands:E.bands.map(b=>({on:b.on!==false,type:b.type,f:b.f,g:b.g||0,q:b.q||0.707,slope:b.slope||12,dyn:!!b.dyn,thr:b.thr==null?-45:b.thr,spd:b.spd==null?1:b.spd})),qMode:E.qMode,lat:0,out:E.bypass?'dry':'wet'});}
  function fade(v,d){const t=ctx.currentTime;master.gain.cancelScheduledValues(t);master.gain.setValueAtTime(master.gain.value,t);master.gain.linearRampToValueAtTime(v,t+d);}
  E.setBands=b=>{E.bands=b;post();};
  E.setBypass=v=>{E.bypass=!!v;post();};
  E.setSolo=v=>{E.solo=!!v;if(ctx)levels();};
  E.setTarget=n=>{E.target=n;if(ctx)route();};
  E.play=async()=>{await init();if(ctx.state!=="running")await ctx.resume();route();
    const t=ctx.currentTime+0.03;srcs=NAMES.map(n=>{const s=ctx.createBufferSource();s.buffer=stems[n];s.loop=true;s.connect(gains[n]);s.start(t);return s;});
    fade(0.9,0.02);E.playing=true;E.onState&&E.onState(true);};
  E.stop=()=>{if(!ctx)return;fade(0,0.04);const old=srcs;srcs=[];setTimeout(()=>old.forEach(s=>{try{s.stop();}catch(e){}s.disconnect();}),60);E.playing=false;E.onState&&E.onState(false);};
  E.toggle=()=>E.playing?E.stop():E.play();
  E.spectrum=(which)=>{const an=which==='in'?anIn:anOut;if(!an)return null;const d=new Float32Array(an.frequencyBinCount);an.getFloatFrequencyData(d);return {d,sr:ctx.sampleRate,n:an.fftSize};};
  E.rms=(which)=>{const an=which==='in'?anIn:anOut;if(!an)return -90;const d=new Float32Array(2048);an.getFloatTimeDomainData(d);let s=0;for(const v of d)s+=v*v;return 10*Math.log10(s/d.length+1e-12);};
  E.sampleRate=()=>ctx?ctx.sampleRate:48000;
  E._dbg=()=>({gains:Object.fromEntries(NAMES.map(n=>[n,gains[n]&&gains[n].gain.value])),srcs:srcs.length,state:ctx&&ctx.state,t:ctx&&ctx.currentTime});
  return E;
}
self.SNEQ={create};
})();
