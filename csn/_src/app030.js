// CSN030：コードにメロディー（5STEP）。コードごとのスケールの使い分けは CSN035
const C={C:[0,4,7],Dm:[2,5,9],Em:[4,7,11],E:[4,8,11],F:[5,9,0],G:[7,11,2],Am:[9,0,4]};
// 同じ進行を 7th まで広げた形（ダイアトニックの4和音）。判定の2つ目に使う
const C7={C:[0,4,7,11],Dm:[2,5,9,0],Em:[4,7,11,2],E:[4,8,11,2],F:[5,9,0,4],G:[7,11,2,5],Am:[9,0,4,7]};
const NAME7={C:'Cmaj7',Dm:'Dm7',Em:'Em7',E:'E7',F:'Fmaj7',G:'G7',Am:'Am7'};
let TONES=C;
const STEPNAME=['1 コードトーン','2 経過音','3 マイナー','4 ペンタ','5 モチーフと終止'];
const BOOK=[['C C G C','C F C C','C G C C','C F G C','C Am F C','C Am G C'],
 ['C F G C','C Am F C','C G F C','C Am Dm C','C Em F C','C F G C Am F G C'],
 ['Am Dm E Am','Am F E Am','Am C E Am','Am G E Am','Am Dm G C','Am F Dm E Am F E Am'],
 ['C F G C','C Am F C','Am F G Am','Am Dm Em Am','C G F C','Am F C G'],
 ['C F G C','Am Dm E Am','C G Am Em F C F C','F G Em Am F G C C','Am F G Em F Dm E Am','C Am Dm G C F G C']];
const MAJ=[0,2,4,5,7,9,11],MIN=[9,11,0,2,4,5,7],PMAJ=[0,2,4,7,9],PMIN=[9,0,2,4,7];
let step=0,si=0,list=[],type='vocal',len=2,notes=[];
const mkSong=(s,st=step)=>({ch:s.split(' '),step:st});
const song=()=>list[si],n_=()=>song().ch.length,pc=m=>((m%12)+12)%12,strong=n=>n.start%2===0||n.dur>1.5;
const minor=()=>song().ch[n_()-1]==='Am'||song().ch[0]==='Am';
const scale=()=>step===3?(minor()?PMIN:PMAJ):minor()?MIN:MAJ;
const scaleName=()=>step===3?(minor()?'A マイナーペンタ':'C メジャーペンタ'):minor()?'A マイナー':'C メジャー';
// 音階の音かどうか（マイナーは E の小節だけ G が G# になる）
const allowed=(m,i)=>minor()&&song().ch[i]==='E'?(pc(m)===8||(scale().includes(pc(m))&&pc(m)!==7)):scale().includes(pc(m));
const inChord=(m,i)=>TONES[song().ch[i]].includes(pc(m)),barOf=n=>Math.floor(n.start/4);
const HINTSET=[
 {how:'各小節の上に出ているコードの音だけを置きます。C なら C・E・G です。2分音符で1拍目と3拍目に置くところから始めます。',chord:'コードの3つの音は、上の小節のボタンを押すと聴けます。',end:'最後の音は、最後のコードの根音（C なら C）にすると終わった感じになります。',range:'歌は最低音から最高音まで1オクターブ半（19半音）以内。4小節に1回は休符を入れます。'},
 {how:'1拍目と3拍目はコードの音のまま、間を隣の音でつなぎます。「聴く」で違いを確かめます。',pass:'経過音は「コードの音→隣→次のコードの音」と階段で通ります。刺繍音は隣へ行って戻ります。どちらも跳んで入ったり出たりしません。',chord:'1拍目と3拍目は、そのコードの音にします。',scale:'使うのは C メジャーの7音です。鍵盤の水色の点が目印です。',end:'最後の音は、最後のコードの根音にします。'},
 {how:'A マイナーでは、E のコードの小節だけ G を G#（ソのシャープ）にします。「聴く」で G と G# を比べます。',lead:'G# は半音上の A へ向かう力がある音です。E の小節に入れて、次の小節の A へ進みます。',chord:'E のコードの音は E・G#・B です。',scale:'E 以外の小節は白鍵（A マイナー）だけを使います。',end:'最後の音は A にします。'},
 {how:'ペンタは7音から2音を抜いた5音です。C メジャーなら F と B、A マイナーなら F と B を使いません。',scale:'鍵盤の水色の点の5音だけを使います。コードに F の音があっても、ここでは A か C を選びます。',leap:'大きく跳んだ（5半音より広い）次は、反対方向へ戻すと歌いやすくなります。',chord:'1拍目と3拍目は、コードの音と重なるペンタの音を選びます。',range:'歌は19半音以内で、休符を入れます。楽器は2オクターブまでです。',end:'最後の音は、最後のコードの根音にします。'},
 {how:'1小節目のリズムを、3小節目でもう一度使います。音の高さはコードに合わせて変えます。',motif:'音を置く位置と長さを、1小節目と3小節目で同じにします。「聴く」でくり返しの効果を比べます。',climax:'一番高い音は1つの小節にまとめると、山場がはっきりします。',chord:'1拍目と3拍目は、コードの音にします。',scale:'E の小節は G# を使います。',leap:'大きく跳んだ次は、反対方向へ戻します。',range:'歌は19半音以内で、2小節に1回は休符を入れます。',end:'最後の音は、最後のコードの根音にします。'}];
const TASKS=['コードの音だけでメロディーを作ります。','経過音・刺繍音を2つ以上入れて、なめらかにします。','A マイナーで作ります。E の小節は G# を使います。','ペンタの5音だけで作ります。','1小節目のリズムを3小節目でくり返し、山場を1つ作ります。'];
const TERMS=[
 [['コードの音','そのコードを作る音。C なら C・E・G'],['強い拍','1拍目と3拍目']],
 [['経過音','コードの音から次のコードの音へ、隣の音を通って進むつなぎの音（C→D→E の D）'],['刺繍音','隣の音へ行って、元の音へ戻る音（E→F→E の F）'],['コードの音','そのコードを作る音。C なら C・E・G']],
 [['A マイナー','A を中心にした暗い響きの音階。白鍵の A B C D E F G'],['G#','G の半音上。E のコードの音で、A へ進みたくなる']],
 [['ペンタ','7音から2音を抜いた5音の音階。C メジャーなら C D E G A']],
 [['モチーフ','くり返して使う短いまとまり。ここでは1小節目のリズム'],['山場','いちばん高い音を置く、曲の盛り上がり']]];
// ---- 判定
function judge(){
 const r=[],add=(tag,title,g,t)=>r.push({tag,title,g,t}),ns=[...notes].sort((a,b)=>a.start-b.start),n=n_();
 const bars=f=>[...new Set(ns.filter(f).map(x=>barOf(x)+1))],empty=song().ch.map((_,i)=>i).filter(i=>!ns.some(x=>barOf(x)===i));
 const bad=bars(x=>(step===0||strong(x))&&!inChord(x.midi,barOf(x)));
 add('chord','CHORD TONE',empty.length?'m':!bad.length?'o':bad.length<=n/4?'d':'m',empty.length?`${empty.map(i=>i+1).join('・')}小節に音がありません`:bad.length?`${bad.join('・')}小節：${step===0?'':'強い拍に'}コード外の音`:step===0?'すべてコードの音です':'強い拍はコードの音です');
 if(step){const out=ns.filter(x=>!allowed(x.midi,barOf(x)));add('scale',step===3?'PENTATONIC':'SCALE',!ns.length?'m':!out.length?'o':out.length<=2?'d':'m',out.length?`${bars(x=>!allowed(x.midi,barOf(x))).join('・')}小節：${scaleName()}の外の音が ${out.length}個`:`${scaleName()}に収まっています`)}
 if(step===1){let ok=0,ng=[];ns.forEach((x,i)=>{if(inChord(x.midi,barOf(x)))return;const a=ns[i-1],b=ns[i+1];if(a&&b&&Math.abs(x.midi-a.midi)<=2&&Math.abs(b.midi-x.midi)<=2&&x.midi!==a.midi&&x.midi!==b.midi)ok++;else ng.push(barOf(x)+1)});
  add('pass','PASSING',ng.length>1?'m':ng.length||ok<2?'d':'o',ng.length?`${[...new Set(ng)].join('・')}小節：コード外の音が隣の音でつながっていません`:ok<2?`経過音・刺繍音は ${ok}個です（2個以上）`:`経過音・刺繍音が ${ok}個、なめらかにつながっています`)}
 if(step===2){const g=ns.some(x=>song().ch[barOf(x)]==='E'&&pc(x.midi)===8),has=song().ch.includes('E');
  if(has)add('lead','LEADING TONE',g?'o':'m',g?'E の小節で G# が使えています':'E の小節に G# を入れましょう')}
 if(step>=3){let leaps=0;for(let i=1;i<ns.length;i++){const d=ns[i].midi-ns[i-1].midi;if(Math.abs(d)>12)leaps+=2;else if(Math.abs(d)>5&&ns[i+1]){const e=ns[i+1].midi-ns[i].midi;if(e*d>0&&Math.abs(e)>2)leaps++}}
  add('leap','LEAP',!leaps?'o':leaps<=1?'d':'m',leaps?'跳んだ後に同じ方向へ進む所があります':'跳躍の後は自然に戻っています')}
 if(step===4){const rh=i=>ns.filter(x=>barOf(x)===i).map(x=>x.start%4+':'+x.dur).join(),on=i=>ns.filter(x=>barOf(x)===i).map(x=>x.start%4).join(),a=rh(0),same=a&&a===rh(2);
  add('motif','MOTIF',same?'o':a&&on(0)===on(2)?'d':'m',same?'1小節目のリズムが3小節目に戻っています':'1小節目と3小節目のリズムがそろっていません')}
 const ms=ns.map(x=>x.midi),top=Math.max(...ms);
 if(step===0||step>=3){const span=ms.length?top-Math.min(...ms):0,limit=type==='vocal'?19:24;let rests=0,t=0;for(const x of ns){if(x.start>t)rests++;t=x.start+x.dur}if(ns.length&&t<n*4)rests++;
  const breath=step>0&&type==='vocal'&&rests<Math.max(1,n/2-1);
  add('range',step===0?'RANGE':'RANGE / BREATH',!ns.length||span>limit?'m':breath?'d':'o',span>limit?`音域が ${span}半音（${limit}まで）`:breath?'息つぎの休符が少ないです':type==='vocal'?'歌える音域です':'楽器の音域に収まっています')}
 if(step===4){const tb=bars(x=>x.midi===top);add('climax','CLIMAX',ms.length&&tb.length===1?'o':'d',tb.length<=1?'山場が1か所にまとまっています':`最高音が ${tb.join('・')}小節に散らばっています`)}
 const last=ns[ns.length-1],root=C[song().ch[n-1]][0];
 add('end','ENDING',!last?'m':pc(last.midi)===root?'o':inChord(last.midi,n-1)?'d':'m',last&&pc(last.midi)===root?'最後は落ち着いて終わります':'最後の音が最後のコードの根音ではありません');
 return r;
}
function wrong(){
 const m={},ns=[...notes].sort((a,b)=>a.start-b.start),n=n_(),key=x=>x.start+':'+x.midi;
 ns.forEach((x,i)=>{const b=barOf(x),ct=inChord(x.midi,b);
  if(!ct&&(step===0||strong(x)))m[key(x)]='fit';
  if(step===1&&!ct){const a=ns[i-1],c=ns[i+1];if(!(a&&c&&Math.abs(x.midi-a.midi)<=2&&Math.abs(c.midi-x.midi)<=2&&x.midi!==a.midi&&x.midi!==c.midi))m[key(x)]='fit'}
  if(!allowed(x.midi,b))m[key(x)]='out'});
 const last=ns[ns.length-1];if(last&&!inChord(last.midi,n-1)&&!m[key(last)])m[key(last)]='fit';
 return m;
}
// ---- 7th まで広げた場合：3和音の判定はそのまま残し、コードの音が関わる項目をもう一度判定して並べる
function judge7(){TONES=C7;try{return judge()}finally{TONES=C}}
let play7=0;
async function listen7(){if(play7){stop();return}await ready();stop();bus=ac.createGain();bus.connect(ac.destination);const t=ac.currentTime+.08;
 song().ch.forEach((c,i)=>C7[c].forEach(p=>note(ac,bus,t+i*4*SPB,3.7*SPB,48+p,.04)));notes.forEach(x=>note(ac,bus,t+x.start*SPB,x.dur*SPB*.92,x.midi,MEL));
 play7=setTimeout(()=>stop(),(n_()*4*SPB+.5)*1000);const b=$('#listen7');if(b)b.textContent='■ 止める'}
{const _s=stop;stop=()=>{_s();if(play7){clearTimeout(play7);play7=0;const b=document.querySelector('#listen7');if(b)b.textContent='▶ 7th のコードで聴く'}}}
function show7(){
 const r=judge7().filter(x=>['chord','pass','end'].includes(x.tag)),mk={o:'○',d:'△',m:'×'},ns=[...notes].sort((a,b)=>a.start-b.start),at=x=>song().ch[barOf(x)];
 const sev=ns.filter(x=>pc(x.midi)===C7[at(x)][3]).map(x=>`${barOf(x)+1}小節の ${nn(x.midi)}（${NAME7[at(x)]}）`),
  rub=[...new Set(ns.filter(x=>/maj7/.test(NAME7[at(x)])&&pc(x.midi)===C[at(x)][0]&&x.dur>1.5).map(x=>`${barOf(x)+1}小節の ${nn(x.midi)}`))];
 $('#res').insertAdjacentHTML('beforeend',`<div style="grid-column:1/-1;width:100%;flex-basis:100%;margin-top:10px;border-top:1px solid var(--sel);padding-top:10px"><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><b>7th まで広げた場合</b><span style="color:var(--sub);font-size:12px">${song().ch.map(c=>NAME7[c]).join(' | ')}</span><button id="listen7" style="text-transform:none">▶ 7th のコードで聴く</button></div></div>`
  +r.map(x=>`<div class="card ${x.g==='o'?'':x.g}"><b>${x.title} ${mk[x.g]}</b><small>${x.t}</small></div>`).join('')
  +`<div style="grid-column:1/-1;width:100%;flex-basis:100%;font-size:12px;line-height:1.7;color:var(--sub)">${sev.length?`7th の音になっている所：${[...new Set(sev)].join('・')}`:'7th の音はまだ使っていません（例：C の小節に B を置くと Cmaj7 の響きになります）'}${rub.length?`<br>${rub.join('・')}：長く伸ばすと maj7 の音と半音でぶつかりやすいので、耳で確かめてください`:''}</div>`);
 $('#listen7').onclick=listen7;
}
// ---- お手本：乱数で作り、全項目○になるものを選ぶ
function example(){
 const save=notes,n=n_(),R=a=>a[Math.floor(Math.random()*a.length)];
 const pool=i=>{const p=[];for(let m=60;m<=79;m++)if(allowed(m,i))p.push(m);return p};
 const RH=[[[0,2],[2,2]],[[0,1],[1,1],[2,2]],[[0,1],[1,.5],[1.5,.5],[2,2]],[[0,2],[2,1],[3,1]],[[0,1],[1,1],[2,1],[3,1]]];
 for(let t=0;t<30000;t++){
  const out=[],motif=R(step===4?RH.slice(1):RH);let prev=R([64,67,69]);
  const cb=step===4?R([1,n-2,n/2+1].filter(i=>i>0&&i<n-1&&i!==2)):-1;
  for(let i=0;i<n;i++){
   let peak=i===cb;
   const rh=i===n-1?[[0,3]]:step===0?R([RH[0],[[0,2],[2,1]]]):step===4&&(i===0||i===2)?motif:step===1?R(RH.slice(1)):R(RH.slice(0,4));
   for(let [s,d] of rh){
    if(step>=3&&i%2===1&&i<n-1&&s===rh[rh.length-1][0]&&d>.5)d-=.5;
    const need=step===0||strong({start:s,dur:d});let c=pool(i).filter(m=>Math.abs(m-prev)<=(Math.random()<.12?9:need?5:2));
    if(need)c=c.filter(m=>inChord(m,i));else c=c.filter(m=>m!==prev);
    if(i===n-1)c=pool(i).filter(m=>pc(m)===C[song().ch[i]][0]).sort((a,b)=>Math.abs(a-prev)-Math.abs(b-prev)).slice(0,1);
    if(!c.length)c=pool(i).filter(m=>inChord(m,i)).sort((a,b)=>Math.abs(a-prev)-Math.abs(b-prev)).slice(0,2);
    if(step===2&&song().ch[i]==='E'&&s===0&&Math.random()<.7)c=pool(i).filter(m=>pc(m)===8).slice(0,1);
    if(step===4){if(peak&&need){const h=pool(i).filter(m=>m>=76&&inChord(m,i)).slice(0,1);if(h.length){c=h;peak=false}}else if(i!==n-1)c=c.filter(m=>m<=74).length?c.filter(m=>m<=74):pool(i).filter(m=>m<=74&&inChord(m,i)).slice(-2)}
    prev=R(c);if(prev===undefined)break;out.push({midi:prev,start:i*4+s,dur:d})}
  }
  notes=out;if(judge().every(x=>x.g==='o'))return true;
 }
 notes=save;return false;
}
// ---- 聴き比べの手本（前→後の順に鳴る）
const DEMO=[null,
 [['コードの音だけ','C',[[64,0,2],[67,2,2]]],['経過音あり','C',[[64,0,1],[65,1,1],[67,2,2]]]],
 [['G のまま','E Am',[[71,0,2],[67,2,2],[69,4,4]]],['G#','E Am',[[71,0,2],[68,2,2],[69,4,4]]]],
 [['7音','C',[[72,0,1],[71,1,1],[67,2,1],[65,3,1]]],['ペンタ','C',[[72,0,1],[69,1,1],[67,2,1],[64,3,1]]]],
 [['くり返しなし','C F G',[[64,0,1],[67,1,1],[72,2,2],[69,4,3],[71,8,.5],[72,8.5,.5],[74,9,3]]],['くり返しあり','C F G',[[64,0,1],[67,1,1],[72,2,2],[65,4,4],[67,8,1],[71,9,1],[74,10,2]]]]];
async function demo(k){const d=DEMO[step][k];await ready();stop();bus=ac.createGain();bus.connect(ac.destination);const t=ac.currentTime+.08;
 d[1].split(' ').forEach((c,i)=>C[c].forEach(p=>note(ac,bus,t+i*4*SPB,3.6*SPB,48+p,.05)));d[2].forEach(([m,s,l])=>note(ac,bus,t+s*SPB,l*SPB*.92,m,MEL))}
// ---- 画面
function dirty(){clearRes(judge().length);record()}
const key=()=>'csn030-'+step+'-'+song().ch.join('');
const store=()=>{try{localStorage.setItem(key(),JSON.stringify(notes))}catch(e){}};
function load(i){stop();histReset();si=(i+list.length)%list.length;try{notes=JSON.parse(localStorage.getItem(key()))||[]}catch(e){notes=[]}
 $('#song').innerHTML=list.map((s,k)=>`<option value="${k}" ${k===si?'selected':''}>${k+1}. ${s.ch.join(' ')}</option>`).join('');$('#qno').textContent=`${si+1} / ${list.length}`;
 $('#steps').innerHTML=STEPNAME.map((t,i)=>`<button data-s="${i}" class="${i===step?'sel':''}">${t}</button>`).join('');
 document.querySelectorAll('#steps button').forEach(b=>b.onclick=()=>setStep(+b.dataset.s));
 $('#bars').style.gridTemplateColumns=`repeat(${n_()},minmax(0,1fr))`;$('#bars').innerHTML=song().ch.map((c,k)=>`<div class="bar"><span class="n">${k+1}</span><button class="sel" data-bar="${k}" title="このコードを聴く">${c}</button></div>`).join('');
 document.querySelectorAll('[data-bar]').forEach(b=>b.onclick=()=>C[song().ch[+b.dataset.bar]].forEach(p=>tone(48+p)));
 $('#types').style.display=step===1||step===2?'none':'';
 $('#demo').innerHTML=DEMO[step]?'<span class="lbl">聴く</span>'+DEMO[step].map((d,k)=>`<button data-demo="${k}">${d[0]}</button>`).join(''):'';
 document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>demo(+b.dataset.demo));
 $('#task').textContent=`STEP ${step+1}｜${TASKS[step]}（${scaleName()}、${n_()}小節）`;terms(TERMS[step]);$('#alt').textContent='';dirty();draw()}
function setStep(s,at=0){step=s;list=BOOK[s].map(x=>mkSong(x,s));setHints(HINTSET[s]);document.querySelector('#hints .hint').classList.add('on');load(at)}
const UI={get:()=>notes,set:v=>{notes=v;store();clearRes(judge().length);draw()},bars:n_,range:()=>[48,84],dot:m=>scale().includes(pc(m))||(minor()&&step!==3&&pc(m)===8),notes:i=>[...C[song().ch[i]].map(p=>({midi:48+p,start:0,dur:4,hand:'R'})),...notes.filter(n=>n.start>=i*4&&n.start<i*4+4).map(n=>({midi:n.midi,start:n.start-i*4,dur:n.dur,hand:'M'}))]};
$('#check').onclick=()=>{stop();showRes(judge().map(x=>({tag:x.tag,title:x.title,grade:x.g,text:x.t})),[['chord','end'],['pass','chord'],['lead','scale'],['scale','leap'],['motif','climax']][step]);flagNotes(wrong());show7()};
$('#reveal').onclick=()=>{stop();$('#alt').textContent='';if(example()){store();record();draw();$('#check').click()}else $('#res').innerHTML='<span style="color:var(--target)">この進行ではお手本を作れませんでした。もう一度押してください。</span>'};
$('#ed').innerHTML='<div class="seg" id="demo"></div><div class="seg" id="types"><span class="lbl">判定</span><button data-type="vocal" class="sel">歌</button><button data-type="inst">楽器</button></div><div class="seg"><span class="lbl">音の長さ</span><button data-len="0.5">8分</button><button data-len="1">4分</button><button data-len="2">2分</button><button data-len="4">全</button></div><label class="btn">メロディー読込（MIDI）<input type="file" id="mfile" accept=".mid,.midi" hidden></label><button id="clear">Clear</button><span class="lbl" style="margin-left:auto">クリックで置く／消す・ドラッグで移動・右端で長さ</span>';
document.querySelectorAll('[data-type]').forEach(b=>b.onclick=()=>{type=b.dataset.type;document.querySelectorAll('[data-type]').forEach(x=>x.classList.toggle('sel',x===b));dirty()});
$('#clear').onclick=()=>{stop();notes=[];store();dirty();draw()};
$('#song').onchange=e=>{e.target.blur();load(+e.target.value)};
// Next/Prev は STEP をまたいで一本道（STEP5 の最後の先は新しい問題）
$('#prev').onclick=()=>{if(si>0)load(si-1);else if(step>0)setStep(step-1,BOOK[step-1].length-1)};
$('#newq').onclick=()=>{if(si<list.length-1)load(si+1);else if(step<4)setStep(step+1);else $('#gen').click()};
$('#gen').onclick=()=>{const pick=a=>a[Math.floor(Math.random()*a.length)],am=step===2||(step>=3&&Math.random()<.5),n=step===4&&Math.random()<.5?8:4,home=am?'Am':'C';
 const body=am?(step===3?['Dm','F','G','C','Em']:['Dm','F','G','C','E']):['Dm','Em','F','G','Am'];
 let ch,t=0;do{ch=Array.from({length:n},(_,i)=>i===0||i===n-1?home:i===n-2&&step===2?'E':pick(body))}while(++t<50&&list.some(s=>s.ch.join(' ')===ch.join(' ')));
 list.push({ch,step});load(list.length-1)};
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
bindCommon();$('#play').addEventListener('click',()=>{if(play7)stop()},true);setStep(0);
