// ---- Study Note channel strip after the EQ: modulation -> saturation -> compressor -> stereo image -> limiter ----
// Modulation: chorus / flanger = a short delay line swept by a sine LFO (L and R 90° apart), feedback for flanger, Mix blend.
// Saturation: tanh waveshaper with unity small-signal gain (f(G·x)/G), so the level only drops where it saturates.
//   tape = symmetric (odd harmonics), tube = biased (adds even harmonics). Mix = parallel blend.
// Compressor: feed-forward, stereo-linked peak detector, soft knee, attack / release smoothing on the gain reduction (dB).
// Image: width on the side signal (M/S), Haas delay on R, polarity flip on R, mono sum.
// Limiter: input gain, instant attack (no look-ahead, so the ceiling is held with a final clamp), release smoothing.
// Meters: peaks, gain reduction, L/R correlation, a vectorscope sample, and K-weighted loudness (BS.1770, momentary 400 ms / short-term 3 s).
class SNStripProc extends AudioWorkletProcessor{
  constructor(){
    super();this.fs=sampleRate;
    this.mod={on:false,type:'chorus',rate:0.8,depth:3,delay:12,fb:0,mix:0.5};
    this.sat={on:false,drive:0,type:'tape',mix:1};this.comp={on:false,thr:0,ratio:1,att:10,rel:120,knee:6,makeup:0};
    this.img={on:false,width:1,haas:0,pol:false,mono:false};this.lim={on:false,gain:0,ceil:-1,rel:80,la:0,clip:'off',clthr:-3};
    this.byp={mod:false,sat:false,comp:false,img:false,lim:false};this.meas=false;
    this.gr=0;this.lg=0;this.pkIn=0;this.pkOut=0;this.grMax=0;this.lgMax=0;this.n=0;
    const N=4096;this.mbL=new Float32Array(N);this.mbR=new Float32Array(N);this.hb=new Float32Array(N);this.mw=0;this.hw=0;this.ph=0;this.N=N;
    this.sxy=0;this.sxx=0;this.syy=0;this.xy=[];
    this.laL=new Float32Array(N);this.laR=new Float32Array(N);this.lw=0;this.tpH=[new Float32Array(8),new Float32Array(8)];this.ndB=new Float32Array(N).fill(1);this.tdH=[new Float32Array(8),new Float32Array(8)];this.tp=0;
    this.scI=new Float32Array(N);this.scO=new Float32Array(N);this.sw=0;this.laN=0;
    // 4x true-peak interpolation: windowed-sinc, 8 taps per phase (t = 1/4, 2/4, 3/4)
    this.tpW=[1,2,3].map(p=>{const t=p/4,w=[];for(let k=-3;k<=4;k++){const x=k-t,sn=x===0?1:Math.sin(Math.PI*x)/(Math.PI*x),hw=0.5+0.5*Math.cos(Math.PI*x/4.5);w.push(sn*hw);}return w;});
    this.kz=[[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];this.blk=[];this.kAcc=0;this.kN=0;
    this.port.onmessage=e=>{const d=e.data;for(const k of ['mod','sat','comp','img','lim'])if(d[k])Object.assign(this[k],d[k]);if(d.byp)Object.assign(this.byp,d.byp);if(d.meas!=null)this.meas=d.meas;};
  }
  shape(x,type){if(type==='tube'){const b=0.35;return Math.tanh(x+b)-Math.tanh(b);}return Math.tanh(x);}
  kw(x,c){ // K-weighting: high shelf then high-pass (48 kHz coefficients)
    const z=this.kz[c];let y=1.53512485958697*x+z[0];z[0]=-2.69169618940638*x+1.69065929318241*y+z[1];z[1]=1.19839281085285*x-0.73248077421585*y;
    const zz=this.kz[c+2];const w=y+zz[0];zz[0]=-2*y+1.99004745483398*w+zz[1];zz[1]=y-0.99007225036621*w;return w;}
  process(inputs,outputs){
    const inp=inputs[0],out=outputs[0],n=out[0].length,iL=inp[0],iR=inp[1]||inp[0],oL=out[0],oR=out[1]||out[0];
    const M=this.mod,S=this.sat,C=this.comp,I=this.img,LM=this.lim;
    const useM=M.on&&!this.byp.mod,useS=S.on&&!this.byp.sat,useC=C.on&&!this.byp.comp,useI=I.on&&!this.byp.img,useL=LM.on&&!this.byp.lim,useClip=LM.clip&&LM.clip!=='off'&&!this.byp.lim;
    const G=Math.pow(10,(S.drive||0)/20),tubeK=1/(1-Math.pow(Math.tanh(0.35),2));
    const aA=Math.exp(-1/(this.fs*Math.max(0.0001,C.att/1000))),aR=Math.exp(-1/(this.fs*Math.max(0.005,C.rel/1000)));
    const T=C.thr,R=Math.max(1,C.ratio),K=Math.max(0,C.knee),mk=Math.pow(10,(C.makeup||0)/20);
    const lgIn=Math.pow(10,(LM.gain||0)/20),ceil=Math.pow(10,(LM.ceil==null?-1:LM.ceil)/20),lR=Math.exp(-1/(this.fs*Math.max(0.005,LM.rel/1000)));
    const N=this.N,msk=N-1,dInc=2*Math.PI*(M.rate||0.5)/this.fs,hd=Math.min(N-2,Math.round((I.haas||0)/1000*this.fs));
    let kE=0;
    for(let i=0;i<n;i++){
      let l=iL?iL[i]:0,r=iR?iR[i]:0;
      this.pkIn=Math.max(this.pkIn,Math.abs(l),Math.abs(r));
      if(useM){const fl=M.type==='flanger',base=(fl?Math.max(0.3,M.delay*0.15):M.delay)/1000*this.fs,dep=(M.depth/1000)*this.fs*(fl?0.5:1);
        const dl=base+dep*(1+Math.sin(this.ph))*0.5,dr=base+dep*(1+Math.sin(this.ph+Math.PI/2))*0.5;this.ph+=dInc;if(this.ph>6.283185307)this.ph-=6.283185307;
        const rd=(b,d)=>{const p=this.mw-d,i0=Math.floor(p),f=p-i0;return b[i0&msk]*(1-f)+b[(i0+1)&msk]*f;};
        const wl=rd(this.mbL,dl),wr=rd(this.mbR,dr),fb=fl?Math.min(0.9,M.fb):0;
        this.mbL[this.mw&msk]=l+wl*fb;this.mbR[this.mw&msk]=r+wr*fb;this.mw++;
        l=l*(1-M.mix*0.5)+wl*M.mix;r=r*(1-M.mix*0.5)+wr*M.mix;}
      if(useS){const k=S.type==='tube'?tubeK:1;
        const wl=this.shape(l*G,S.type)*k/G,wr=this.shape(r*G,S.type)*k/G;l=l+(wl-l)*S.mix;r=r+(wr-r)*S.mix;}
      if(useC){
        const x=20*Math.log10(Math.max(Math.abs(l),Math.abs(r))+1e-9),o=x-T;let tgt=0;
        if(2*o<-K)tgt=0;else if(2*Math.abs(o)<=K)tgt=(1/R-1)*Math.pow(o+K/2,2)/(2*K);else tgt=(1/R-1)*o;
        const c=tgt<this.gr?aA:aR;this.gr=tgt+(this.gr-tgt)*c;
        const g=Math.pow(10,this.gr/20)*mk;l*=g;r*=g;this.grMax=Math.min(this.grMax,this.gr);
      }else this.gr=0;
      if(useI){if(hd>0){this.hb[this.hw&msk]=r;r=this.hb[(this.hw-hd)&msk];this.hw++;}
        if(I.pol)r=-r;
        const m=(l+r)*0.5,s=(l-r)*0.5*(I.mono?0:I.width);l=m+s;r=m-s;}
      if(useL||useClip){l*=lgIn;r*=lgIn;}
      if(this.meas||useL||useClip){this.scI[this.sw&msk]=l;}
      if(useClip){const ct=Math.pow(10,(LM.clthr==null?-3:LM.clthr)/20);
        if(LM.clip==='hard'){if(l>ct)l=ct;else if(l<-ct)l=-ct;if(r>ct)r=ct;else if(r<-ct)r=-ct;}
        else{l=ct*Math.tanh(l/ct);r=ct*Math.tanh(r/ct);}}
      if(useL){const la=Math.min(N-2,Math.round((LM.la||0)/1000*this.fs));this.laN=la;
        let pk=Math.max(Math.abs(l),Math.abs(r));
        if(LM.tpm){const W=this.tpW;for(let c=0;c<2;c++){const h=this.tdH[c];h.copyWithin(0,1);h[7]=c?r:l;for(const w of W){let a=0;for(let k=0;k<8;k++)a+=w[k]*h[k];a=Math.abs(a);if(a>pk)pk=a;}}}
        const need=pk>ceil?ceil/pk:1;
        if(la>0){this.laL[this.lw&msk]=l;this.laR[this.lw&msk]=r;l=this.laL[(this.lw-la)&msk];r=this.laR[(this.lw-la)&msk];
          this.ndB[this.lw&msk]=need;let tg=1;for(let k=0;k<=la;k++){const v=this.ndB[(this.lw-k)&msk];if(v<tg)tg=v;}
          const aAt=Math.exp(-5/la);this.lg=tg<this.lg?tg+(this.lg-tg)*aAt:tg+(this.lg-tg)*lR;this.lw++;}
        else this.lg=need<this.lg?need:need+(this.lg-need)*lR;
        if(this.lg>1)this.lg=1;l*=this.lg;r*=this.lg;
        if(l>ceil)l=ceil;else if(l<-ceil)l=-ceil;if(r>ceil)r=ceil;else if(r<-ceil)r=-ceil;
        this.lgMax=Math.min(this.lgMax,20*Math.log10(this.lg+1e-9));}else this.lg=1;
      if(this.meas||useL||useClip){this.scO[this.sw&msk]=l;this.sw++;}
      if(this.meas){const W=this.tpW;for(let c=0;c<2;c++){const h=this.tpH[c],v=c?r:l;h.copyWithin(0,1);h[7]=v;
        let m=Math.abs(h[3]);for(const w of W){let a=0;for(let k=0;k<8;k++)a+=w[k]*h[k];a=Math.abs(a);if(a>m)m=a;}if(m>this.tp)this.tp=m;}}
      this.pkOut=Math.max(this.pkOut,Math.abs(l),Math.abs(r));
      this.sxy+=l*r;this.sxx+=l*l;this.syy+=r*r;if((i&7)===0&&this.xy.length<128)this.xy.push(l,r);
      if(this.meas){const kl=this.kw(l,0),kr=this.kw(r,1);kE+=kl*kl+kr*kr;}
      oL[i]=l;if(oR!==oL)oR[i]=r;
    }
    if(this.meas){this.blk.push(kE/n);if(this.blk.length>Math.round(3*this.fs/n))this.blk.shift();}
    if((++this.n&3)===0){ // ~ every 10.7 ms at 48 kHz
      const msg={tp:this.meas?20*Math.log10(this.tp+1e-9):null,lv:[20*Math.log10(this.pkIn+1e-9),20*Math.log10(this.pkOut+1e-9),useC?this.grMax:0],lim:useL?this.lgMax:0,
        corr:this.sxx+this.syy>1e-9?this.sxy/Math.sqrt(this.sxx*this.syy+1e-12):1,xy:this.xy};
      if(this.meas&&this.blk.length){const B=this.blk,mN=Math.min(B.length,Math.round(0.4*this.fs/n));let a=0,b=0;for(let i=B.length-mN;i<B.length;i++)a+=B[i];for(const v of B)b+=v;
        msg.lufs=[-0.691+10*Math.log10(a/mN+1e-12),-0.691+10*Math.log10(b/B.length+1e-12)];}
      if((this.n&7)===0&&(this.meas||useL||useClip)){let bi=0,bv=-1;for(let k=100;k<N-400;k++){const v=Math.abs(this.scI[(this.sw-1-k-this.laN)&msk]);if(v>bv){bv=v;bi=k;}}
        const c0=this.sw-1-bi-96,a=[],b=[];for(let k=0;k<192;k++){a.push(this.scI[(c0+k-this.laN)&msk]);b.push(this.scO[(c0+k)&msk]);}msg.scope={a,b};}
      this.port.postMessage(msg);this.tp=0;
      this.pkIn=0;this.pkOut=0;this.grMax=0;this.lgMax=0;this.sxy=this.sxx=this.syy=0;this.xy=[];
    }
    return true;
  }
}
registerProcessor('sn-strip',SNStripProc);
