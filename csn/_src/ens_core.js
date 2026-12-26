// 編曲アプリ（070 合唱・弦四／080 オーケストラ／090 ビッグバンド）の共通部分：STEP・聴き比べ・CHECK・REVEAL・書き出し。
// 各アプリ側（ens070.js・ens_layers.js）が先に定義するもの：
//   SONG, NB, SEC, NS, st, fresh(), save(), STEPS, HINTS, results(), score(), allOk(), solve(), demoNotes(fn)
//   barHTML(i), edHTML(), onClick(dataset), allNotes(), UI, resetStep(S), finishText
// 出力の手前の軽いリミッター（ピークだけを抑えて、平均の音量を上げられるようにする）
function limiter(ctx){const c=ctx.createDynamicsCompressor();c.threshold.value=-22;c.knee.value=6;c.ratio.value=10;c.attack.value=.002;c.release.value=.12;const w=ctx.createWaveShaper(),k=new Float32Array(2048);for(let i=0;i<2048;i++){const x=i/1023.5-1;k[i]=.5*Math.tanh(2*x)}w.curve=k;w.oversample='2x';c.connect(w);w.connect(ctx.destination);return c}
const tm=b=>typeof TMAP==='function'?TMAP(b):b; // スイングなどの時間のずらし（アプリ側が TMAP を定義したときだけ）
const secOf=i=>SEC.findIndex(s=>i>=s.a&&i<s.b);
const DYNF=[.55,.78,1],DYNL=['p','mf','f'];
let step=0,V=null;
const ALLV={a:0,b:NB,all:true,n:'ALL（通し）'},SV0=SEC.filter(s=>!s.skip).flatMap(s=>{const n=s.b-s.a,k=Math.ceil(n/8),w=n/k;return Array.from({length:k},(_,j)=>({a:s.a+j*w,b:s.a+(j+1)*w,n:k>1?`${s.n} ${j+1}/${k}`:s.n}))});
// 最初に開く区間（サビ／テーマ）を先頭にして、残りは曲の順。前から順番に作る必要はない
const SV=(()=>{const i=SV0.findIndex(v=>secOf(v.a)===START);return i<=0?SV0:[SV0[i],...SV0.filter((_,k)=>k!==i)]})();
const PATH=[];STEPS.forEach((S,k)=>{SV.forEach(v=>PATH.push({k,v}));if(k===STEPS.length-1)PATH.push({k,v:ALLV})});
const P=()=>STEPS[step];
let asked=null;
async function sound(k){const ns=demoNotes(P().demo[k][1]);await ready();stop();bus=ac.createGain();bus.connect(limiter(ac));const t=ac.currentTime+.08;
 ns.forEach(x=>playNote(ac,bus,t+tm(x.start)*SPB,(tm(x.start+x.dur)-tm(x.start))*SPB*.92,x))}
function demoRow(){const d=P().demo;$('#demo').innerHTML=d?`<span class="lbl">聴く</span><button data-demo="0">${d[0][0]}</button><button data-demo="1">${d[1][0]}</button><button id="quiz">？どっち</button>${asked===null?'':`<button data-ans="0">${d[0][0]}だ</button><button data-ans="1">${d[1][0]}だ</button>`}`:'';
 if(!d)return;document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>sound(+b.dataset.demo));
 $('#quiz').onclick=()=>{if(asked===null)asked=Math.random()<.5?0:1;sound(asked);demoRow()};
 document.querySelectorAll('[data-ans]').forEach(b=>b.onclick=()=>{$('#alt').textContent=(+b.dataset.ans===asked?'○ 正解。':'× ちがいます。')+`鳴ったのは「${d[asked][0]}」です。`;asked=null;demoRow()})}
const btn=(k,i,v,t,on,dis)=>`<button data-k="${k}" data-i="${i}" data-v="${v}" class="${on?'sel':''}"${dis?' disabled':''}>${t}</button>`;
const seg=(label,k,i,opts,cur)=>`<div class="seg"><span class="lbl">${label}</span>${opts.map(([v,t])=>btn(k,i,v,t,String(cur)===String(v))).join('')}</div>`;
let RNG=[36,76];
function render(){
 const S=P();$('#ed').innerHTML='<div class="seg" id="demo"></div>'+'<div class="seg"><button id="nudge" title="いま見ている区間で、判定がいちばんよくなる1か所を教えます">次の1手</button></div>'+edHTML();demoRow();$('#nudge').onclick=showNudge;
 const n=V.b-V.a;const NOB=typeof NOBARS!=='undefined'&&NOBARS;$('#bars').style.display=V.all||NOB?'none':'';
 if(!V.all&&!NOB){$('#bars').style.gridTemplateColumns=`repeat(${n},minmax(0,1fr))`;$('#bars').innerHTML=Array.from({length:n},(_,k)=>barHTML(V.a+k)).join('')}
 const a=allNotes().map(x=>x.midi);RNG=[Math.min(...a)-2,Math.max(...a)+2];
 draw();
}
function dirty(){clearRes(P().tags.length);render();record();save()}
document.querySelector('.rol').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b||b.disabled)return;stop();if(onClick(b.dataset)===false){render();return}dirty()});
// 画面に出す小節ぶんの音（再生・書き出し・ロールが使う）
function schedBar(ctx,dest,t0,i){const all=UI.notes(i);all.forEach(x=>{if(playFilter(x)&&(x.hand==='M'?showM:showC))playNote(ctx,dest,t0+tm(x.start)*SPB,(tm(x.start+x.dur)-tm(x.start))*SPB*.92,x)})}
const _exp=exportMidi;exportMidi=async()=>{const k=V;V=ALLV;try{await _exp()}finally{V=k}};
// 次の1手：いま見ている区間で、判定がいちばんよくなる1か所を教える（REVEALと同じ「選べるもの」から探す）
function nudge(){
 const kp=JSON.stringify(st),base0=score();let best=null;if(allOk())return null;
 for(const wide of [false]){ // 見ている区間の中だけで探す
  for(const [f,vals,lab,inv] of nudgeVars(P())){if(!inv())continue;
   for(const v of vals){st=JSON.parse(kp);f(v);const sc=score();if(sc<base0&&(!best||sc<best.sc)&&JSON.stringify(st)!==kp)best={sc,f,v,text:lab(v),wide}}}
  if(best)break}
 st=JSON.parse(kp);return best;
}
function showNudge(){
 stop();const m=nudge();
 if(!m){$('#alt').innerHTML=allOk()?'このSTEPの判定はすべて ○ です。CHECK を押して確かめましょう':'この区間では、1か所の変更でよくなる所が見つかりませんでした。CHECK で確かめるか、REVEAL で解答例を見ます';return}
 $('#alt').innerHTML=`次の1手：${m.wide?'（この区間ではなく）':''}<b>${m.text}</b>　<button id="nudgego">この1手を入れる</button>`;
 $('#nudgego').onclick=()=>{m.f(m.v);dirty();$('#alt').textContent=`入れました：${m.text}。聴いてみましょう`}}
function header(){
 $('#steps').innerHTML=STEPS.map((s,k)=>`<button data-s="${k}" class="${k===step?'sel':''}">${s.name}</button>`).join('');
 document.querySelectorAll('#steps button').forEach(b=>b.onclick=()=>setStep(+b.dataset.s));
 $('#song').innerHTML=[...SV,ALLV].map((v,k)=>`<option value="${k}" ${v===V?'selected':''}>${v.all?v.n:`${v.n}（${v.a+1}〜${v.b}小節）`}</option>`).join('');
 $('#qno').textContent=`STEP ${step+1} / ${STEPS.length}`;
}
function stepText(){
 const S=P();$('#task').textContent=`STEP ${step+1}｜${S.task}`;terms(S.terms);
 const H={how:S.how};S.tags.forEach(t=>H[t]=t==='use'?S.hint:HINTS[t]);setHints(H);document.querySelector('#hints .hint').classList.add('on');
}
function setStep(k,v){stop();asked=null;const changed=k!==step||!document.querySelector('#hints .hint');step=k;V=v||(PATH.find(p=>p.k===k)||PATH[0]).v;header();if(changed)stepText();$('#alt').textContent='';dirty()}
const cur=()=>PATH.findIndex(p=>p.k===step&&p.v===V);
$('#prev').onclick=()=>{const i=cur();if(i>0)setStep(PATH[i-1].k,PATH[i-1].v);else if(i<0)setStep(step)};
$('#newq').onclick=()=>{const i=cur();if(i>=0&&i<PATH.length-1)setStep(PATH[i+1].k,PATH[i+1].v);else if(i<0&&step<STEPS.length-1)setStep(step+1)};
$('#song').onchange=e=>{e.target.blur();const v=[...SV,ALLV][+e.target.value];setStep(step,v)};
$('#gen').onclick=()=>{stop();resetStep(P());$('#alt').textContent='このSTEPの選択を最初に戻しました';dirty()};
// ---- 音高ごとの音量補正：高い音ほど大きく聞こえる差を打ち消す。比較用に ON/OFF できる
let EQON=true;
(()=>{const a=$('#alt');if(!a)return;const l=document.createElement('label');l.style.cssText='display:block;font-size:12px;color:var(--sub);margin:6px 0';l.innerHTML='<input type="checkbox" checked> 高さによる音量差を補正（OFF にすると前の音と聴き比べられます）';l.firstChild.onchange=e=>{EQON=e.target.checked};a.parentNode.insertBefore(l,a)})();
// ---- 段階採点（ピアノ版 songapp.js と同じ仕様）：項目ごとに★1〜5、合計は★の平均×20の100点
const STAR=x=>x.grade==='o'?5:x.grade==='d'?(x.n<=1?4:3):(x.n<=2?2:1);
const STARW=['','ここを直そう','もう一息','あと少し','いい感じ','とても良い'];
function showRes(r,learn){
 if(!r.length){$('#res').innerHTML='<div class="card"><b>この区間はこのSTEPの判定がありません</b><small>ほかの区間も自由に選んで聴けます。NEXT で進みましょう。</small></div>';return}
 const ok=r.every(x=>x.grade==='o'),want=ok?learn:r.filter(x=>x.grade!=='o').sort((a,b)=>STAR(a)-STAR(b)).map(x=>x.tag).slice(0,3);openHints(want);
 const no=t=>HINT_TAGS.indexOf(t)+1,pt=Math.round(r.reduce((a,x)=>a+STAR(x),0)/r.length*20),where=V.all?'この曲全体':`いま開いている${V.b-V.a}小節`;
 const star=n=>'<span class="stars">'+'★'.repeat(n)+'<span style="opacity:.3">'+'★'.repeat(5-n)+'</span></span>';
 const worst=r.filter(x=>x.grade!=='o').sort((a,b)=>STAR(a)-STAR(b))[0];
 const head=ok?`<div class="win">${where}は完成！<small>${pt}点。すべての項目が ★5 です。つぎは別の区間を選ぶか、NEXT で進みましょう</small></div>`
  :`<div class="score"><b>${pt}</b><span>点（${where}）</span><small>${pt>=80?'いい感じです。あと少し！':pt>=60?'半分以上できています。':'まずは1か所だけ直してみましょう。'}いちばん伸びるのは「${worst.title}」</small></div>`;
 $('#res').innerHTML=head+r.map((x,k)=>{const n=STAR(x);return `<div class="card ${x.grade==='o'?'':x.grade}"><b>${k+1} ${x.title}　${star(n)} <em style="font-style:normal;font-weight:400;font-size:12px">${STARW[n]}</em></b><small>${x.text}</small>${x.grade==='o'?'':`<span class="to">→ ヒント ${no(x.tag)}</span>`}</div>`}).join('');
 $('#res').scrollIntoView({block:'nearest'});
}
$('#check').onclick=()=>{stop();const r=results();showRes(r,['how',...P().tags.slice(0,1)]);
 if(step===STEPS.length-1&&r.every(x=>x.grade==='o'))$('#alt').textContent=V.all?finishText:'この区間が完成！ 上の「区間」から別の区間を選んで広げましょう（順番は自由）。全部できたら ALL で通して聴きます'};
$('#reveal').onclick=()=>{stop();const keep=JSON.parse(JSON.stringify(st)),found=solve();if(!found)st=keep;render();record();save();$('#check').click();$('#alt').textContent=found?'解答例を入れました':'全項目○の解答例は見つかりませんでした'};
bindCommon();
setStep(0);
