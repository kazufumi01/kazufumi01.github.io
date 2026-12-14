// Study Note — waveshaper lab (Advanced 8 saturation, Advanced 9 aliasing).
// Source: a test tone (fixed or swept) or the input (a stem). It goes through a waveshaper (hard clip, tanh,
// asymmetric "tube", with an optional bias) that runs at 1x, 2x, 4x or 8x the sample rate. Above 1x the
// input is upsampled and the result low-passed (Blackman windowed sinc) before decimation, so harmonics above
// Nyquist are removed instead of folding back. Mix blends the dry signal, delayed to match the filter latency.
class SNAliasProc extends AudioWorkletProcessor{
  constructor(){super();this.fs=sampleRate;this.p={src:'tone',f:4000,sweep:false,drive:12,shape:'hard',bias:0,mix:1,os:1,vol:-12,on:true};
    this.ph=0;this.sw=0;this.n=0;this.os=0;this.h=null;this.buf=new Float32Array(2048);this.ub=new Float32Array(2048);this.w=0;this.uw=0;
    this.dl=new Float32Array(256);this.dw=0;this.dcx=0;this.dcy=0;this.pk=0;this.setOS(1);
    this.port.onmessage=e=>{Object.assign(this.p,e.data);if(this.p.os!==this.os)this.setOS(this.p.os);};}
  setOS(os){this.os=os;this.buf.fill(0);this.ub.fill(0);if(os===1){this.h=null;return;}const N=24*os+1,fc=0.45/os,h=new Float32Array(N);let s=0;
    for(let n=0;n<N;n++){const x=n-(N-1)/2,sn=x===0?2*fc:Math.sin(2*Math.PI*fc*x)/(Math.PI*x),w=0.42-0.5*Math.cos(2*Math.PI*n/(N-1))+0.08*Math.cos(4*Math.PI*n/(N-1));h[n]=sn*w;s+=h[n];}
    for(let n=0;n<N;n++)h[n]/=s;this.h=h;}
  sh(x){const P=this.p,s=P.shape;if(s==='none')return x;const b=P.bias+(s==='tube'?0.3:0);const f=v=>s==='hard'?(v>1?1:v<-1?-1:v):Math.tanh(v);return f(x+b)-f(b);}
  process(inputs,outputs){const o=outputs[0],L=o[0],R=o[1]||o[0],P=this.p,os=this.os,fs=this.fs,g=Math.pow(10,P.drive/20),v=Math.pow(10,P.vol/20),msk=2047,inp=inputs[0]||[],iL=inp[0],iR=inp[1]||iL,useIn=P.src==='in';
    const h=this.h,N=h?h.length:0,lat=os===1?0:(useIn?24:12),mix=P.mix==null?1:P.mix,norm=P.shape==='none'?1/Math.max(1,g):1;
    for(let i=0;i<L.length;i++){let x0;
      if(useIn){x0=iL?(iL[i]+iR[i])*0.5:0;}else{let f=P.f;if(P.sweep){this.sw+=1/fs;if(this.sw>8)this.sw=0;f=200*Math.pow(60,this.sw/8);}this.inc=f/(fs*os);}
      let y=0;
      for(let k=0;k<os;k++){let x;
        if(useIn){if(os===1)x=x0;else{this.ub[this.uw&msk]=k===0?x0*os:0;this.uw++;let a=0;for(let n=0;n<N;n++)a+=h[n]*this.ub[(this.uw-1-n)&msk];x=a;}}
        else{this.ph+=this.inc;if(this.ph>=1)this.ph-=1;x=Math.sin(2*Math.PI*this.ph);}
        const z=this.sh(g*x)*norm;
        if(os===1)y=z;else{this.buf[this.w&msk]=z;this.w++;}}
      if(os>1){let a=0;for(let n=0;n<N;n++)a+=h[n]*this.buf[(this.w-1-n)&msk];y=a;}
      // dry, delayed to line up with the oversampling filters
      const dry=useIn?x0:Math.sin(2*Math.PI*(this.ph-lat*this.inc*os));this.dl[this.dw&255]=dry;this.dw++;
      const d=this.dl[(this.dw-1-lat)&255];
      // DC blocker (bias makes DC)
      const dc=y-this.dcx+0.9995*this.dcy;this.dcx=y;this.dcy=dc;
      let out=mix*dc+(1-mix)*d;out*=v;this.pk=Math.max(this.pk,Math.abs(g*(useIn?x0:1)));
      L[i]=R[i]=P.on?out:0;}
    if((++this.n)%8===0){this.port.postMessage({f:P.sweep?200*Math.pow(60,this.sw/8):P.f,pk:this.pk});this.pk=0;}
    return true;}}
registerProcessor('sn-alias',SNAliasProc);
