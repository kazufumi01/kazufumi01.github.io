// ---- Study Note channel strip after the EQ: saturation -> compressor (per track) ----
// Saturation: tanh waveshaper with unity small-signal gain (f(G·x)/G), so the level only drops where it saturates.
//   tape = symmetric (odd harmonics), tube = biased (adds even harmonics). Mix = parallel blend.
// Compressor: feed-forward, stereo-linked peak detector, soft knee, attack / release smoothing on the gain reduction (dB).
class SNStripProc extends AudioWorkletProcessor{
  constructor(){
    super();this.fs=sampleRate;
    this.sat={on:false,drive:0,type:'tape',mix:1};this.comp={on:false,thr:0,ratio:1,att:10,rel:120,knee:6,makeup:0};this.byp={sat:false,comp:false};
    this.gr=0;this.pkIn=0;this.pkOut=0;this.grMax=0;this.n=0;this.drv=1;
    this.port.onmessage=e=>{const d=e.data;if(d.sat)Object.assign(this.sat,d.sat);if(d.comp)Object.assign(this.comp,d.comp);if(d.byp)Object.assign(this.byp,d.byp);};
  }
  shape(x,type){if(type==='tube'){const b=0.35;return Math.tanh(x+b)-Math.tanh(b);}return Math.tanh(x);}
  process(inputs,outputs){
    const inp=inputs[0],out=outputs[0],n=out[0].length,iL=inp[0],iR=inp[1]||inp[0],oL=out[0],oR=out[1]||out[0];
    const S=this.sat,C=this.comp,useS=S.on&&!this.byp.sat,useC=C.on&&!this.byp.comp;
    const G=Math.pow(10,(S.drive||0)/20),tubeK=1/(1-Math.pow(Math.tanh(0.35),2)); // tube: normalise slope at 0
    const aA=Math.exp(-1/(this.fs*Math.max(0.0001,C.att/1000))),aR=Math.exp(-1/(this.fs*Math.max(0.005,C.rel/1000)));
    const T=C.thr,R=Math.max(1,C.ratio),K=Math.max(0,C.knee),mk=Math.pow(10,(C.makeup||0)/20);
    for(let i=0;i<n;i++){
      let l=iL?iL[i]:0,r=iR?iR[i]:0;
      this.pkIn=Math.max(this.pkIn,Math.abs(l),Math.abs(r));
      if(useS){const k=S.type==='tube'?tubeK:1;
        const wl=this.shape(l*G,S.type)*k/G,wr=this.shape(r*G,S.type)*k/G;l=l+(wl-l)*S.mix;r=r+(wr-r)*S.mix;}
      if(useC){
        const x=20*Math.log10(Math.max(Math.abs(l),Math.abs(r))+1e-9),o=x-T;let tgt=0;
        if(2*o<-K)tgt=0;else if(2*Math.abs(o)<=K)tgt=(1/R-1)*Math.pow(o+K/2,2)/(2*K);else tgt=(1/R-1)*o; // gain change (dB, <=0)
        const c=tgt<this.gr?aA:aR;this.gr=tgt+(this.gr-tgt)*c;
        const g=Math.pow(10,this.gr/20)*mk;l*=g;r*=g;this.grMax=Math.min(this.grMax,this.gr);
      }else this.gr=0;
      this.pkOut=Math.max(this.pkOut,Math.abs(l),Math.abs(r));
      oL[i]=l;if(oR!==oL)oR[i]=r;
    }
    if((++this.n&3)===0){ // ~ every 10.7 ms at 48 kHz
      this.port.postMessage({lv:[20*Math.log10(this.pkIn+1e-9),20*Math.log10(this.pkOut+1e-9),useC?this.grMax:0]});
      this.pkIn=0;this.pkOut=0;this.grMax=0;
    }
    return true;
  }
}
registerProcessor('sn-strip',SNStripProc);
