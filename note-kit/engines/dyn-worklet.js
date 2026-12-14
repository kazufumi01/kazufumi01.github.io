// Study Note — dynamics lab (Advanced 4–7). One processor, four modes:
//   comp : compressor with peak / RMS detection, feed-forward or feedback, soft knee, attack / release in the dB domain
//   sc   : the same compressor keyed by input 2 (sidechain), with a high-pass in the detector
//   mb   : three-band compressor (Linkwitz-Riley 4th-order crossovers, the low band all-pass compensated)
//   ts   : transient shaper (fast and slow envelopes; their difference drives attack / sustain gain)
// Every ~11 ms it posts min/max traces for the display: input, detector level, gain reduction, output.
class Biq{constructor(){this.z1=0;this.z2=0;this.set('lp',1000,0.7071,48000);}
  set(t,f,q,fs){const w=2*Math.PI*f/fs,c=Math.cos(w),s=Math.sin(w),a=s/(2*q);let b0,b1,b2;if(t==='lp'){b0=(1-c)/2;b1=1-c;b2=(1-c)/2;}else{b0=(1+c)/2;b1=-(1+c);b2=(1+c)/2;}const a0=1+a;this.b0=b0/a0;this.b1=b1/a0;this.b2=b2/a0;this.a1=-2*c/a0;this.a2=(1-a)/a0;}
  run(x){const y=this.b0*x+this.z1;this.z1=this.b1*x-this.a1*y+this.z2;this.z2=this.b2*x-this.a2*y;return y;}}
const LR=(t,f,fs)=>{const a=new Biq(),b=new Biq();a.set(t,f,0.7071,fs);b.set(t,f,0.7071,fs);return x=>b.run(a.run(x));};
const db=x=>20*Math.log10(Math.abs(x)+1e-9);
class Comp{constructor(fs){this.fs=fs;this.gr=0;this.ms=0;}
  gain(L,P){const T=P.thr,R=P.ratio,K=P.knee||0;let o;if(K>0&&Math.abs(L-T)<=K/2)o=L+(1/R-1)*Math.pow(L-T+K/2,2)/(2*K);else o=L>T?T+(L-T)/R:L;return o-L;}
  step(x,P){let L;if(P.det==='rms'){const a=Math.exp(-1/(this.fs*Math.max(1,P.rmsw||20)/1000));this.ms=a*this.ms+(1-a)*x*x;L=10*Math.log10(this.ms+1e-12)+3.01;}else L=db(x);
    const tg=this.gain(L,P),aA=Math.exp(-1/(this.fs*Math.max(0.05,P.att)/1000)),aR=Math.exp(-1/(this.fs*Math.max(5,P.rel)/1000));
    this.gr=tg<this.gr?tg+(this.gr-tg)*aA:tg+(this.gr-tg)*aR;return L;}}
class SNDynProc extends AudioWorkletProcessor{
  constructor(){super();this.fs=sampleRate;
    this.p={mode:'comp',thr:-20,ratio:4,knee:0,att:10,rel:120,det:'peak',rmsw:20,topo:'ff',makeup:0,schpf:0,key:false,listen:'out',
      x1:200,x2:2500,bands:[{thr:-20,ratio:3},{thr:-20,ratio:3},{thr:-20,ratio:3}],solo:-1,attk:0,sust:0,byp:false,keyvol:0};
    this.c=new Comp(this.fs);this.cb=[new Comp(this.fs),new Comp(this.fs),new Comp(this.fs)];this.prevOut=0;this.mkX();this.sc=new Biq();this.sc2=new Biq();this.scf=0;
    this.ef=0;this.es=0;this.n=0;this.acc=this.blank();
    this.port.onmessage=e=>{const o=this.p;Object.assign(o,e.data);if(e.data.x1!=null||e.data.x2!=null)this.mkX();if(o.schpf!==this.scf){this.scf=o.schpf;if(o.schpf>0){this.sc.set('hp',o.schpf,0.7071,this.fs);this.sc2.set('hp',o.schpf,0.7071,this.fs);}}};}
  mkX(){const fs=this.fs,P=this.p;this.X=[0,1].map(()=>({lo:LR('lp',P.x1,fs),hi:LR('hp',P.x1,fs),apL:LR('lp',P.x2,fs),apH:LR('hp',P.x2,fs),m:LR('lp',P.x2,fs),h:LR('hp',P.x2,fs)}));}
  blank(){return {inMx:-120,detMx:-120,grMn:0,outMx:-120,keyMx:-120,g:[0,0,0],ts:0};}
  process(inputs,outputs){const P=this.p,I=inputs[0]||[],K=inputs[1]||[],O=outputs[0],n=O[0].length,iL=I[0],iR=I[1]||iL,kL=K[0],kR=K[1]||kL,oL=O[0],oR=O[1]||O[0];
    const mk=Math.pow(10,(P.makeup||0)/20),kv=Math.pow(10,(P.keyvol||0)/20),A=this.acc;
    for(let i=0;i<n;i++){let l=iL?iL[i]:0,r=iR?iR[i]:0;const kl=kL?kL[i]:0,kr=kR?kR[i]:0;const xm=Math.max(Math.abs(l),Math.abs(r));A.inMx=Math.max(A.inMx,db(xm));
      if(P.byp){oL[i]=l+(P.key?kl*kv:0);oR[i]=r+(P.key?kr*kv:0);A.outMx=Math.max(A.outMx,db(xm));continue;}
      if(P.mode==='mb'){const outs=[0,0];for(let c=0;c<2;c++){const x=c?r:l,X=this.X[c];const lo0=X.lo(x),rest=X.hi(x),lo=X.apL(lo0)+X.apH(lo0),mid=X.m(rest),hi=X.h(rest);
          const B=[lo,mid,hi];let s=0;for(let b=0;b<3;b++){if(c===0){const pk=Math.max(Math.abs(B[b]),0);this.cb[b].step(pk,{...P,thr:P.bands[b].thr,ratio:P.bands[b].ratio});A.g[b]=Math.min(A.g[b],this.cb[b].gr);}
            const g=Math.pow(10,this.cb[b].gr/20);if(P.solo<0||P.solo===b)s+=B[b]*g;}outs[c]=s*mk;}
        l=outs[0];r=outs[1];}
      else if(P.mode==='ts'){const x=xm,af=Math.exp(-1/(this.fs*0.001)),rf=Math.exp(-1/(this.fs*0.03)),as=Math.exp(-1/(this.fs*0.03)),rs=Math.exp(-1/(this.fs*0.3));
        this.ef=x>this.ef?x+(this.ef-x)*af:x+(this.ef-x)*rf;this.es=x>this.es?x+(this.es-x)*as:x+(this.es-x)*rs;
        const d=db(this.ef)-db(this.es),gdb=P.attk*Math.min(1,Math.max(0,d/6))+P.sust*Math.min(1,Math.max(0,-d/6)),g=Math.pow(10,gdb/20)*mk;
        A.ts=Math.abs(gdb)>Math.abs(A.ts)?gdb:A.ts;A.detMx=Math.max(A.detMx,d);l*=g;r*=g;}
      else{let dsrc;if(P.mode==='sc'&&P.key)dsrc=Math.max(Math.abs(kl),Math.abs(kr));else dsrc=P.topo==='fb'?this.prevOut:xm;
        let scs=(P.mode==='sc'&&P.key)?(kl+kr)*0.5:(l+r)*0.5;if(P.schpf>0){scs=this.sc2.run(this.sc.run(scs));dsrc=Math.abs(scs);}this.scs=scs;
        const Ld=this.c.step(dsrc,P);A.detMx=Math.max(A.detMx,Ld);A.grMn=Math.min(A.grMn,this.c.gr);const g=Math.pow(10,this.c.gr/20)*mk;l*=g;r*=g;this.prevOut=Math.max(Math.abs(l),Math.abs(r))/mk;}
      if(P.listen==='sc'&&(P.mode==='comp'||P.mode==='sc')){l=r=this.scs||0;oL[i]=l;oR[i]=r;A.outMx=Math.max(A.outMx,db(l));continue;}
      A.outMx=Math.max(A.outMx,db(Math.max(Math.abs(l),Math.abs(r))));
      if(P.key){l+=kl*kv;r+=kr*kv;A.keyMx=Math.max(A.keyMx,db(Math.max(Math.abs(kl),Math.abs(kr))));}
      oL[i]=l;oR[i]=r;}
    if((++this.n&3)===0){this.port.postMessage(A);this.acc=this.blank();}
    return true;}}
registerProcessor('sn-dyn',SNDynProc);
