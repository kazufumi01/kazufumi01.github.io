// Study Note — reverb processor. Needs rev-core.js added to the same AudioWorklet first.
class SNRevProc extends AudioWorkletProcessor{
  constructor(){super();this.r=new globalThis.SNRevCore(sampleRate);this.byp=false;this.mix=0.35;this.n=0;this.pk=0;
    this.port.onmessage=e=>{const o={...e.data};if('byp' in o){this.byp=o.byp;delete o.byp;}if('mix' in o){this.mix=o.mix;delete o.mix;}this.r.set(o);};}
  process(inputs,outputs){const I=inputs[0]||[],O=outputs[0],iL=I[0],iR=I[1]||iL,oL=O[0],oR=O[1]||O[0],m=this.mix;
    for(let i=0;i<oL.length;i++){const l=iL?iL[i]:0,r=iR?iR[i]:0;const [wl,wr]=this.r.step(l,r);
      if(this.byp){oL[i]=l;oR[i]=r;}else{oL[i]=l*(1-m)+wl*m;oR[i]=r*(1-m)+wr*m;}this.pk=Math.max(this.pk,Math.abs(wl),Math.abs(wr));}
    if((++this.n&7)===0){this.port.postMessage({wet:this.pk});this.pk=0;}
    return true;}}
registerProcessor('sn-rev',SNRevProc);
