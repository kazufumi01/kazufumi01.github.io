/* 資料コーナー共通：音のデモ用ヘルパー（バッファを数値計算して鳴らす）
   音量の基準：平均RMS −18 dBFS まで、ピーク −6 dBFS まで（厳しいほうに合わせる）。
   比べる音は normGroup で同じゲインにそろえ、音量差が消えないようにする。 */
(function(){
var SR=44100,RMS_T=Math.pow(10,-18/20),PK_T=Math.pow(10,-6/20),ctx=null,cur=null;
function C(){if(!ctx){var A=window.AudioContext||window.webkitAudioContext;ctx=new A()}if(ctx.state==='suspended')ctx.resume();return ctx}
function stats(x){var s=0,pk=0,i,a;for(i=0;i<x.length;i++){a=Math.abs(x[i]);s+=x[i]*x[i];if(a>pk)pk=a}return{rms:Math.sqrt(s/x.length),pk:pk}}
function gainOf(x){var t=stats(x);if(!t.rms)return 0;return Math.min(RMS_T/t.rms,PK_T/t.pk)}
function scale(x,g){var y=new Float32Array(x.length),i;for(i=0;i<x.length;i++)y[i]=x[i]*g;return y}
function normGroup(arrs){var g=Infinity;arrs.forEach(function(a){g=Math.min(g,gainOf(a))});return arrs.map(function(a){return scale(a,g)})}
function norm(x){return scale(x,gainOf(x))}
function stop(){if(cur){try{cur.g.gain.cancelScheduledValues(0);cur.g.gain.setValueAtTime(cur.g.gain.value,cur.c.currentTime);cur.g.gain.linearRampToValueAtTime(0,cur.c.currentTime+0.04);cur.s.stop(cur.c.currentTime+0.06)}catch(e){}cur=null}}
function play(x,loop,done){
  stop();var c=C(),b=c.createBuffer(1,x.length,SR);b.getChannelData(0).set(x);
  var s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.loop=!!loop;g.gain.setValueAtTime(0,c.currentTime);g.gain.linearRampToValueAtTime(1,c.currentTime+0.02);
  s.connect(g);g.connect(c.destination);s.start();var h={s:s,g:g,c:c};cur=h;
  s.onended=function(){if(cur===h)cur=null;if(done)done()};return h}
/* 乱数（再現できる雑音） */
function rng(seed){var s=seed||1;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296*2-1}}
/* 音源 */
var src={
 sec:function(t){return new Float32Array(Math.round(t*SR))},
 /* 弦をはじいた音（Karplus-Strong） */
 pluck:function(f,dur,seed){var n=Math.round(dur*SR),y=new Float32Array(n),L=Math.round(SR/f),b=new Float32Array(L),r=rng(seed||7),i,k=0,p;
  for(i=0;i<L;i++)b[i]=r();for(i=0;i<n;i++){y[i]=b[k];p=(k+1)%L;b[k]=0.4985*(b[k]+b[p]);k=p}return y},
 kick:function(dur){var n=Math.round((dur||0.5)*SR),y=new Float32Array(n),i,t,ph=0,f;for(i=0;i<n;i++){t=i/SR;f=45+90*Math.exp(-t*30);ph+=2*Math.PI*f/SR;y[i]=Math.sin(ph)*Math.exp(-t*7)+(t<0.004?0.5*Math.sin(2*Math.PI*1800*t):0)}return y},
 snare:function(dur,seed){var n=Math.round((dur||0.3)*SR),y=new Float32Array(n),r=rng(seed||3),i,t;for(i=0;i<n;i++){t=i/SR;y[i]=0.6*r()*Math.exp(-t*22)+0.7*Math.sin(2*Math.PI*190*t)*Math.exp(-t*30)}return y},
 hat:function(dur,seed){var n=Math.round((dur||0.08)*SR),y=new Float32Array(n),r=rng(seed||5),i,t,p=0,q;for(i=0;i<n;i++){t=i/SR;q=r();y[i]=(q-p)*0.5*Math.exp(-t*60);p=q}return y},
 add:function(dst,x,at,g){var o=Math.round(at*SR),i;g=g===undefined?1:g;for(i=0;i<x.length&&o+i<dst.length;i++)dst[o+i]+=x[i]*g;return dst},
 /* 4拍のグルーヴ（キック・スネア・ハット・ベース） */
 groove:function(bars,bpm){bpm=bpm||96;var beat=60/bpm,len=bars*4*beat+0.6,y=new Float32Array(Math.round(len*SR)),k=src.kick(0.5),s=src.snare(0.3),h=src.hat(0.07),
   notes=[55,55,82.4,55,73.4,55,82.4,98],b,i,bass;
  for(b=0;b<bars;b++){for(i=0;i<8;i++){var t=(b*8+i)*beat/2;src.add(y,h,t,0.25);
    if(i===0||i===3||i===6)src.add(y,k,t,1);if(i===2||i===6)src.add(y,s,t,0.7);
    bass=src.pluck(notes[i],beat*0.9,i+1+b);src.add(y,biq('lp',420,0.7,bass),t,0.9)}}
  return y}
};
/* 2次フィルター（RBJ）。type: lp / hp / bp */
function coef(type,f,Q){var w=2*Math.PI*f/SR,c=Math.cos(w),s=Math.sin(w),al=s/(2*Q),b0,b1,b2,a0=1+al,a1=-2*c,a2=1-al;
 if(type==='lp'){b0=(1-c)/2;b1=1-c;b2=(1-c)/2}else if(type==='hp'){b0=(1+c)/2;b1=-(1+c);b2=(1+c)/2}else{b0=al;b1=0;b2=-al}
 return[b0/a0,b1/a0,b2/a0,a1/a0,a2/a0]}
function biq(type,f,Q,x){var c=coef(type,f,Q),y=new Float32Array(x.length),x1=0,x2=0,y1=0,y2=0,i,v;
 for(i=0;i<x.length;i++){v=c[0]*x[i]+c[1]*x1+c[2]*x2-c[3]*y1-c[4]*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v}return y}
/* 2次フィルターの振幅応答(dB) */
function biqDb(type,f0,Q,f){var c=coef(type,f0,Q),w=2*Math.PI*f/SR,cr=Math.cos(w),ci=-Math.sin(w),c2r=Math.cos(2*w),c2i=-Math.sin(2*w);
 var nr=c[0]+c[1]*cr+c[2]*c2r,ni=c[1]*ci+c[2]*c2i,dr=1+c[3]*cr+c[4]*c2r,di=c[3]*ci+c[4]*c2i;
 return 10*Math.log10((nr*nr+ni*ni)/(dr*dr+di*di))}
/* 単一の正弦波を f(x) に通したときの、基音とn倍音の大きさ（基音を1とした比） */
function harmonics(fn,amp,nmax){var f0=1000,N=SR,i,k,res=[],buf=new Float32Array(N);
 for(i=0;i<N;i++)buf[i]=fn(amp*Math.sin(2*Math.PI*f0*i/SR));
 for(k=1;k<=nmax;k++){var re=0,im=0,w=2*Math.PI*k*f0/SR;for(i=0;i<N;i++){re+=buf[i]*Math.cos(w*i);im+=buf[i]*Math.sin(w*i)}res.push(2*Math.sqrt(re*re+im*im)/N)}
 var thd=0;for(k=1;k<res.length;k++)thd+=res[k]*res[k];return{h:res,thd:Math.sqrt(thd)/res[0]}}
window.addEventListener('pagehide',stop);
window.RD={SR:SR,stats:stats,norm:norm,normGroup:normGroup,play:play,stop:stop,src:src,biq:biq,biqDb:biqDb,harmonics:harmonics,rng:rng,
 db:function(v){return 20*Math.log10(Math.max(v,1e-9))}};
})();
