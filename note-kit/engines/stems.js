// Study Note — synthesized multitrack stems (drums, bass, keys, lead) for the Basic course.
// 4 bars at 92 BPM. Every stem is built with the problems the course fixes on purpose:
//   lead / keys : low rumble (35-50 Hz), a low-mid bump (~250 Hz), and a harsh band (~3.5 kHz) that grows on loud notes
//   drums       : spill-like low thump in the hats, so a high-pass on cymbals is audible
// Same seed every time, so every learner hears the same material.
(function(){
const BPM=92;
function make(ctx){
  const sr=ctx.sampleRate,beat=60/BPM,bars=4,len=Math.round(sr*beat*4*bars),s16=beat/4;
  let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647*2-1;};
  const mk=()=>{const b=ctx.createBuffer(2,len,sr);return {b,L:b.getChannelData(0),R:b.getChannelData(1)};};
  const add=(T,t0,fn,dur,gl=1,gr=1)=>{const s=Math.round(t0*sr);if(s>=len)return;const n=Math.min(Math.round(dur*sr),len-s),fd=Math.round(sr*0.008);
    for(let i=0;i<n;i++){let v=fn(i/sr,i);const r=n-1-i;if(r<fd)v*=r/fd;T.L[s+i]+=v*gl;T.R[s+i]+=v*gr;}};
  const norm=(T,pk)=>{let m=1e-9;for(let i=0;i<len;i++)m=Math.max(m,Math.abs(T.L[i]),Math.abs(T.R[i]));const g=pk/m;for(let i=0;i<len;i++){T.L[i]*=g;T.R[i]*=g;}};
  const formant=(f,hot)=>1+1.6*Math.exp(-Math.pow(Math.log2(f/250),2)/0.25)+hot*Math.exp(-Math.pow(Math.log2(f/3500),2)/0.12);
  const rumble=(T,amt)=>{let ph=0,lp=0;for(let i=0;i<len;i++){ph+=2*Math.PI*(42+6*Math.sin(i/sr*0.7))/sr;lp+=0.002*(rnd()-lp);const v=(Math.sin(ph)*0.6+lp*8)*amt;T.L[i]+=v;T.R[i]+=v;}};
  // ---- drums ----
  const D=mk(),H=mk();
  for(let bar=0;bar<bars;bar++){const o=bar*16;
    for(const st of[0,6,8,11])add(D,(o+st)*s16,(()=>{let ph=0;return t=>{const f=48+80*Math.exp(-t*28);ph+=2*Math.PI*f/sr;return Math.sin(ph)*Math.exp(-t*7)*0.8;};})(),0.5);
    for(const st of[4,12])add(D,(o+st)*s16,t=>rnd()*0.5*Math.exp(-t*20)+Math.sin(2*Math.PI*190*t)*0.38*Math.exp(-t*28),0.32);
    // hats / cymbal spot mic: own track, with kick bleed and low thump (what a high-pass removes)
    for(let st=0;st<16;st+=2){let lp=0;add(H,(o+st)*s16,t=>{const n=rnd();lp+=0.6*(n-lp);return (n-lp)*0.3*Math.exp(-t*(st%4===2?38:58));},0.14,0.75,1);}
    for(const st of[0,6,8,11])add(H,(o+st)*s16,(()=>{let ph=0;return t=>{const f=48+80*Math.exp(-t*28);ph+=2*Math.PI*f/sr;return Math.sin(ph)*Math.exp(-t*7)*0.16;};})(),0.5);
    for(const st of[4,12])add(H,(o+st)*s16,t=>Math.sin(2*Math.PI*190*t)*0.08*Math.exp(-t*28)+rnd()*0.05*Math.exp(-t*20),0.3);
  }
  norm(D,0.55);norm(H,0.4);
  // ---- bass ----
  const B=mk();const prog=[[55,[220,261.63,329.63,392]],[43.65,[174.61,220,261.63,329.63]],[65.41,[196,261.63,329.63,392]],[49,[196,246.94,293.66,392]]];
  prog.forEach(([f0],bar)=>{for(const [st,m] of [[0,1],[3,1],[6,1],[8,1],[11,1],[14,2]])add(B,(bar*16+st)*s16,t=>{const f=f0*m;return (Math.sin(2*Math.PI*f*t)+0.3*Math.sin(4*Math.PI*f*t)+0.12*Math.sin(6*Math.PI*f*t))*Math.min(1,t*200)*Math.exp(-t*1.8);},s16*2.7);});
  norm(B,0.5);
  // ---- keys (muddy low-mid chords) ----
  const K=mk();
  // wavetable per note: harmonics weighted by the formant, read with a phase accumulator (fast)
  const TN=4096,table=(f,hot,odd)=>{const w=new Float32Array(TN+1);for(let k=1;k<=40;k++){const fk=f*k;if(fk>15000)break;const a=formant(fk,hot)/k*(odd&&k%2===0?0.55:1);for(let i=0;i<=TN;i++)w[i]+=a*Math.sin(2*Math.PI*k*i/TN);}return w;};
  const rd=(w,ph)=>{const x=ph*TN,i=x|0;return w[i]+(w[i+1]-w[i])*(x-i);};
  prog.forEach(([,ch],bar)=>ch.forEach((f,j)=>{const w=table(f,0.6,1);let ph=0;add(K,bar*beat*4,t=>{ph+=f/sr;ph-=ph|0;return rd(w,ph)*Math.min(1,t*14)*Math.exp(-t*0.45);},beat*4,j%2?0.75:1.1,j%2?1.1:0.75);}));
  rumble(K,0.012);norm(K,0.45);
  // ---- lead (stands in for a vocal): rumble + low-mid bump + harsh 3.5 kHz on loud notes ----
  const Ld=mk();
  const mel=[[0,4,392,0.6],[4,2,440,0.7],[6,2,392,0.55],[8,6,523.25,1],[14,2,493.88,0.6],
             [16,4,440,0.6],[20,4,392,0.55],[24,6,349.23,0.65],[30,2,392,0.5],
             [32,4,392,0.6],[36,2,440,0.7],[38,2,523.25,0.8],[40,6,587.33,1],[46,2,523.25,0.6],
             [48,4,493.88,0.65],[52,4,440,0.6],[56,8,392,0.7]];
  for(const [st,dur,f,vel] of mel){const d=dur*s16,w=table(f,vel>0.9?4.2:vel>0.7?2.2:0.9,0);let ph=0;
    add(Ld,st*s16,t=>{const vib=1+0.006*Math.sin(2*Math.PI*5.5*t)*Math.min(1,t*2);ph+=f*vib/sr;ph-=ph|0;
      return rd(w,ph)*Math.min(1,t*25)*(0.85+0.15*Math.exp(-t*3))*Math.min(1,(d-t)*30)*vel;},d,0.95,1.05);}
  rumble(Ld,0.02);norm(Ld,0.5);
  return {drums:D.b,hats:H.b,bass:B.b,keys:K.b,lead:Ld.b,len,sr,bpm:BPM};
}
self.SNStems={make,BPM};
})();
