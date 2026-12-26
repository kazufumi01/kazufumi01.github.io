// CSN035：コードに合わせてスケールを使い分ける（6STEP）
const C={C:[0,4,7],Dm:[2,5,9],Em:[4,7,11],F:[5,9,0],G:[7,11,2],Am:[9,0,4],D:[2,6,9],Bb:[10,2,5],Fm:[5,8,0],A7:[9,1,4,7],D7:[2,6,9,0],E7:[4,8,11,2],C7:[0,4,7,10],F7:[5,9,0,3],G7:[7,11,2,5],'A持続':[9,4],'C持続':[0,7]};
const MAJ=[0,2,4,5,7,9,11],NAME=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const STEPNAME=['1 セカンダリー','2 インターチェンジ','3 ドリアン・ミクソ','4 リディアン・フリジアン','5 ブルース','6 都節・琉球'];
// 進行ごとの定義：mode があれば全小節が同じ音階
const MODE={dor:{name:'A ドリアン',pcs:[9,11,0,2,4,6,7],tonic:9,on:{D:6}},mix:{name:'C ミクソリディアン',pcs:[0,2,4,5,7,9,10],tonic:0,on:{Bb:10}},
 lyd:{name:'C リディアン',pcs:[0,2,4,6,7,9,11],tonic:0,on:{D:6}},phr:{name:'E フリジアン',pcs:[4,5,7,9,11,0,2],tonic:4,on:{F:5}},
 blues:{name:'C ブルース',pcs:[0,3,5,6,7,10],tonic:0},miya:{name:'都節（A）',pcs:[9,10,2,4,5],tonic:9},ryu:{name:'琉球（C）',pcs:[0,4,5,7,11],tonic:0}};
const ALT={A7:1,D7:6,E7:8,C7:10,Fm:8,Bb:10};// この小節だけ変わる音
const PLAIN={A7:0,D7:5,E7:7,C7:11,Fm:9,Bb:11};
const BOOK=[[['A7 Dm G C'],['C D7 G C'],['C E7 Am C'],['C C7 F C'],['C A7 Dm G C D7 G C'],['C E7 Am C7 F D7 G C']],
 [['C F Fm C'],['C Bb F C'],['F Fm C C'],['C Fm Bb C'],['C Am F Fm C Bb F C']],
 [['Am D Am Am','dor'],['Am Am D Am','dor'],['Am D Am D Am D Am Am','dor'],['C Bb C C','mix'],['C C Bb C','mix'],['C Bb C Bb C Bb C C','mix']],
 [['C D C C','lyd'],['C C D C','lyd'],['C D C D C D C C','lyd'],['Em F Em Em','phr'],['Em Em F Em','phr'],['Em F Em F Em F Em Em','phr']],
 [['C7 C7 C7 C7','blues'],['C7 F7 C7 C7','blues'],['C7 C7 G7 C7','blues'],['C7 F7 C7 G7','blues'],['C7 F7 C7 C7 F7 F7 C7 C7','blues']],
 [['A持続 A持続 A持続 A持続','miya'],['A持続 A持続 A持続 A持続 A持続 A持続 A持続 A持続','miya'],['C持続 C持続 C持続 C持続','ryu'],['C持続 C持続 C持続 C持続 C持続 C持続 C持続 C持続','ryu']]];
const mkSong=([s,mode],st)=>({ch:s.split(' '),mode:mode||null,step:st});
let step=0,si=0,list=[],type='vocal',len=1,notes=[];
const song=()=>list[si],n_=()=>song().ch.length,pc=m=>((m%12)+12)%12,strong=n=>n.start%2===0||n.dur>1.5,barOf=n=>Math.floor(n.start/4);
const M=()=>song().mode&&MODE[song().mode];
const tonic=()=>M()?M().tonic:0;
// 小節ごとの音階と、その小節の特徴の音
const barScale=i=>{if(M())return M().pcs;const c=song().ch[i];return ALT[c]===undefined?MAJ:MAJ.map(p=>p===PLAIN[c]?ALT[c]:p)};
const barChar=i=>{const c=song().ch[i];if(!M())return ALT[c]===undefined?null:ALT[c];return M().on&&M().on[c]!==undefined?M().on[c]:null};
const inChord=(m,i)=>C[song().ch[i]].includes(pc(m));
const allowed=(m,i)=>barScale(i).includes(pc(m))||(song().mode==='blues'&&inChord(m,i));
const HINTSET=[
 {how:'セカンダリードミナントの小節だけ、C メジャーの音を1つ変えます。変わる音は小節の上と、ロールの色の付いた段です。「聴く」で比べます。',char:'その音はコードの3度か7度です（A7 は C#、D7 は F#、E7 は G#、C7 は Bb）。',scale:'ほかの小節は C メジャーのままです。変える小節では、元の音（C# の小節の C）は使いません。',chord:'1拍目と3拍目はコードの音にします。',end:'最後の音は C にします。'},
 {how:'同じ主音のマイナーから借りるコードです。Fm の小節は A を Ab に、Bb の小節は B を Bb にします。',char:'変わる音を、長めの音で置くと響きの色がはっきりします。',scale:'ほかの小節は C メジャーのままです。',chord:'1拍目と3拍目はコードの音にします。',end:'最後の音は C にします。'},
 {how:'モードは曲全体で1つの音階を使います。ドリアンは明るめのマイナー（F#）、ミクソリディアンは7度が下がったメジャー（Bb）です。',char:'特徴の音（ドリアンは F#、ミクソリディアンは Bb）は、色の付いたコードの小節で鳴らします。',scale:'鍵盤の水色の点の7音を使います。',chord:'1拍目と3拍目はコードの音にします。',end:'中心の音で終わります（ドリアンは A、ミクソリディアンは C）。'},
 {how:'リディアンは4度が上がったメジャー（F#）で、浮いた感じ。フリジアンは2度が下がったマイナー（F）で、暗く緊張した感じです。',char:'特徴の音は、色の付いたコードの小節で鳴らします。',scale:'鍵盤の水色の点の7音を使います。',chord:'1拍目と3拍目はコードの音にします。',end:'中心の音で終わります（リディアンは C、フリジアンは E）。'},
 {how:'ブルースは、C7 などのコードの上に C・Eb・F・F#・G・Bb を重ねます。コードとのぶつかりが味になります。',char:'ブルーノート（Eb か F#）を2回以上使います。F# は F と G の間を通る音にすると自然です。',scale:'6音と、その小節のコードの音が使えます。',chord:'1拍目と3拍目は、コードの音かブルースの音にします。',end:'最後の音は C にします。'},
 {how:'持続音の上で、5音だけを使います。コード進行は考えず、音階の並びの色を聴きます。',char:'都節は半音上の Bb、琉球は F と B が色を作ります。',scale:'鍵盤の水色の点の5音だけを使います。',end:'持続音と同じ音（都節は A、琉球は C）で終わります。'}];
const TASKS=['変わる1音を使って、セカンダリードミナントの上にメロディーを作ります。','マイナーから借りたコードに合わせて、1音を下げます。','モードの特徴の音を生かして作ります。','特徴の音を生かして、浮遊感と緊張感を作り分けます。','ブルーノートを使ってメロディーを作ります。','持続音の上で、日本の5音音階を使います。'];
const TERMS=[
 [['セカンダリードミナント','次のコードへ強く向かう、そのキーにない7thコード（Dm の前の A7 など）']],
 [['マイナーから借りたコード','同じ C で始まるマイナーのキーのコード（Fm・Bb）。モーダルインターチェンジ']],
 [['モード','中心の音を変えて使う音階'],['ドリアン','6度が高いマイナー（A なら F#）'],['ミクソリディアン','7度が低いメジャー（C なら Bb）'],['特徴の音','その音階らしさを出す1音']],
 [['リディアン','4度が高いメジャー（C なら F#）'],['フリジアン','2度が低いマイナー（E なら F）'],['特徴の音','その音階らしさを出す1音']],
 [['ブルーノート','ブルースらしさを出す音（C なら Eb と F#）']],
 [['持続音','ずっと鳴り続ける低い音'],['5音音階','1オクターブに5音だけの音階。都節と琉球']]];
// ---- 判定
function judge(){
 const r=[],add=(tag,title,g,t)=>r.push({tag,title,g,t}),ns=[...notes].sort((a,b)=>a.start-b.start),n=n_();
 const bars=f=>[...new Set(ns.filter(f).map(x=>barOf(x)+1))],empty=song().ch.map((_,i)=>i).filter(i=>!ns.some(x=>barOf(x)===i));
 const out=ns.filter(x=>!allowed(x.midi,barOf(x)));
 add('scale','SCALE',empty.length?'m':!out.length?'o':out.length<=2?'d':'m',empty.length?`${empty.map(i=>i+1).join('・')}小節に音がありません`:out.length?`${bars(x=>!allowed(x.midi,barOf(x))).join('・')}小節：その小節の音階の外の音が ${out.length}個`:'小節ごとの音階に合っています');
 if(step<5){const fit=x=>inChord(x.midi,barOf(x))||(step===4&&MODE.blues.pcs.includes(pc(x.midi))),bad=bars(x=>strong(x)&&!fit(x));
  add('chord','CHORD TONE',!ns.length?'m':!bad.length?'o':bad.length<=n/4?'d':'m',bad.length?`${bad.join('・')}小節：強い拍がコードに合いません`:'強い拍はコードに合っています')}
 const m=song().mode;
 if(m==='blues'){const k=ns.filter(x=>[3,6].includes(pc(x.midi))).length;add('char','BLUE NOTE',k>=2?'o':k?'d':'m',k>=2?`ブルーノートが ${k}個あります`:`ブルーノートは ${k}個です（2個以上）`)}
 else if(m==='miya'){const k=ns.filter(x=>pc(x.midi)===10).length;add('char','CHARACTER',k>=2?'o':k?'d':'m',k>=2?'Bb の色が出ています':'Bb を2回以上使いましょう')}
 else if(m==='ryu'){const k=[5,11].filter(p=>ns.some(x=>pc(x.midi)===p)).length;add('char','CHARACTER',k===2?'o':k?'d':'m',k===2?'F と B の色が出ています':'F と B を両方使いましょう')}
 else{const need=song().ch.map((_,i)=>i).filter(i=>barChar(i)!==null),miss=need.filter(i=>!ns.some(x=>barOf(x)===i&&pc(x.midi)===barChar(i)));
  add('char','CHARACTER',!miss.length?'o':miss.length<need.length?'d':'m',miss.length?`${miss.map(i=>`${i+1}小節の ${NAME[barChar(i)]}`).join('・')} がまだ使われていません`:'特徴の音が使えています')}
 const last=ns[ns.length-1];add('end','ENDING',!last?'m':pc(last.midi)===tonic()?'o':'d',last&&pc(last.midi)===tonic()?'中心の音で終わっています':`最後は ${NAME[tonic()]} で終わりましょう`);
 return r;
}
function wrong(){
 const m={},ns=[...notes].sort((a,b)=>a.start-b.start),key=x=>x.start+':'+x.midi;
 ns.forEach(x=>{const b=barOf(x);
  if(step<5&&strong(x)&&!(inChord(x.midi,b)||(step===4&&MODE.blues.pcs.includes(pc(x.midi)))))m[key(x)]='fit';
  if(!allowed(x.midi,b))m[key(x)]='out'});
 const last=ns[ns.length-1];if(last&&pc(last.midi)!==tonic()&&!m[key(last)])m[key(last)]='fit';
 return m;
}
// ---- お手本
function example(){
 const save=notes,n=n_(),R=a=>a[Math.floor(Math.random()*a.length)];
 const pool=i=>{const p=[];for(let m=60;m<=79;m++)if(allowed(m,i))p.push(m);return p};
 const RH=[[[0,2],[2,2]],[[0,1],[1,1],[2,2]],[[0,1],[1,.5],[1.5,.5],[2,2]],[[0,1],[1,1],[2,1],[3,1]]];
 const fit=(m,i)=>step===5||inChord(m,i)||(step===4&&MODE.blues.pcs.includes(pc(m)));
 for(let t=0;t<30000;t++){
  const out=[];let prev=R([67,69,72]);
  for(let i=0;i<n;i++){
   const rh=i===n-1?[[0,3]]:R(RH);const want=barChar(i)!==null?barChar(i):step===4?R([3,6]):song().mode==='miya'?10:song().mode==='ryu'?R([5,11]):null;let used=false;
   for(const [s,d] of rh){
    let c=pool(i).filter(m=>Math.abs(m-prev)<=5&&m!==prev);if(strong({start:s,dur:d}))c=c.filter(m=>fit(m,i));
    if(want!==null&&!used){const w=c.filter(m=>pc(m)===want);if(w.length&&(Math.random()<.6||s===rh[rh.length-1][0])){c=w;used=true}}
    if(i===n-1)c=pool(i).filter(m=>pc(m)===tonic()).sort((a,b)=>Math.abs(a-prev)-Math.abs(b-prev)).slice(0,1);
    if(!c.length)c=pool(i).filter(m=>fit(m,i)&&m!==prev).sort((a,b)=>Math.abs(a-prev)-Math.abs(b-prev)).slice(0,2);
    prev=R(c);out.push({midi:prev,start:i*4+s,dur:d})}
  }
  notes=out;if(judge().every(x=>x.g==='o'))return true;
 }
 notes=save;return false;
}
// ---- 聴き比べと聴き分け
function pair(){const m=song().mode;
 if(m==='blues')return ['C7',['E',[[72,0,1],[76,1,2],[72,3,1]]],['Eb（ブルーノート）',[[72,0,1],[75,1,2],[72,3,1]]]];
 if(m==='miya')return ['A持続',['B',[[69,0,1],[71,1,1],[69,2,1],[64,3,1]]],['Bb（都節）',[[69,0,1],[70,1,1],[69,2,1],[64,3,1]]]];
 if(m==='ryu')return ['C持続',['メジャーペンタ',[[72,0,1],[74,1,1],[76,2,1],[79,3,1],[81,4,1],[79,5,1],[72,6,2]]],['琉球',[[72,0,1],[76,1,1],[77,2,1],[79,3,1],[83,4,1],[79,5,1],[72,6,2]]]];
 const i=song().ch.findIndex((_,k)=>barChar(k)!==null),c=song().ch[i],x=barChar(i),p=M()?{dor:5,mix:11,lyd:5,phr:6}[m]:PLAIN[c];
 const base=60+C[c][0]+(C[c][0]<5?12:0),at=t=>{let v=60+t;while(v<=base)v+=12;return v},ph=t=>[[base,0,1],[at(t),1,2],[base,3,1]];
 return [c,[`${NAME[p]}（元の音）`,ph(p)],[`${NAME[x]}（特徴の音）`,ph(x)]]}
async function sound(k){const d=pair();await ready();stop();bus=ac.createGain();bus.connect(ac.destination);const t=ac.currentTime+.08,ph=d[k+1][1],bars=Math.ceil(Math.max(...ph.map(x=>x[1]+x[2]))/4);
 for(let b=0;b<bars;b++)C[d[0]].forEach(p=>note(ac,bus,t+b*4*SPB,3.6*SPB,48+p,.04));ph.forEach(([m,s,l])=>note(ac,bus,t+s*SPB,l*SPB*.92,m,MEL))}
let asked=null;
function demoRow(){const d=pair();$('#demo').innerHTML=`<span class="lbl">聴く ${d[0]}</span><button data-demo="0">${d[1][0]}</button><button data-demo="1">${d[2][0]}</button><button id="quiz">？どっち</button>${asked===null?'':`<button data-ans="0">${d[1][0]}だ</button><button data-ans="1">${d[2][0]}だ</button>`}`;
 document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>sound(+b.dataset.demo));
 $('#quiz').onclick=()=>{if(asked===null)asked=Math.random()<.5?0:1;sound(asked);demoRow()};
 document.querySelectorAll('[data-ans]').forEach(b=>b.onclick=()=>{const ok=+b.dataset.ans===asked;$('#alt').textContent=(ok?'○ 正解。':'× ちがいます。')+`鳴ったのは ${d[asked+1][0]} です。`;asked=null;demoRow()})}
// ---- 画面
function dirty(){clearRes(judge().length);record()}
const key=()=>'csn035-'+step+'-'+(song().mode||'')+song().ch.join('');
const store=()=>{try{localStorage.setItem(key(),JSON.stringify(notes))}catch(e){}};
const title=s=>s.mode&&s.step>1?`${MODE[s.mode].name} ${s.ch.length}小節`:s.ch.join(' ');
function load(i){stop();histReset();asked=null;si=(i+list.length)%list.length;try{notes=JSON.parse(localStorage.getItem(key()))||[]}catch(e){notes=[]}
 $('#song').innerHTML=list.map((s,k)=>`<option value="${k}" ${k===si?'selected':''}>${k+1}. ${title(s)}</option>`).join('');$('#qno').textContent=`${si+1} / ${list.length}`;
 $('#steps').innerHTML=STEPNAME.map((t,i)=>`<button data-s="${i}" class="${i===step?'sel':''}">${t}</button>`).join('');
 document.querySelectorAll('#steps button').forEach(b=>b.onclick=()=>setStep(+b.dataset.s));
 $('#bars').style.gridTemplateColumns=`repeat(${n_()},minmax(0,1fr))`;$('#bars').innerHTML=song().ch.map((c,k)=>`<div class="bar"><span class="n">${k+1}</span><button class="sel" data-bar="${k}" title="このコードを聴く">${c}</button><span class="ch">${barChar(k)===null?'':NAME[barChar(k)]}</span></div>`).join('');
 document.querySelectorAll('[data-bar]').forEach(b=>b.onclick=()=>C[song().ch[+b.dataset.bar]].forEach(p=>tone(48+p)));
 demoRow();
 $('#task').textContent=`STEP ${step+1}｜${TASKS[step]}（${M()?M().name:'C メジャー＋1音'}、${n_()}小節）`;terms(TERMS[step]);$('#alt').textContent='';dirty();draw()}
function setStep(s,at=0){step=s;list=BOOK[s].map(x=>mkSong(x,s));setHints(HINTSET[s]);document.querySelector('#hints .hint').classList.add('on');load(at)}
const UI={get:()=>notes,set:v=>{notes=v;store();clearRes(judge().length);draw()},bars:n_,range:()=>[48,84],dot:m=>(M()?M().pcs:MAJ).includes(pc(m)),mark:(i,m)=>barChar(i)===pc(m),notes:i=>[...C[song().ch[i]].map(p=>({midi:48+p,start:0,dur:4,hand:'R'})),...notes.filter(n=>n.start>=i*4&&n.start<i*4+4).map(n=>({midi:n.midi,start:n.start-i*4,dur:n.dur,hand:'M'}))]};
$('#check').onclick=()=>{stop();showRes(judge().map(x=>({tag:x.tag,title:x.title,grade:x.g,text:x.t})),step===5?['how','char']:['char','scale']);flagNotes(wrong())};
$('#reveal').onclick=()=>{stop();$('#alt').textContent='';if(example()){store();record();draw();$('#check').click()}else $('#res').innerHTML='<span style="color:var(--target)">この進行ではお手本を作れませんでした。もう一度押してください。</span>'};
$('#ed').innerHTML='<div class="seg" id="demo"></div><div class="seg"><span class="lbl">音の長さ</span><button data-len="0.5">8分</button><button data-len="1">4分</button><button data-len="2">2分</button><button data-len="4">全</button></div><label class="btn">メロディー読込（MIDI）<input type="file" id="mfile" accept=".mid,.midi" hidden></label><button id="clear">Clear</button><span class="lbl" style="margin-left:auto">クリックで置く／消す・ドラッグで移動・右端で長さ</span>';
$('#clear').onclick=()=>{stop();notes=[];store();dirty();draw()};
$('#song').onchange=e=>{e.target.blur();load(+e.target.value)};
// Next/Prev は STEP をまたいで一本道（最後の先は新しい問題）
$('#prev').onclick=()=>{if(si>0)load(si-1);else if(step>0)setStep(step-1,BOOK[step-1].length-1)};
$('#newq').onclick=()=>{if(si<list.length-1)load(si+1);else if(step<5)setStep(step+1);else $('#gen').click()};
$('#gen').onclick=()=>{const R=a=>a[Math.floor(Math.random()*a.length)];let q,t=0;
 do{const n=R([4,8]),fill=(body,special,home)=>{const a=Array.from({length:n},(_,i)=>i===0||i===n-1?home:R(body));a[1+Math.floor(Math.random()*(n-2))]=R(special);return a.join(' ')};
  const mode=step<2?null:step===2?R(['dor','mix']):step===3?R(['lyd','phr']):step===4?'blues':R(['miya','ryu']);
  const q4=['A7 Dm G C','C D7 G C','C E7 Am C','C C7 F C'],s=step===0?R(q4)+(n===8?' '+R(q4):''):
   step===1?fill(['C','F','Am','G'],['Fm','Bb'],'C'):mode==='dor'?fill(['Am','D'],['D'],'Am'):mode==='mix'?fill(['C','Bb'],['Bb'],'C'):mode==='lyd'?fill(['C','D'],['D'],'C'):mode==='phr'?fill(['Em','F'],['F'],'Em'):mode==='blues'?fill(['C7','F7'],['F7','G7'],'C7'):Array(n).fill(mode==='miya'?'A持続':'C持続').join(' ');
  q=mkSong([s.trim(),mode],step)}while(++t<50&&list.some(x=>title(x)===title(q)&&x.ch.join()===q.ch.join()));
 list.push(q);load(list.length-1)};
const lenSel=()=>{document.querySelectorAll('[data-len]').forEach(b=>b.classList.toggle('sel',+b.dataset.len===len));const b=document.querySelector('[data-len]');b.parentNode.querySelector('.lbl').textContent=[.5,1,2,4].includes(len)?'音の長さ':`音の長さ（${len}拍）`};
document.querySelectorAll('[data-len]').forEach(b=>b.onclick=()=>{len=+b.dataset.len;lenSel()});lenSel();
/*COMMON*/
$('#mfile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const m=readMidi(await f.arrayBuffer());stop();notes=m.notes.filter(x=>x.start<n_()*4&&x.midi>=48&&x.midi<=84).map(x=>({...x,dur:Math.min(x.dur,n_()*4-x.start)}));store();dirty();draw();$('#alt').textContent=`${notes.length}音を読み込みました（C3〜C6、先頭${n_()}小節）`}catch(err){$('#alt').textContent=err.message}};
// ---- ノート操作（CSN020 と同じ）
let drag=null;
const rollAt=e=>{const r=$('#roll').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;return {x,y,midi:view.hi-Math.floor(y/view.ph),beat:(x-KW)/view.bw}};
const hitAt=q=>notes.find(n=>n.midi===q.midi&&q.beat>=n.start&&q.beat<n.start+n.dur);
const onEdge=(n,q)=>(n.start+n.dur-q.beat)*view.bw<=Math.min(9,n.dur*view.bw/3);
const roll=$('#roll');roll.style.cursor='crosshair';roll.style.touchAction='none';
roll.addEventListener('pointerdown',e=>{if(e.button)return;const q=rollAt(e);if(q.x<KW){tone(q.midi);return}if(q.beat<0||q.beat>=n_()*4)return;e.preventDefault();
 const before=notes.map(n=>({...n}));let n=hitAt(q),kind=n?(onEdge(n,q)?'size':'move'):'new';
 if(!n){const at=Math.floor(q.beat*2)/2;n={midi:q.midi,start:at,dur:Math.min(len,n_()*4-at)};notes.push(n)}
 drag={n,kind,before,x:q.x,y:q.y,grab:q.beat-n.start,moved:false};roll.setPointerCapture(e.pointerId);if(kind==='new')tone(n.midi);draw()});
roll.addEventListener('pointermove',e=>{const q=rollAt(e);
 if(!drag){const n=q.x>=KW&&hitAt(q);roll.style.cursor=n?(onEdge(n,q)?'ew-resize':'grab'):'crosshair';return}
 if(!drag.moved&&Math.hypot(q.x-drag.x,q.y-drag.y)>4){drag.moved=true;stop()}if(!drag.moved)return;const n=drag.n,total=n_()*4,half=x=>Math.round(x*2)/2;
 if(drag.kind==='move'){n.start=Math.max(0,Math.min(total-n.dur,half(q.beat-drag.grab)));const m=Math.max(48,Math.min(84,q.midi));if(m!==n.midi){n.midi=m;tone(m)}}
 else n.dur=Math.max(.5,Math.min(total-n.start,drag.kind==='new'?Math.ceil(q.beat*2)/2-n.start:half(q.beat)-n.start));draw()});
roll.addEventListener('pointerup',()=>{if(!drag)return;const {n,kind,moved,before}=drag;drag=null;
 const commit=()=>{stop();if(!moved&&kind!=='new')notes.splice(notes.indexOf(n),1);else{const s=n.start,end=s+n.dur;notes=notes.filter(m=>m===n||m.start<s||m.start>=end);notes.forEach(m=>{if(m!==n&&m.start<s&&m.start+m.dur>s)m.dur=s-m.start});notes.sort((a,b)=>a.start-b.start)}
  if(moved&&kind!=='move'){len=n.dur;lenSel()} // 長さを変えたら、次に置く音もその長さ
  store();dirty();draw()};
 if(moved)commit();else pending={commit,undo:()=>{notes=before;draw()},timer:setTimeout(()=>{pending=null;commit()},300)}});
roll.addEventListener('pointercancel',()=>{if(!drag)return;notes=drag.before;drag=null;dirty();draw()});
bindCommon();setStep(0);
