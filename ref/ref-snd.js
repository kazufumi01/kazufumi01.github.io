/* 資料コーナー共通の発音ヘルパー。
   音量の基準：平均RMS −18 dBFS まで、ピーク −6 dBFS まで（厳しいほうに合わせる）。
   components=[{f:周波数Hz, a:相対振幅}] を足し合わせた波形を数値計算して音量を決める。 */
(function(){
var RMS_T=Math.pow(10,-18/20), PK_T=Math.pow(10,-6/20), ctx=null, live=[];
function C(){if(!ctx){var A=window.AudioContext||window.webkitAudioContext;ctx=new A()}if(ctx.state==='suspended')ctx.resume();return ctx}
function gainFor(comps,dur){
  var sr=24000,n=Math.floor(sr*Math.min(dur,1.5)),s=0,pk=0,i,j,x,w=[];
  for(j=0;j<comps.length;j++)w.push(2*Math.PI*comps[j].f/sr);
  for(i=0;i<n;i++){x=0;for(j=0;j<comps.length;j++)x+=comps[j].a*Math.sin(w[j]*i);s+=x*x;if(Math.abs(x)>pk)pk=Math.abs(x)}
  var rms=Math.sqrt(s/n);if(!rms)return 0;
  return Math.min(RMS_T/rms,PK_T/pk);
}
/* 1つの発音。at は開始までの秒数 */
function play(comps,dur,at){
  var c=C(),g=gainFor(comps,dur),t0=c.currentTime+(at||0)+0.02,m=c.createGain(),oscs=[],i;
  m.gain.setValueAtTime(0,t0);m.gain.linearRampToValueAtTime(g,t0+0.03);
  m.gain.setValueAtTime(g,t0+dur-0.08);m.gain.linearRampToValueAtTime(0,t0+dur);
  m.connect(c.destination);
  comps.forEach(function(k){if(k.f>=c.sampleRate/2-100)return;var o=c.createOscillator(),a=c.createGain();o.type='sine';o.frequency.value=k.f;a.gain.value=k.a;o.connect(a);a.connect(m);o.start(t0);o.stop(t0+dur+0.05);oscs.push(o)});
  var h={stop:function(){var n=c.currentTime;try{m.gain.cancelScheduledValues(n);m.gain.setValueAtTime(m.gain.value,n);m.gain.linearRampToValueAtTime(0,n+0.05)}catch(e){}oscs.forEach(function(o){try{o.stop(n+0.06)}catch(e){}})}};
  live.push(h);return h;
}
function stopAll(){live.forEach(function(h){h.stop()});live=[]}
/* 基音 f0 に 1/n^p の倍音を nmax 個重ねた成分 */
function harm(f0,nmax,p,only){var o=[],n;for(n=1;n<=nmax;n++){if(only&&!only(n))continue;o.push({f:f0*n,a:1/Math.pow(n,p===undefined?1:p)})}return o}
window.JPK={play:play,stopAll:stopAll,harm:harm,gainFor:gainFor,ctx:C};
})();
