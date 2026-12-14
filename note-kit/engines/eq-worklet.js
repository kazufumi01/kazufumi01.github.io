// ---- EQ worklet: RBJ biquad cascade with smoothed parameters (continuous sweeps, no zipper noise) ----
class EQLabProc extends AudioWorkletProcessor{
  constructor(){
    super();this.fs=sampleRate;this.N=1<<16;this.ring=[new Float32Array(this.N),new Float32Array(this.N)];this.w=0;this.chains=[];this.xf=Math.round(this.fs*0.03);
    this.k=1-Math.exp(-32/(this.fs*0.012)); // ~12 ms parameter smoothing, updated every 32 samples
    this.port.onmessage=e=>this.set(e.data);
  }
  tgtOf(b){return {f:Math.log2(Math.max(10,b.f)),g:b.g,q:Math.log2(Math.max(0.05,b.q))};}
  set(d){
    const key=JSON.stringify([d.qMode,d.lat,d.out,d.bands.map(b=>[b.on,b.type,b.slope])]);
    const cur=this.chains[this.chains.length-1];
    if(cur&&cur.key===key){cur.bands.forEach((b,i)=>{const s=d.bands[i];b.tgt=this.tgtOf(s);b.dyn=!!s.dyn;b.thr=s.thr==null?-45:s.thr;b.spd=s.spd==null?1:s.spd;if(!b.dyn)b.amt=1;});return;}
    // structural change (band on/off, type, slope, Q mode, latency, bypass/delta): new chain, warmed on recent input, then crossfaded
    const ch={key,lat:Math.min(this.N-8192,d.lat|0),out:d.out,qMode:d.qMode,fade:cur?0:this.xf,bands:d.bands.map((b,i)=>{const t=this.tgtOf(b),pb=cur&&cur.bands[i],dyn=!!b.dyn;const o={on:b.on,type:b.type,slope:b.slope,cur:{...t},tgt:{...t},secs:[],dyn,thr:b.thr==null?-45:b.thr,spd:b.spd==null?1:b.spd,amt:1,env:0,bp:{z1:0,z2:0},bpc:null};if(dyn&&pb&&pb.dyn){o.amt=pb.amt;o.env=pb.env;o.bp={z1:pb.bp.z1,z2:pb.bp.z2};o.cur.g=t.g*o.amt;}return o;})};
    this.coefs(ch,true);
    const W=Math.min(8192,this.N-ch.lat-8);
    for(let n=W;n>0;n--){const r=(this.w-ch.lat-n+this.N*4)%this.N;this.run(ch,this.ring[0][r],this.ring[1][r]);}
    this.chains.push(ch);if(this.chains.length>2)this.chains.splice(0,this.chains.length-2);
  }
  coefs(ch,init){
    for(const b of ch.bands){
      if(!b.on){b.secs=[];continue;}
      if(b.dyn&&!init){const db=20*Math.log10(b.env+1e-9);b.amt=Math.max(0,Math.min(1,(db-b.thr)/6));}else if(!b.dyn)b.amt=1;
      if(!init){b.cur.f+=(b.tgt.f-b.cur.f)*this.k;b.cur.g+=((b.dyn?b.tgt.g*b.amt:b.tgt.g)-b.cur.g)*this.k;b.cur.q+=(b.tgt.q-b.cur.q)*this.k;}
      if(b.dyn){const f=Math.pow(2,b.cur.f),Q=Math.max(1,Math.pow(2,b.cur.q)),w0=2*Math.PI*Math.min(f,this.fs*0.45)/this.fs,al=Math.sin(w0)/(2*Q),a0=1+al;b.bpc={b0:al/a0,b2:-al/a0,a1:-2*Math.cos(w0)/a0,a2:(1-al)/a0};const T=[[3,60],[10,150],[30,400]][b.spd]||[10,150];b.ak=1-Math.exp(-1/(this.fs*T[0]/1000));b.rk=1-Math.exp(-1/(this.fs*T[1]/1000));}
      const p={type:b.type,slope:b.slope,f:Math.pow(2,b.cur.f),g:b.cur.g,q:Math.pow(2,b.cur.q)};
      const ss=EQCore.sections(p,ch.qMode);
      ss.forEach((s,i)=>{const c=EQCore.digitalSec(s,p.f,this.fs);const o=b.secs[i]||(b.secs[i]={z:[0,0,0,0]});o.b0=c.b0;o.b1=c.b1;o.b2=c.b2;o.a1=c.a1;o.a2=c.a2;});
      b.secs.length=ss.length;
    }
  }
  side(ch,l,r){ // dynamic bands: band-pass sidechain -> peak envelope (mono)
    const x=(l+r)*0.5;
    for(const b of ch.bands){if(!b.dyn||!b.on||!b.bpc)continue;const c=b.bpc,y=c.b0*x+b.bp.z1;b.bp.z1=-c.a1*y+b.bp.z2;b.bp.z2=c.b2*x-c.a2*y;const a=Math.abs(y);b.env+=(a-b.env)*(a>b.env?b.ak:b.rk);}
  }
  run(ch,xl,xr){ // Transposed Direct Form II, both channels; result in this.yl / this.yr (no allocation per sample)
    let l=xl,r=xr;
    for(const b of ch.bands)for(const s of b.secs){const z=s.z;
      let y=s.b0*l+z[0];z[0]=s.b1*l-s.a1*y+z[1];z[1]=s.b2*l-s.a2*y;l=y;
      y=s.b0*r+z[2];z[2]=s.b1*r-s.a1*y+z[3];z[3]=s.b2*r-s.a2*y;r=y;}
    this.yl=l;this.yr=r;
  }
  process(inputs,outputs){
    const inp=inputs[0],out=outputs[0],n=out[0].length,iL=inp[0],iR=inp[1]||inp[0];
    for(let i=0;i<n;i++){this.ring[0][(this.w+i)%this.N]=iL?iL[i]:0;this.ring[1][(this.w+i)%this.N]=iR?iR[i]:0;}
    const oL=out[0],oR=out[1]||out[0];oL.fill(0);if(oR!==oL)oR.fill(0);
    const chs=this.chains,last=chs.length-1;
    for(let c=0;c<chs.length;c++){
      const ch=chs[c];
      for(let i0=0;i0<n;i0+=32){
        this.coefs(ch,false);
        for(let i=i0;i<Math.min(n,i0+32);i++){
          const r=(this.w+i-ch.lat+this.N*4)%this.N,dl=this.ring[0][r],dr=this.ring[1][r];
          this.side(ch,dl,dr);this.run(ch,dl,dr);let l=this.yl,rr=this.yr;
          if(ch.out==='dry'){l=dl;rr=dr;}else if(ch.out==='delta'){l-=dl;rr-=dr;}
          let wgt=1;
          if(chs.length>1){const nf=Math.min(1,(chs[last].fade+(i-0))/this.xf);wgt=c===last?nf:1-nf;}
          oL[i]+=l*wgt;if(oR!==oL)oR[i]+=rr*wgt;
        }
      }
    }
    if(chs.length>1){chs[last].fade+=n;if(chs[last].fade>=this.xf)chs.splice(0,last);}
    this.w=(this.w+n)%this.N;
    const lc=chs[chs.length-1];if(((this.pc=(this.pc|0)+1)&7)===0&&lc)this.port.postMessage({amt:lc.bands.map(b=>b.dyn&&b.on?b.amt:1)});
    return true;
  }
}
registerProcessor('eqlab-proc',EQLabProc);
