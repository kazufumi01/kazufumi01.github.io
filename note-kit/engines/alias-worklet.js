// Study Note — aliasing lab. A test tone (fixed or swept) goes through a waveshaper (hard clip / tanh) that runs
// at 1x, 2x, 4x or 8x the sample rate. Above 1x the oversampled signal is low-passed (Blackman windowed sinc)
// before it is decimated, so harmonics above Nyquist are removed instead of folding back as aliases.
class SNAliasProc extends AudioWorkletProcessor{
  constructor(){super();this.fs=sampleRate;this.p={f:4000,sweep:false,drive:12,shape:'hard',os:1,vol:-12,on:true};
    this.ph=0;this.sw=0;this.n=0;this.os=0;this.h=null;this.buf=new Float32Array(1024);this.w=0;this.setOS(1);
    this.port.onmessage=e=>{Object.assign(this.p,e.data);if(this.p.os!==this.os)this.setOS(this.p.os);};}
  setOS(os){this.os=os;if(os===1){this.h=null;return;}const N=24*os+1,fc=0.45/os,h=new Float32Array(N);let s=0;
    for(let n=0;n<N;n++){const x=n-(N-1)/2,sn=x===0?2*fc:Math.sin(2*Math.PI*fc*x)/(Math.PI*x),w=0.42-0.5*Math.cos(2*Math.PI*n/(N-1))+0.08*Math.cos(4*Math.PI*n/(N-1));h[n]=sn*w;s+=h[n];}
    for(let n=0;n<N;n++)h[n]/=s;this.h=h;this.buf.fill(0);}
  process(_,outputs){const o=outputs[0],L=o[0],R=o[1]||o[0],P=this.p,os=this.os,fs=this.fs,g=Math.pow(10,P.drive/20),v=Math.pow(10,P.vol/20),msk=1023;
    const hard=P.shape==='hard',soft=P.shape==='soft';
    for(let i=0;i<L.length;i++){let f=P.f;if(P.sweep){this.sw+=1/fs;if(this.sw>8)this.sw=0;f=200*Math.pow(60,this.sw/8);}
      const inc=f/(fs*os);let y=0;
      for(let k=0;k<os;k++){this.ph+=inc;if(this.ph>=1)this.ph-=1;let x=g*Math.sin(2*Math.PI*this.ph);
        if(hard)x=x>1?1:x<-1?-1:x;else if(soft)x=Math.tanh(x);
        if(os===1)y=x;else{this.buf[this.w&msk]=x;this.w++;}}
      if(os>1){const h=this.h,N=h.length;let a=0;for(let n=0;n<N;n++)a+=h[n]*this.buf[(this.w-1-n)&msk];y=a;}
      if(!hard&&!soft)y/=Math.max(1,g);
      L[i]=R[i]=P.on?y*v:0;}
    if(P.sweep&&(++this.n|0)%8===0)this.port.postMessage({f:200*Math.pow(60,this.sw/8)});
    return true;}}
registerProcessor('sn-alias',SNAliasProc);
