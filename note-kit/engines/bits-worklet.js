// Study Note — delivery lab (Mastering advanced: dither, codec, sample-rate conversion).
// Source: a test tone (fixed, fading or swept) or the input (the 2-mix).
//  dither: quantize to N bits with no dither, TPDF dither, or TPDF + 2nd-order noise shaping (error feedback,
//          NTF = (1 − z^-1)^2). Monitor gain lets you hear the floor; "err" plays only the added error.
//  codec:  gain → hard ceiling (sample peak) → linear-phase low-pass like the band limit of a lossy codec.
//  src:    gain → ceiling → resample to another rate (linear interpolation without filter, or windowed sinc)
//          → back to the context rate with a clean sinc, so only the first conversion leaves marks.
// True peak is read with a 4x polyphase windowed-sinc upsampler (64 taps).
const BL=(n,N)=>0.42-0.5*Math.cos(2*Math.PI*n/(N-1))+0.08*Math.cos(4*Math.PI*n/(N-1));
function sinc(x){return x===0?1:Math.sin(Math.PI*x)/(Math.PI*x);}
class TP{constructor(){const N=64;this.h=new Float32Array(N);for(let n=0;n<N;n++){const x=(n-(N-1)/2)/4;this.h[n]=sinc(x)*BL(n,N);}this.b=new Float32Array(16);this.w=0;}
  push(x){const b=this.b;this.w=(this.w+1)&15;b[this.w]=x;let m=0;for(let k=0;k<4;k++){let a=0;for(let j=0;j<16;j++)a+=this.h[j*4+k]*b[(this.w-j)&15];const v=Math.abs(a);if(v>m)m=v;}return m;}}
class FIR{constructor(fc,N){this.N=N;this.h=new Float32Array(N);let s=0;for(let n=0;n<N;n++){const x=n-(N-1)/2;this.h[n]=2*fc*sinc(2*fc*x)*BL(n,N);s+=this.h[n];}for(let n=0;n<N;n++)this.h[n]/=s;this.b=new Float32Array(512);this.w=0;}
  push(x){const b=this.b,h=this.h,N=this.N;this.w=(this.w+1)&511;b[this.w]=x;let a=0;for(let n=0;n<N;n++)a+=h[n]*b[(this.w-n)&511];return a;}}
// windowed-sinc table for fractional delays: tab[p*2W + (j+W-1)] = h(p/P - j), j = -W+1..W
function kern(fc,W,P){const t=new Float32Array((P+1)*2*W);for(let p=0;p<=P;p++){const fr=p/P;for(let j=-W+1;j<=W;j++){const d=fr-j,u=(d+W)/(2*W);t[p*2*W+j+W-1]=Math.abs(d)>=W?0:2*fc*sinc(2*fc*d)*(0.42-0.5*Math.cos(2*Math.PI*u)+0.08*Math.cos(4*Math.PI*u));}}return t;}
class SNBitsProc extends AudioWorkletProcessor{
  constructor(){super();this.fs=sampleRate;
    this.p={mode:'dither',src:'tone',f:1000,vol:-60,fade:false,sweep:false,bits:16,dith:'none',mon:0,lis:'out',gain:0,ceil:-0.1,lp:0,rate:44100,srcq:'sinc',byp:false};
    this.ph=0;this.t=0;this.n=0;this.e1=[0,0];this.e2=[0,0];this.acc=0;this.accN=0;this.sig=0;
    this.tpA=[new TP(),new TP()];this.tpB=[new TP(),new TP()];this.lpf=null;this.lpHz=-1;this.rate=-1;this.q='';
    this.m={pkA:0,tpA:0,pkB:0,tpB:0,ov:0};
    this.port.onmessage=e=>{Object.assign(this.p,e.data);};}
  setLP(hz){this.lpHz=hz;this.lpf=hz>0?[new FIR(hz/this.fs,191),new FIR(hz/this.fs,191)]:null;}
  setSRC(R,q){this.rate=R;this.q=q;this.r=this.fs/R;this.W=24;this.P=1024;
    this.kd=kern(0.5*Math.min(1,R/this.fs)*0.9,this.W,this.P);this.ku=kern(0.45,this.W,this.P);
    this.X=[new Float32Array(4096),new Float32Array(4096)];this.Y=[new Float32Array(4096),new Float32Array(4096)];this.nIn=0;this.nY=0;this.tOut=this.W;this.uOut=-1;}
  interp(buf,t,k,W,P){const i=Math.floor(t),fr=t-i,p=Math.round(fr*P),o=p*2*W;let a=0;for(let j=-W+1;j<=W;j++)a+=buf[(i+j)&4095]*k[o+j+W-1];return a;}
  process(inputs,outputs){const o=outputs[0],L=o[0],R=o[1]||o[0],P=this.p,fs=this.fs,inp=inputs[0]||[],iL=inp[0],iR=inp[1]||iL,useIn=P.src==='in'&&iL;
    const mode=P.mode,q=Math.pow(2,-(P.bits-1)),mon=Math.pow(10,P.mon/20),g=Math.pow(10,P.gain/20),ce=Math.pow(10,P.ceil/20),M=this.m;
    if(mode==='codec'&&P.lp!==this.lpHz)this.setLP(P.lp);
    if(mode==='src'&&(P.rate!==this.rate||P.srcq!==this.q))this.setSRC(P.rate,P.srcq);
    for(let i=0;i<L.length;i++){
      let x0,x1;
      if(useIn){x0=iL[i];x1=iR[i];}
      else{let f=P.f,lv=P.vol;this.t+=1/fs;
        if(P.sweep){if(this.t>10)this.t=0;f=200*Math.pow(100,this.t/10);}
        if(P.fade){if(this.t>8)this.t=0;lv=P.vol-60*this.t/8;}
        this.ph+=f/fs;if(this.ph>=1)this.ph-=1;this.cf=f;x0=x1=Math.pow(10,lv/20)*Math.sin(2*Math.PI*this.ph);}
      const xs=[x0,x1],out=[0,0];
      for(let c=0;c<2;c++){let x=xs[c];
        if(mode==='dither'){
          if(P.byp){out[c]=x*mon;this.sig+=x*x;continue;}
          const v=P.dith==='shaped'?x-(2*this.e1[c]-this.e2[c]):x;
          const d=P.dith==='none'?0:(Math.random()-Math.random())*q;
          let y=Math.round((v+d)/q)*q;if(y>1-q)y=1-q;if(y<-1)y=-1;
          this.e2[c]=this.e1[c];this.e1[c]=y-v;
          const er=y-x;this.acc+=er*er;this.sig+=x*x;
          out[c]=(P.lis==='err'?er:y)*mon;}
        else{
          x*=g;if(x>ce)x=ce;else if(x<-ce)x=-ce;   // sample-peak ceiling (a simple clipper)
          const a=Math.abs(x);if(a>M.pkA)M.pkA=a;const ta=this.tpA[c].push(x);if(ta>M.tpA)M.tpA=ta;
          if(mode==='codec'){let y=x;if(this.lpf&&!P.byp)y=this.lpf[c].push(x);
            const b=Math.abs(y);if(b>M.pkB)M.pkB=b;if(b>1)M.ov++;const tb=this.tpB[c].push(y);if(tb>M.tpB)M.tpB=tb;out[c]=y;}
          else{this.X[c][this.nIn&4095]=P.byp?x:x;out[c]=x;}}}
      if(mode==='src'){this.nIn++;
        if(!P.byp){const W=this.W,r=this.r;
          while(this.tOut+W<=this.nIn-1){for(let c=0;c<2;c++){let y;
              if(this.q==='lin'){const k=Math.floor(this.tOut),fr=this.tOut-k,X=this.X[c];y=X[k&4095]*(1-fr)+X[(k+1)&4095]*fr;}
              else y=this.interp(this.X[c],this.tOut,this.kd,W,this.P);
              this.Y[c][this.nY&4095]=y;const b=Math.abs(y);if(b>M.pkB)M.pkB=b;if(b>1)M.ov++;const tb=this.tpB[c].push(y);if(tb>M.tpB)M.tpB=tb;}
            this.nY++;this.tOut+=r;}
          if(this.uOut<0&&this.nY>=W+4)this.uOut=0;
          if(this.uOut>=0){if(this.uOut+W>this.nY-1)this.uOut=this.nY-1-W;for(let c=0;c<2;c++)out[c]=this.interp(this.Y[c],this.uOut,this.ku,W,this.P);this.uOut+=1/r;}
          else out[0]=out[1]=0;}}
      if(mode!=='dither'){out[0]*=0.5;out[1]*=0.5;}
      else{for(let c=0;c<2;c++){const v=out[c];out[c]=Math.abs(v)>0.7?Math.sign(v)*(0.7+0.25*Math.tanh((Math.abs(v)-0.7)/0.25)):v;}}
      L[i]=out[0];R[i]=out[1];this.accN++;}
    if((++this.n)%24===0){const db=v=>20*Math.log10(v+1e-12);
      this.port.postMessage({f:this.cf||P.f,noise:10*Math.log10(this.acc/(2*this.accN)+1e-30),sig:10*Math.log10(this.sig/(2*this.accN)+1e-30),
        pkA:db(M.pkA),tpA:db(M.tpA),pkB:db(M.pkB),tpB:db(M.tpB),ov:M.ov/(this.accN/fs)});
      this.acc=0;this.sig=0;this.accN=0;M.pkA=M.tpA=M.pkB=M.tpB=0;M.ov=0;}
    return true;}}
registerProcessor('sn-bits',SNBitsProc);
