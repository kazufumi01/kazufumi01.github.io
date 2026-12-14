// Study Note — delay processor. Needs delay-core.js added to the same AudioWorklet first.
class SNDelayProc extends AudioWorkletProcessor{
  constructor(){super();this.d=new globalThis.SNDelayCore(sampleRate);this.byp=false;this.n=0;this.pk=0;
    this.port.onmessage=e=>{const o={...e.data};if('byp' in o){this.byp=o.byp;delete o.byp;}this.d.set(o);};}
  process(inputs,outputs){const I=inputs[0]||[],O=outputs[0],iL=I[0],iR=I[1]||iL,oL=O[0],oR=O[1]||O[0],m=this.d.p.mix;
    for(let i=0;i<oL.length;i++){const l=iL?iL[i]:0,r=iR?iR[i]:0;const [wl,wr]=this.d.step(l,r);
      if(this.byp){oL[i]=l;oR[i]=r;}else{oL[i]=l*(1-m)+wl*m;oR[i]=r*(1-m)+wr*m;}this.pk=Math.max(this.pk,Math.abs(wl),Math.abs(wr));}
    if((++this.n&7)===0){this.port.postMessage({wet:this.pk,cur:this.d.cur});this.pk=0;}
    return true;}}
registerProcessor('sn-delay',SNDelayProc);
