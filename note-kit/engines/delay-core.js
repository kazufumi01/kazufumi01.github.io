// Study Note — delay core, shared by the page (to draw the echo response) and the AudioWorklet (to play it).
// A stereo delay line with feedback through a low-cut / high-cut pair and an optional tanh saturator, read with
// linear interpolation. Tape mode glides the delay time (pitch bends when Time moves) and adds wow;
// digital mode jumps to a new time with a short crossfade. Ping-pong crosses the feedback between L and R.
(function(g){
class SNDelayCore{
  constructor(fs){this.fs=fs;this.N=1<<17;this.bL=new Float32Array(this.N);this.bR=new Float32Array(this.N);this.w=0;
    this.p={time:300,fb:0.4,lc:80,hc:8000,drive:0,mode:'digital',wow:0,rate:0.6,mix:0.5,pp:false};this.cur=300;this.old=300;this.xf=1;this.ph=0;
    this.lpL=0;this.lpR=0;this.hpL=0;this.hpR=0;this.hxL=0;this.hxR=0;}
  set(o){const P=this.p,prev=P.time;Object.assign(P,o);if(P.mode==='digital'&&o.time!=null&&o.time!==prev){this.old=this.cur;this.cur=P.time;this.xf=0;}}
  read(b,d){const N=this.N,pos=this.w-d*this.fs/1000,i=Math.floor(pos),f=pos-i,a=b[(i%N+N)%N],c=b[((i+1)%N+N)%N];return a+(c-a)*f;}
  tap(b){const P=this.p;if(P.mode==='tape'){const k=1-Math.exp(-1/(this.fs*0.25));this.cur+=(P.time-this.cur)*k;this.ph+=P.rate/this.fs;const d=this.cur+P.wow*Math.sin(2*Math.PI*this.ph);return this.read(b,Math.max(0.05,d));}
    if(this.xf<1){this.xf=Math.min(1,this.xf+1/(this.fs*0.01));return this.read(b,this.old)*(1-this.xf)+this.read(b,this.cur)*this.xf;}return this.read(b,this.cur);}
  // one sample, stereo; returns [wetL, wetR]
  step(xl,xr){const P=this.p,fs=this.fs;const cpos=this.w,save=this.xf,saveCur=this.cur,savePh=this.ph;
    let yl=this.tap(this.bL);const xfAfter=this.xf,curAfter=this.cur,phAfter=this.ph;this.xf=save;this.cur=saveCur;this.ph=savePh;let yr=this.tap(this.bR);this.xf=xfAfter;this.cur=curAfter;this.ph=phAfter;
    // filters in the loop: 1-pole high-cut and 1-pole low-cut
    const ah=Math.exp(-2*Math.PI*P.hc/fs),al=Math.exp(-2*Math.PI*P.lc/fs);
    this.lpL=yl+(this.lpL-yl)*ah;this.lpR=yr+(this.lpR-yr)*ah;let fl=this.lpL,fr=this.lpR;
    const hl=al*(this.hpL+fl-this.hxL),hr=al*(this.hpR+fr-this.hxR);this.hxL=fl;this.hxR=fr;this.hpL=hl;this.hpR=hr;fl=hl;fr=hr;
    if(P.drive>0){const g=Math.pow(10,P.drive/20);fl=Math.tanh(fl*g)/g*Math.min(1,1/Math.tanh(1));fr=Math.tanh(fr*g)/g*Math.min(1,1/Math.tanh(1));}
    const N=this.N,j=cpos&(N-1);
    if(P.pp){this.bL[j]=(xl+xr)*0.5+fr*P.fb;this.bR[j]=fl*P.fb;}else{this.bL[j]=xl+fl*P.fb;this.bR[j]=xr+fr*P.fb;}
    this.w=cpos+1;return [yl,yr];}
}
g.SNDelayCore=SNDelayCore;
})(typeof globalThis!=='undefined'?globalThis:self);
