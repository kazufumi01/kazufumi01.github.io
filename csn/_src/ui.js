// CSNシリーズ共通（配置・ロール・再生・ヒント・キー操作は CSN020 に合わせる）
const $=s=>document.querySelector(s),KW=58,BPM=84,SPB=60/BPM,MEL=.156;
const LET=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'],SOL=['ド','ド#','レ','ミb','ミ','ファ','ファ#','ソ','ラb','ラ','シb','シ'];
let showM=true,showC=true,solfa=false,loop=true,view=null;
const nn=m=>(solfa?SOL:LET)[((m%12)+12)%12];
// ---- ロール（UI.bars(), UI.notes(i), UI.range(), UI.dot(m), UI.under(i) をアプリ側で用意）
function draw(pos){
 const c=$('#roll'),g=c.getContext('2d'),dpr=window.devicePixelRatio||1,W=c.clientWidth,H=c.clientHeight;
 c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);g.setTransform(dpr,0,0,dpr,0,0);
 const n=UI.bars(),[lo,hi]=UI.range(),ph=H/(hi-lo+1),bw=(W-KW)/(n*4),y=m=>(hi-m)*ph;view={lo,hi,ph,bw};
 const all=[];for(let i=0;i<n;i++)(UI.view||UI.notes)(i).forEach(x=>{if(x.hand==='M'?showM:showC)all.push({...x,start:x.start+i*4})});
 const on={};if(pos!=null)all.forEach(x=>{if(pos>=x.start&&pos<x.start+x.dur)on[x.midi]=x.hand==='M'?'#8BE9FF':'#FFB84D'});
 document.querySelectorAll('.bar').forEach((e,i)=>e.classList.toggle('now',pos!=null&&Math.floor(pos/4)===i));
 const black=m=>[1,3,6,8,10].includes(m%12);
 for(let m=lo;m<=hi;m++){
  g.fillStyle=black(m)?'#0B0E12':UI.dot&&UI.dot(m)?'#171D25':'#12161C';g.fillRect(KW,y(m),W-KW,ph-1);
  g.fillStyle=on[m]||(black(m)?'#10141A':'#D5D9DE');g.fillRect(0,y(m),black(m)?KW*.62:KW,ph-1);
  if(black(m)){if(!on[m]){g.fillStyle='#D5D9DE';g.fillRect(KW*.62,y(m),KW*.38,ph-1)}}
  else{g.fillStyle='#0E1115';g.font=`600 ${Math.min(10,ph-1)}px sans-serif`;g.textAlign='right';g.textBaseline='middle';g.fillText(nn(m)+(m%12===0?Math.floor(m/12)-1:''),KW-4,y(m)+ph/2)}
  if(UI.dot&&UI.dot(m)){g.fillStyle='#2AA9C9';g.fillRect(3,y(m)+ph/2-2,4,4)}
 }
 g.strokeStyle='#2B3542';g.lineWidth=1;for(let b=0;b<=n;b++){g.beginPath();g.moveTo(KW+b*4*bw,0);g.lineTo(KW+b*4*bw,H);g.stroke()}
 g.textAlign='left';g.textBaseline='middle';
 const color={M:'#8BE9FF',R:'rgba(255,184,77,.75)',L:'rgba(176,139,255,.85)'};
 all.sort((a,b)=>(a.hand==='M')-(b.hand==='M')).forEach(x=>{const px=KW+x.start*bw+1,w=x.dur*bw-2;g.fillStyle=color[x.hand];g.fillRect(px,y(x.midi),w,ph-1);g.font=`700 ${Math.min(10,ph)}px sans-serif`;const t=nn(x.midi);if(g.measureText(t).width+3<=w){g.fillStyle='#0E1115';g.fillText(t,px+2,y(x.midi)+ph/2)}});
 if(pos!=null){g.fillStyle='#E8EAED';g.fillRect(KW+pos*bw,0,1,H)}
}
// ---- 音（CSN020 と同じ鳴らし方。旋律0.22、伴奏は同時発音数で分ける）
// スマホ：出力バッファを大きめにして、予約も早めにする（音切れのプチノイズ対策）
const coarse=window.matchMedia('(pointer:coarse)').matches;
let ac=null,bus=null,raf=0,timer=0,token=0,lastDraw=0;
const mtof=m=>440*Math.pow(2,(m-69)/12);
function note(ctx,dest,t,dur,midi,amp){
 const o=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain(),g2=ctx.createGain();
 o.type='triangle';o2.type='sine';o.frequency.value=mtof(midi);o2.frequency.value=mtof(midi)*2;
 g2.gain.value=.25;o2.connect(g2);g2.connect(g);o.connect(g);g.gain.value=0;
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+.008);g.gain.exponentialRampToValueAtTime(amp*.25,t+Math.min(dur,1.2));g.gain.exponentialRampToValueAtTime(.0001,t+dur+.12);
 g.connect(dest);o.start(t);o2.start(t);o.stop(t+dur+.15);o2.stop(t+dur+.15);
}
function schedBar(ctx,dest,t0,i){
 const all=UI.notes(i),acc=all.filter(x=>x.hand!=='M'),most=Math.max(1,...acc.map(a=>acc.filter(b=>b.start<=a.start&&a.start<b.start+b.dur).length)),amp=Math.min(.07,.2/most);
 all.forEach(x=>{if(x.hand==='M'?showM:showC)note(ctx,dest,t0+x.start*SPB,x.dur*SPB*.92,x.midi,x.hand==='M'?MEL:amp)});
}
const playBtn=on=>{$('#play').innerHTML=on?'■<small>STOP</small>':'▶<small>PLAY</small>';$('#play').dataset.on=on?'1':''};
function stop(){token++;cancelAnimationFrame(raf);clearInterval(timer);if(bus){const b=bus,t=ac.currentTime;bus=null;b.gain.setValueAtTime(1,t);b.gain.linearRampToValueAtTime(0,t+.03);setTimeout(()=>b.disconnect(),80);draw()}playBtn(false)}
async function ready(){
 const first=!ac;if(first)ac=new (window.AudioContext||window.webkitAudioContext)(coarse?{latencyHint:'playback'}:{});await ac.resume();
 if(first){const s=ac.createBufferSource();s.buffer=ac.createBuffer(1,Math.ceil(ac.sampleRate*.3),ac.sampleRate);s.connect(ac.destination);s.start();const t=ac.currentTime,until=performance.now()+1500;while(ac.currentTime<t+.35&&performance.now()<until)await new Promise(r=>setTimeout(r,20))}
}
async function play(){
 playBtn(true);const my=++token;await ready();if(my!==token)return;bus=ac.createGain();bus.connect(ac.destination);
 const n=UI.bars(),t0=ac.currentTime+.15;let next=0;
 const feed=()=>{if(my!==token)return;const ahead=document.hidden?1.6:coarse?.5:.2;while((loop||next<n||next%n)&&t0+next*4*SPB<ac.currentTime+ahead){schedBar(ac,bus,t0+next*4*SPB,next%n);next++}};
 feed();timer=setInterval(feed,25);
 const tick=()=>{if(my!==token)return;const beat=(ac.currentTime-(ac.outputLatency||ac.baseLatency||0)-t0)/SPB;if(!loop&&beat*SPB>Math.max(1,Math.ceil(next/n))*n*4*SPB+.3){stop();return}if(!coarse||performance.now()-lastDraw>32){lastDraw=performance.now();draw(beat<0?null:beat%(n*4))}raf=requestAnimationFrame(tick)};tick();
}
async function tone(m){await ready();const g=ac.createGain();g.connect(ac.destination);note(ac,g,ac.currentTime+.02,.3,m,MEL)}
// ---- ヒントと判定表示
let HINT_TAGS=[];
function setHints(H){HINT_TAGS=Object.keys(H);$('#hints').innerHTML=Object.values(H).map((t,i)=>`<div class="hint"><span class="chip">${i+1}</span><span class="c">ヒント${i+1}を開く</span><span class="t">${t}</span></div>`).join('');document.querySelectorAll('#hints .hint').forEach(e=>e.onclick=()=>e.classList.toggle('on'))}
function openHints(want){document.querySelectorAll('#hints .hint').forEach((e,i)=>{const on=want.includes(HINT_TAGS[i]);e.classList.toggle('on',on);e.classList.toggle('pick',on)})}
const clearRes=n=>{$('#res').innerHTML=`<span style="color:var(--sub)">CHECK を押すと${n}観点で判定します。</span>`;document.querySelectorAll('.hint.pick').forEach(e=>e.classList.remove('pick'))};
function showRes(r,learn){
 const ok=r.every(x=>x.grade==='o'),want=ok?learn:r.filter(x=>x.grade!=='o').map(x=>x.tag).slice(0,3);openHints(want);
 const no=t=>HINT_TAGS.indexOf(t)+1,mk={o:'○',d:'△',m:'×'};
 $('#res').innerHTML=(ok?'<div class="win">正解！<small>すべての項目が ○ です</small></div>':'')+r.map((x,k)=>`<div class="card ${x.grade==='o'?'':x.grade}"><b>${k+1} ${x.title}　${mk[x.grade]}</b><small>${x.text}</small>${x.grade==='o'?'':`<span class="to">→ ヒント ${no(x.tag)}</span>`}</div>`).join('')+(ok?`<div style="font-size:12px;color:var(--target);font-weight:700">この問題で押さえること → ヒント ${want.map(no).join('・')}</div>`:'');
 $('#res').scrollIntoView({block:'nearest'});
}
// ロールのダブルタップ：再生／停止。ノート編集のある画面では、1回目の操作を少し待って2回目が来たら取り消す
let lastTap=null,pending=null;
const nearTap=(a,e)=>a&&performance.now()-a.t<350&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<30;
const flush=()=>{if(!pending)return;clearTimeout(pending.timer);const f=pending.commit;pending=null;f()};
function bindCommon(){
 document.addEventListener('click',e=>{const h=$('.help'),on=!!e.target.closest('#rvq')&&!h.classList.contains('open');h.classList.toggle('open',on);$('#rvq').setAttribute('aria-expanded',on)});
 const roll=$('#roll');
 roll.addEventListener('pointerdown',e=>{
  if(e.button)return;
  if(nearTap(lastTap,e)){e.stopImmediatePropagation();e.preventDefault();lastTap=null;
   if(pending){clearTimeout(pending.timer);const u=pending.undo;pending=null;u()}
   $('#play').click();return}
  flush();lastTap={t:performance.now(),x:e.clientX,y:e.clientY};
 },true);
 roll.addEventListener('pointermove',e=>{if(lastTap&&e.buttons&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)>10)lastTap=null});
 roll.addEventListener('pointercancel',()=>{lastTap=null});
 $('#play').onclick=()=>$('#play').dataset.on?stop():play();
 $('#loop').onclick=function(){loop=!loop;this.classList.toggle('sel',loop);this.setAttribute('aria-pressed',loop)};
 $('#mel').onclick=function(){showM=!showM;this.classList.toggle('sel',showM);draw()};
 $('#chd').onclick=function(){showC=!showC;this.classList.toggle('sel',showC);draw()};
 $('#nm').onclick=function(){solfa=!solfa;this.textContent=solfa?'ドレミ':'C D E';draw()};
 const isSpace=e=>e.code==='Space'&&e.target.tagName!=='SELECT'&&!e.metaKey&&!e.ctrlKey&&!e.altKey;
 document.addEventListener('keydown',e=>{if(!isSpace(e))return;e.preventDefault();if(!e.repeat)$('#play').click()},true);
 document.addEventListener('keyup',e=>{if(isSpace(e))e.preventDefault()},true);
 document.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.code)||e.target.tagName==='SELECT'||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;e.preventDefault();if(!e.repeat)$(e.code==='ArrowRight'?'#newq':'#prev').click()},true);
 window.addEventListener('resize',()=>draw());
}
