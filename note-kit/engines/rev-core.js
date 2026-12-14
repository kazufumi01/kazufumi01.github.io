// Study Note — reverb core, shared by the page (to draw the impulse response) and the AudioWorklet (to play it).
// Pre-delay → early reflections (10 taps read from the pre-delay line, panned L/R) and
// pre-delay → 4 series all-pass diffusers → 8-line feedback delay network (Hadamard matrix).
// Each FDN line has a 1-pole low-pass (Damp) and a gain set from the decay time:
// g = 10^(−3·D/(RT60·fs)), so every line loses 60 dB in RT60 seconds. Mod moves 4 line lengths slowly.
(function(g){
const P2=n=>{let k=1;while(k<n)k<<=1;return k;};
const FDN=[29.7,37.1,41.1,43.7,53.3,59.9,67.1,73.3],AP=[4.77,3.59,12.73,9.31],ERT=[7.1,11.3,16.9,23.2,28.7,36.1,42.9,52.4,60.8,71.5];
const SL=[1,-1,1,-1,1,-1,1,-1],SR=[1,1,-1,-1,1,1,-1,-1],SI=[1,-1,-1,1,1,1,-1,-1];
class SNRevCore{
  constructor(fs){this.fs=fs;this.p={pre:20,size:1,er:-6,decay:1.8,damp:6000,diff:0.7,mod:0.3,lc:80,tl:1};
    this.PN=P2(fs*0.75);this.pb=new Float32Array(this.PN);this.pw=0;
    this.LN=P2(fs*0.16);this.lines=FDN.map(()=>new Float32Array(this.LN));this.lw=0;this.lp=new Float64Array(8);
    this.aps=AP.map(ms=>({b:new Float32Array(P2(fs*0.03)),w:0,d:Math.round(ms/1000*fs)}));
    this.ph=[0,0.25,0.5,0.75];this.hpL=0;this.hpR=0;this.hxL=0;this.hxR=0;this.upd();}
  set(o){Object.assign(this.p,o);this.upd();}
  upd(){const P=this.p,fs=this.fs;this.D=FDN.map(ms=>Math.round(ms*P.size/1000*fs));this.G=this.D.map(d=>Math.pow(10,-3*d/(Math.max(0.05,P.decay)*fs)));
    this.a=P.damp>=19999?0:Math.exp(-2*Math.PI*Math.min(P.damp,fs*0.45)/fs);this.al=Math.exp(-2*Math.PI*P.lc/fs);
    this.erT=ERT.map(ms=>(P.pre+ms*P.size)/1000*fs);this.erG=ERT.map((ms,k)=>Math.pow(10,P.er/20)*Math.pow(0.82,k)*(1+0.3*Math.sin(k*2.1)));
    this.preS=P.pre/1000*fs;this.modS=P.mod*0.0006*fs;}
  rd(b,N,w,d){const pos=w-d,i=Math.floor(pos),f=pos-i;return b[(i%N+N)%N]*(1-f)+b[((i+1)%N+N)%N]*f;}
  // one sample, stereo; returns [wetL, wetR] (the wet signal only)
  step(xl,xr){const P=this.p,fs=this.fs,PN=this.PN;
    this.pb[this.pw&(PN-1)]=(xl+xr)*0.5;
    // early reflections
    let el=0,er=0;for(let k=0;k<10;k++){const v=this.rd(this.pb,PN,this.pw,this.erT[k])*this.erG[k];if(k&1){er+=v;el+=v*0.35;}else{el+=v;er+=v*0.35;}}
    // diffusers
    let x=this.rd(this.pb,PN,this.pw,this.preS);const gd=P.diff;
    for(const a of this.aps){const N=a.b.length,dl=a.b[(a.w-a.d+N)&(N-1)],v=x+gd*dl;a.b[a.w&(N-1)]=v;x=dl-gd*v;a.w++;}
    this.pw++;
    // FDN
    const LN=this.LN,y=new Array(8);
    for(let i=0;i<8;i++){let d=this.D[i];if(i<4&&this.modS>0){this.ph[i]+=(0.31+0.17*i)/fs;d+=this.modS*Math.sin(2*Math.PI*this.ph[i]);}
      let v=this.rd(this.lines[i],LN,this.lw,d);this.lp[i]=v+(this.lp[i]-v)*this.a;y[i]=this.lp[i]*this.G[i];}
    // fast Walsh-Hadamard, scaled to stay energy-preserving
    for(let h=1;h<8;h<<=1)for(let i=0;i<8;i+=h<<1)for(let j=i;j<i+h;j++){const u=y[j],v=y[j+h];y[j]=u+v;y[j+h]=u-v;}
    const s=1/Math.sqrt(8);let tl=0,tr=0;const j=this.lw&(LN-1);
    for(let i=0;i<8;i++){const m=y[i]*s;this.lines[i][j]=m+x*SI[i]*0.5;tl+=this.lp[i]*this.G[i]*SL[i];tr+=this.lp[i]*this.G[i]*SR[i];}
    this.lw++;
    const tg=0.9*P.tl;let ol=el+tl*tg,or=er+tr*tg;
    const hl=this.al*(this.hpL+ol-this.hxL),hr=this.al*(this.hpR+or-this.hxR);this.hxL=ol;this.hxR=or;this.hpL=hl;this.hpR=hr;
    return [hl,hr];}
}
g.SNRevCore=SNRevCore;
})(typeof globalThis!=='undefined'?globalThis:self);
