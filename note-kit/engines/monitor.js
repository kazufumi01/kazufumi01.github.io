// Study Note — monitor output stage (what reaches the speakers). One level standard for every demo:
//   average (RMS) <= -18 dBFS (about 0 VU) and peak <= -6 dBFS, whichever is stricter.
// SNMon.out(ctx, trimDb) returns an input node. Connect the demo's final node to it instead of ctx.destination.
//   trim  : fixed gain for the page (dB). Meters and graphs read the signal before this stage, so they do not change.
//   guard : a 2 ms look-ahead peak limiter at -6 dBFS. It only works when a lesson state would go over (a boost, a gain-staging "before").
(function(){
const CEIL=-6,LOOK=96;
function guardSrc(){
  class Guard extends AudioWorkletProcessor{
    constructor(o){super();const p=o.processorOptions||{};this.c=Math.pow(10,(p.ceil==null?-6:p.ceil)/20);this.L=p.look||96;const L=this.L;
      this.rc=Math.exp(-1/(0.08*sampleRate));
      this.dl=[new Float32Array(L),new Float32Array(L)];this.tg=new Float32Array(L).fill(1);this.rg=new Float32Array(L).fill(1);
      this.i=0;this.r=1;this.sum=L;}
    process(inp,out){const x=inp[0],y=out[0];if(!x||!x.length){return true;}
      const L=this.L,n=x[0].length,c=this.c,ch=Math.min(x.length,y.length);
      for(let k=0;k<n;k++){
        let pk=0;for(let j=0;j<ch;j++){const v=Math.abs(x[j][k]);if(v>pk)pk=v;}
        const t=pk>c?c/pk:1,i=this.i;
        this.tg[i]=t;
        let m=1;for(let j=0;j<L;j++){const v=this.tg[j];if(v<m)m=v;}
        let r=this.r;r=m<r?m:r+(m-r)*(1-this.rc);this.r=r;
        this.sum+=r-this.rg[i];this.rg[i]=r;
        const g=this.sum/L;
        const q=(i+1)%L;for(let j=0;j<ch;j++){const d=this.dl[j];d[i]=x[j][k];y[j][k]=d[q]*g;}
        this.i=(i+1)%L;}
      return true;}}
  registerProcessor('sn-guard',Guard);
}
const MODS=new WeakMap();
function load(ctx){let p=MODS.get(ctx);if(!p){const u=URL.createObjectURL(new Blob(['('+guardSrc.toString()+')()'],{type:'application/javascript'}));p=ctx.audioWorklet.addModule(u);MODS.set(ctx,p);}return p;}
const OUTS=new WeakMap();
function out(ctx,trimDb){
  let o=OUTS.get(ctx);
  if(!o){const g=ctx.createGain();o={g,guard:null};g.connect(ctx.destination);OUTS.set(ctx,o);
    if(ctx.audioWorklet&&self.AudioWorkletNode){load(ctx).then(()=>{
      const n=new AudioWorkletNode(ctx,'sn-guard',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit',processorOptions:{ceil:CEIL,look:LOOK}});
      g.disconnect();g.connect(n);n.connect(ctx.destination);o.guard=n;}).catch(()=>{});}}
  if(trimDb!=null)o.g.gain.value=Math.pow(10,trimDb/20);
  return o.g;}
// Per-page trim (dB), keyed by path under /sn/. Measured on the real pages: for every lesson step the worst peak and RMS
// at the output were read, and the trim brings both under the standard (floored at -8 dB, so the "before" states that are
// meant to be too hot still show it; the guard catches their peaks). Pages not listed are already inside the standard.
const TRIM={
  'advanced/1-eq':-6.0,
  'advanced/10-limiter':-5.5,
  'advanced/12-reverb':-0.5,
  'advanced/13-room':-0.5,
  'advanced/2-phase':-2.0,
  'advanced/4-comp':-1.0,
  'advanced/5-sidechain':-2.5,
  'advanced/6-multiband':-2.0,
  'advanced/7-transient':-5.5,
  'advanced/8-sat':-5.5,
  'advanced/9-aliasing':-5.5,
  'basic/0-tracks':-7.0,
  'basic/1-gain':-8.0,
  'basic/10-bus':-1.5,
  'basic/3-balance':-2.5,
  'basic/4-cleaning':-2.5,
  'basic/5-comp':-2.5,
  'basic/6-space-eq':-3.0,
  'basic/7-reverb':-2.0,
  'basic/8-delay':-1.5,
  'basic/9-color':-2.0,
  'intermediate/1-eq':-2.0,
  'intermediate/10-mastering':-4.5,
  'intermediate/2-resonance':-1.0,
  'intermediate/3-comp':-2.0,
  'intermediate/4-sat':-2.0,
  'intermediate/5-delay':-2.0,
  'intermediate/6-reverb':-2.0,
  'intermediate/7-delay-reverb':-2.0,
  'intermediate/8-stereo-phase':-2.0,
  'intermediate/9-modulation':-2.0,
  'mastering/advanced/1-lufs':-4.5,
  'mastering/advanced/10-src':-3.0,
  'mastering/advanced/11-normalization':-3.5,
  'mastering/advanced/2-truepeak':-4.5,
  'mastering/advanced/3-limiter':-5.5,
  'mastering/advanced/4-clipper':-4.0,
  'mastering/advanced/5-linear-eq':-5.5,
  'mastering/advanced/6-ms-inside':-0.5,
  'mastering/advanced/7-widener':-2.5,
  'mastering/advanced/9-codec':-2.0,
  'mastering/basic/0-prep':-4.5,
  'mastering/basic/1-measure':-4.5,
  'mastering/basic/2-target':-4.0,
  'mastering/basic/3-eq':-2.5,
  'mastering/basic/4-comp':-0.5,
  'mastering/basic/6-limiter':-4.5,
  'mastering/basic/7-match':-3.0,
  'mastering/basic/8-export':-3.0,
  'mastering/intermediate/1-measure':-3.5,
  'mastering/intermediate/10-dynamics':-4.5,
  'mastering/intermediate/11-codec':-4.5,
  'mastering/intermediate/12-export':-3.5,
  'mastering/intermediate/2-services':-3.5,
  'mastering/intermediate/3-eq':-2.5,
  'mastering/intermediate/4-deess-mb':-2.5,
  'mastering/intermediate/5-comp':-0.5,
  'mastering/intermediate/6-ms':-0.5,
  'mastering/intermediate/7-width':-2.5,
  'mastering/intermediate/9-limiter':-3.5
};
function pageKey(){return location.pathname.replace(/^\/sn\//,'').replace(/\/en\/?$/,'').replace(/\/(index\.html)?$/,'');}
// SN.monTrim (dB) overrides the table
function pageTrim(){const s=self.SN&&self.SN.monTrim;if(s!=null)return s;const t=TRIM[pageKey()];return t==null?0:t;}
self.SNMon={out,pageTrim,CEIL,LOOK,TRIM};
})();
