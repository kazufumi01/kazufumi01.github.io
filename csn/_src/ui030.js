// CSNシリーズ共通（配置・ロール・再生・ヒント・キー操作は CSN020 に合わせる）
let BPM=84,SPB=60/BPM,BL=4; // BL＝1小節の拍数（既定4。3拍子の曲は曲データ側で3にする）
const $=s=>document.querySelector(s),KW=58,MEL=.156;
const LET=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'],SOL=['ド','ド#','レ','ミb','ミ','ファ','ファ#','ソ','ラb','ラ','シb','シ'];
const APP_R=document.title.startsWith('CSN04')||document.title.startsWith('CSN05')?'Right Hand':'Chords';
let showM=true,showC=true,solfa=false,loop=true,view=null;
let BAD={};
// CHECK 後の色分け：out=音階の外（赤×）、fit=コードや終わり方に合わない（黄!）
function flagNotes(map){BAD=map;draw();const k=new Set(Object.values(map));if(!k.size)return;const chip=(c,t)=>`<span style="display:inline-block;background:${c};color:#0E1115;font-weight:700;padding:1px 8px;margin:0 12px 8px 0">${t}</span>`;$('#res').insertAdjacentHTML('afterbegin','<div role="note" style="font-size:12px;grid-column:1/-1;flex-basis:100%;width:100%">ロールの色：'+(k.has('out')?chip('#FF5C7A','× 音階の外'):'')+(k.has('fit')?chip('#FFE45C','! コード・終わりに合わない'):'')+'</div>')}
const nn=m=>(solfa?SOL:LET)[((m%12)+12)%12];
// ---- ロール（UI.bars(), UI.notes(i), UI.range(), UI.dot(m), UI.under(i) をアプリ側で用意）
function draw(pos){
 const c=$('#roll'),g=c.getContext('2d'),dpr=window.devicePixelRatio||1,W=c.clientWidth,H=c.clientHeight;
 c.width=Math.round(W*dpr);c.height=Math.round(H*dpr);g.setTransform(dpr,0,0,dpr,0,0);
 const n=UI.bars(),[lo,hi]=UI.range(),ph=H/(hi-lo+1),bw=(W-KW)/(n*BL),y=m=>(hi-m)*ph;view={lo,hi,ph,bw};
 const all=[];for(let i=0;i<n;i++)(UI.view||UI.notes)(i).forEach(x=>{if(x.hand==='M'?showM:showC)all.push({...x,start:x.start+i*BL})});
 const on={};if(pos!=null)all.forEach(x=>{if(pos>=x.start&&pos<x.start+x.dur)on[x.midi]=x.hand==='M'?'#8BE9FF':'#FFB84D'});
 document.querySelectorAll('.bar').forEach((e,i)=>e.classList.toggle('now',pos!=null&&Math.floor(pos/BL)===i));
 const black=m=>[1,3,6,8,10].includes(m%12);
 for(let m=lo;m<=hi;m++){
  g.fillStyle=black(m)?'#0B0E12':UI.dot&&UI.dot(m)?'#171D25':'#12161C';g.fillRect(KW,y(m),W-KW,ph-1);
  g.fillStyle=on[m]||(black(m)?'#10141A':'#D5D9DE');g.fillRect(0,y(m),black(m)?KW*.62:KW,ph-1);
  if(black(m)){if(!on[m]){g.fillStyle='#D5D9DE';g.fillRect(KW*.62,y(m),KW*.38,ph-1)}}
  else{g.fillStyle='#0E1115';g.font=`600 ${Math.min(10,ph-1)}px sans-serif`;g.textAlign='right';g.textBaseline='middle';g.fillText(nn(m)+(m%12===0?Math.floor(m/12)-1:''),KW-4,y(m)+ph/2)}
  if(UI.dot&&UI.dot(m)){g.fillStyle='#2AA9C9';g.fillRect(3,y(m)+ph/2-2,4,4)}
 }
 if(UI.mark)for(let i=0;i<n;i++)for(let m=lo;m<=hi;m++)if(UI.mark(i,m)){g.fillStyle='rgba(42,169,201,.28)';g.fillRect(KW+i*BL*bw,y(m),BL*bw,ph-1)}
 g.strokeStyle='#2B3542';g.lineWidth=1;for(let b=0;b<=n;b++){g.beginPath();g.moveTo(KW+b*BL*bw,0);g.lineTo(KW+b*BL*bw,H);g.stroke()}
 g.textAlign='left';g.textBaseline='middle';
 const color={M:'#8BE9FF',R:'rgba(255,184,77,.75)',L:'rgba(176,139,255,.85)',G:'rgba(255,255,255,.2)'};
 all.sort((a,b)=>((a.hand==='M')-(b.hand==='M'))||((a.hand==='G')-(b.hand==='G'))).forEach(x=>{const px=KW+x.start*bw+1,w=x.dur*bw-2;if(x.hand==='G'){/* お手本：自分の音の上に、白い枠線で重ねる（重なっても見える） */g.fillStyle='rgba(255,255,255,.14)';g.fillRect(px,y(x.midi),w,ph-1);g.strokeStyle='#FFFFFF';g.lineWidth=1.5;g.strokeRect(px+.5,y(x.midi)+.5,w-1,ph-2);return}const bad=x.hand==='M'&&BAD[x.start+':'+x.midi];g.fillStyle=bad?(bad==='out'?'#FF5C7A':'#FFE45C'):color[x.hand];g.fillRect(px,y(x.midi),w,ph-1);if(bad){g.strokeStyle='#FFF';g.lineWidth=1.5;g.strokeRect(px,y(x.midi),w,ph-1)}g.font=`700 ${Math.min(10,ph)}px sans-serif`;const t=(bad?(bad==='out'?'×':'!'):'')+nn(x.midi);if(x.hand!=='G'&&g.measureText(t).width+3<=w){g.fillStyle='#0E1115';g.fillText(t,px+2,y(x.midi)+ph/2)}});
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
 const feed=()=>{if(my!==token)return;const ahead=document.hidden?1.6:coarse?.5:.2;while((loop||next<n||next%n)&&t0+next*BL*SPB<ac.currentTime+ahead){schedBar(ac,bus,t0+next*BL*SPB,next%n);next++}};
 feed();timer=setInterval(feed,25);
 const tick=()=>{if(my!==token)return;const beat=(ac.currentTime-(ac.outputLatency||ac.baseLatency||0)-t0)/SPB;if(!loop&&beat*SPB>Math.max(1,Math.ceil(next/n))*n*BL*SPB+.3){stop();return}if(!coarse||performance.now()-lastDraw>32){lastDraw=performance.now();draw(beat<0?null:beat%(n*BL))}raf=requestAnimationFrame(tick)};tick();
}
async function tone(m){await ready();const g=ac.createGain();g.connect(ac.destination);note(ac,g,ac.currentTime+.02,.3,m,MEL)}
// ---- ヒントと判定表示
let HINT_TAGS=[];
function setHints(H){HINT_TAGS=Object.keys(H);$('#hints').innerHTML=Object.values(H).map((t,i)=>`<div class="hint"><span class="chip">${i+1}</span><span class="c">ヒント${i+1}を開く</span><span class="t">${t}</span></div>`).join('');document.querySelectorAll('#hints .hint').forEach(e=>e.onclick=()=>e.classList.toggle('on'))}
function openHints(want){document.querySelectorAll('#hints .hint').forEach((e,i)=>{const on=want.includes(HINT_TAGS[i]);e.classList.toggle('on',on);e.classList.toggle('pick',on)})}
const clearRes=n=>{if(Object.keys(BAD).length){BAD={};draw()}$('#res').innerHTML=`<span style="color:var(--sub)">CHECK を押すと${n}観点で判定します。</span>`;document.querySelectorAll('.hint.pick').forEach(e=>e.classList.remove('pick'))};
function showRes(r,learn){
 if(typeof RESFMT==='function')return RESFMT(r,learn);
 const ok=r.every(x=>x.grade==='o'),want=ok?learn:r.filter(x=>x.grade!=='o').map(x=>x.tag).slice(0,3);openHints(want);
 const no=t=>HINT_TAGS.indexOf(t)+1,mk={o:'○',d:'△',m:'×'};
 $('#res').innerHTML=(ok?'<div class="win">正解！<small>すべての項目が ○ です</small></div>':'')+r.map((x,k)=>`<div class="card ${x.grade==='o'?'':x.grade}"><b>${k+1} ${x.title}　${mk[x.grade]}</b><small>${x.text}</small>${x.grade==='o'?'':`<span class="to">→ ヒント ${no(x.tag)}</span>`}</div>`).join('')+(ok?`<div style="font-size:12px;color:var(--target);font-weight:700">この問題で押さえること → ヒント ${want.map(no).join('・')}</div>`:'');
 $('#res').scrollIntoView({block:'nearest'});
}
// TASK に出てくる用語の説明（ヒントを開かなくても読める）
const terms=list=>{if(list&&list.length)$('#task').insertAdjacentHTML('beforeend',`<span class="terms">${list.map(([k,v])=>`<span><b>${k}</b>：${v}</span>`).join('')}</span>`)};
// ---- UNDO／REDO（問題ごと。UI.get() の状態を積んでおく）
let hist=[],hpos=-1,undoBtn=null,redoBtn=null;
const histButtons=()=>{if(undoBtn){undoBtn.disabled=hpos<=0;redoBtn.disabled=hpos>=hist.length-1}};// #ed の描き直し中は画面外にあるので、要素を直接持つ
const histReset=()=>{hist=[];hpos=-1};
function record(){const s=JSON.stringify(UI.get());if(s===hist[hpos])return;hist.splice(hpos+1);hist.push(s);if(hist.length>100)hist.shift();hpos=hist.length-1;histButtons()}
function step_(d){const n=hpos+d;if(n<0||n>=hist.length)return;stop();hpos=n;$('#alt').textContent='';UI.set(JSON.parse(hist[n]));histButtons()}
// ---- MIDI書き出し（今の画面で鳴る音をトラックに分ける）
function midiFile(){
 const PPQ=480,names={M:'Melody',R:APP_R,L:'Left Hand'},by={M:[],R:[],L:[]};
 for(let i=0;i<UI.bars();i++)UI.notes(i).forEach(x=>by[x.hand].push({...x,start:x.start+i*BL}));
 const be=(v,n)=>Array.from({length:n},(_,k)=>(v>>>(8*(n-1-k)))&255),vl=v=>{const a=[v&127];while(v>>=7)a.unshift(v&127|128);return a},chunk=(id,d)=>[...id].map(c=>c.charCodeAt(0)).concat(be(d.length,4),d),name=t=>[0,255,3,t.length,...[...t].map(c=>c.charCodeAt(0))];
 const tracks=[chunk('MTrk',[0,255,81,3,...be(Math.round(6e7/BPM),3),0,255,88,4,BL,2,24,8,0,255,47,0])];
 Object.entries(by).filter(([,a])=>a.length).forEach(([h,a],ch)=>{const ev=[];a.forEach(n=>{const on=Math.round(n.start*PPQ),off=Math.round((n.start+n.dur)*PPQ);ev.push([on,1,0x90|ch,n.midi,n.vel||(h==='M'?96:72)],[off,0,0x80|ch,n.midi,0])});ev.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
  let t=0;const d=name(names[h]);ev.forEach(e=>{d.push(...vl(e[0]-t),e[2],e[3],e[4]);t=e[0]});d.push(0,255,47,0);tracks.push(chunk('MTrk',d))});
 return new Uint8Array(chunk('MThd',[...be(1,2),...be(tracks.length,2),...be(PPQ,2)]).concat(...tracks));
}
// Claude の画面内は .mid を保存できないので ZIP に入れる（無圧縮）
function zip(name,b){
 let crc=-1;for(const x of b){crc^=x;for(let k=0;k<8;k++)crc=crc&1?(crc>>>1)^0xEDB88320:crc>>>1}crc=(crc^-1)>>>0;
 const nm=new TextEncoder().encode(name),n=b.length,out=[],u=(v,l)=>{for(let k=0;k<l;k++)out.push((v>>>(8*k))&255)},head=()=>{u(20,2);u(0x800,2);u(0,2);u(0,2);u(0x5821,2);u(crc,4);u(n,4);u(n,4);u(nm.length,2);u(0,2)};
 u(0x04034b50,4);head();out.push(...nm,...b);const cd=out.length;u(0x02014b50,4);u(20,2);head();u(0,2);u(0,2);u(0,2);u(0,4);u(0,4);out.push(...nm);const len=out.length-cd;
 u(0x06054b50,4);u(0,2);u(0,2);u(1,2);u(1,2);u(len,4);u(cd,4);u(0,2);return new Uint8Array(out);
}
async function exportMidi(){
 const say=t=>$('#alt').textContent=t;if(![...Array(UI.bars()).keys()].some(i=>UI.notes(i).length)){say('書き出す音がありません');return}
 const base=document.title.split(' ')[0],bytes=midiFile();
 const dl=window.claude&&window.claude.use?await window.claude.use('downloads'):null;
 try{
  if(dl){await dl.save({filename:base+'.zip',data:zip(base+'.mid',bytes)});say('ZIPで保存しました。開くとMIDIファイルが出てきます')}
  else{const url=URL.createObjectURL(new Blob([bytes],{type:'audio/midi'})),a=document.createElement('a');a.href=url;a.download=base+'.mid';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);say(base+'.mid を書き出しました')}
 }catch(e){say(e&&e.code==='declined'?'保存をキャンセルしました':'保存できませんでした。少し待ってもう一度押してください')}
}
// ロールのダブルタップ：再生／停止。ノート編集のある画面では、1回目の操作を少し待って2回目が来たら取り消す
let lastTap=null,pending=null;
const nearTap=(a,e)=>a&&performance.now()-a.t<350&&Math.hypot(e.clientX-a.x,e.clientY-a.y)<30;
const flush=()=>{if(!pending)return;clearTimeout(pending.timer);const f=pending.commit;pending=null;f()};
function bindCommon(){
 // 上の列の並び：[UNDO REDO CLEAR]＝編集、[メロディー読込 MIDI書出]＝ファイル。#ed は描き直されるので置き直す
 const out=document.createElement('button');out.id='midiout';out.textContent='MIDI書出';out.title='メロディーとコードをMIDIで保存';out.onclick=()=>{stop();exportMidi()};
 const edit=document.createElement('div');edit.className='seg';edit.id='history';edit.innerHTML='<button id="undo" title="元に戻す（⌘Z）">↶ UNDO</button><button id="redo" title="やり直す（⇧⌘Z）">↷ REDO</button>';
 undoBtn=edit.querySelector('#undo');redoBtn=edit.querySelector('#redo');undoBtn.onclick=()=>step_(-1);redoBtn.onclick=()=>step_(1);
 const files=document.createElement('div');files.className='seg';files.id='files';// 折り返すときも読込と書出は離さない
 const place=()=>{const ed=$('#ed');if(edit.parentNode===ed&&files.parentNode===ed)return;const l=ed.querySelector('#mfile'),c=ed.querySelector('#clear'),load=l&&l.closest('label'),help=ed.querySelector(':scope>.lbl[style]');
  if(c)edit.append(c);files.replaceChildren(...(load?[load,out]:[out]));help?help.before(edit,files):ed.append(edit,files);edit.style.marginLeft=load?'':'auto'};
 new MutationObserver(place).observe($('#ed'),{childList:true});place();histButtons();
 document.addEventListener('keydown',e=>{if(!(e.metaKey||e.ctrlKey)||e.altKey)return;const k=e.key.toLowerCase(),d=k==='z'?(e.shiftKey?1:-1):k==='y'?1:0;if(!d)return;e.preventDefault();step_(d)},true);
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
