// CSN025：新しい響きを聴いて覚え、コードを分割・挿入して進行を動かす
const N=['C','C#','D','Eb','E','F','F#','G','G#','A','Bb','B'];
const Q={'':[0,4,7],m:[0,3,7],sus2:[0,2,7],sus4:[0,5,7],add9:[0,4,7,14],aug:[0,4,8],dim:[0,3,6],dim7:[0,3,6,9],'7':[0,4,7,10],m7:[0,3,7,10],'m7(b5)':[0,3,6,10]};
const part=c=>{const m=c.match(/^([A-G][#b]?)(.*)$/);return {r:N.indexOf(m[1]),q:m[2]}};
const mk=(r,q)=>N[((r%12)+12)%12]+q,pcs=c=>{const p=part(c);return Q[p.q].map(i=>(p.r+i)%12)};
const midis=c=>{const p=part(c),lo=48+p.r-(p.r>7?12:0);return Q[p.q].map(i=>lo+i)};
LET[8]='G#';SOL[8]='ソ#';
const STEPNAME=['1 響きを覚える','2 sus4を戻す','3 ツーファイブ','4 セカンダリー','5 dim・aug','6 総合'];
const SNAME={'':'メジャー',m:'マイナー',sus2:'sus2',sus4:'sus4',add9:'add9',aug:'aug',dim:'dim'};
function rng(a){return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296}}
// ---- 候補（小節の元のコードと、次の小節のコードから決まる）
function options(base,next,step){
 const b=part(base),out=[base];if(!next)return out;const n=part(next),minor=n.q.startsWith('m');
 const sus=()=>{out.push(mk(b.r,'sus4'),mk(b.r,'sus2'));if(b.q==='')out.push(mk(b.r,'add9'))};
 const two=()=>out.push(mk(n.r+2,minor?'m7(b5)':'m7'),mk(n.r+7,'7'));
 const sec=()=>out.push(mk(n.r+7,'7'));
 const pass=()=>{out.push(mk(n.r+11,'dim7'));if(b.q==='')out.push(mk(b.r,'aug'))};
 if(step===1)sus();if(step===2)two();if(step===3)sec();if(step===4)pass();if(step===5){sus();two();pass()}
 return [...new Set(out)];
}
// ---- 問題
const PROG={C:[['C','Am','G','C'],['C','F','G','C'],['C','Dm','G','C'],['C','Am','F','C'],['C','F','Am','C'],['C','G','F','C']],Am:[['Am','F','E','Am'],['Am','Dm','E','Am'],['Am','C','E','Am'],['Am','F','G','Am']]};
// STEP1：基本の響きの間に、1〜数種類の変化だけを挟んで少しずつ増やす
const EAR=[
 {title:'C と sus4',base:'C',vars:['sus4'],fix:['C','Csus4','Csus4','C']},
 {title:'C と sus4',base:'C',vars:['sus4']},
 {title:'C と sus2',base:'C',vars:['sus2'],fix:['C','Csus2','C','Csus2']},
 {title:'C と sus2',base:'C',vars:['sus2']},
 {title:'sus4 と sus2',base:'C',vars:['sus4','sus2']},
 {title:'sus4 と sus2',base:'C',vars:['sus4','sus2']},
 {title:'C と add9',base:'C',vars:['add9']},
 {title:'add9 と sus2',base:'C',vars:['add9','sus2']},
 {title:'C と aug',base:'C',vars:['aug']},
 {title:'C と dim',base:'C',vars:['dim']},
 {title:'aug と dim',base:'C',vars:['aug','dim']},
 {title:'Am と sus4・sus2',base:'Am',vars:['sus4','sus2']},
 {title:'キーを変えて sus・add9',base:'F',vars:['sus4','sus2','add9']},
 {title:'まとめ',base:'G',vars:['sus4','sus2','add9','aug','dim']}];
function earQuestion(R,stage,free){
 const e=EAR[stage],p=part(e.base),pick=a=>a[Math.floor(R()*a.length)];
 let quiz=free?undefined:e.fix;
 if(!quiz){do{quiz=[e.base,...[1,2,3].map(()=>R()<.55?mk(p.r,pick(e.vars)):e.base)]}while(!e.vars.slice(0,3).every((v,i)=>i>0&&e.vars.length>3||quiz.includes(mk(p.r,v))))}
 return {step:0,stage,title:e.title,base0:p.q,root:p.r,opts:[p.q,...e.vars],quiz};
}
function generate(seed,step,stage=0){
 const R=rng(seed),pick=a=>a[Math.floor(R()*a.length)];
 if(step===0)return {...earQuestion(R,stage,seed>=10000),seed};
 const mode=R()<.6?'C':'Am';let base,sol;
 for(let t=0;t<200;t++){
  base=pick(PROG[mode]).slice();sol=base.map(c=>[c]);
  const bars=[0,1,2].sort(()=>R()-.5);
  const apply=(kind,i)=>{if(sol[i].length>1||(kind!==2&&sol[i+1][0]!==base[i+1]))return false;const b=part(base[i]),n=part(base[i+1]),minor=n.q==='m';
   if(kind===1){sol[i]=[mk(b.r,'sus4'),base[i]];return true}
   if(kind===2){if(i!==2)return false;sol[i]=[mk(n.r+2,minor?'m7(b5)':'m7'),mk(n.r+7,'7')];return true}
   if(kind===3){if((n.r+7)%12===b.r||i>1)return false;sol[i]=[base[i],mk(n.r+7,'7')];return true}
   const up=(n.r-b.r+12)%12;
   if(b.q===''&&(up===5||up===9)&&R()<.5){sol[i]=[base[i],mk(b.r,'aug')];return true}
   const d=mk(n.r+11,'dim7');if(part(d).r===b.r||![1,6,8].includes(part(d).r))return false;sol[i]=[base[i],d];return true};
  const kinds=step===5?[2,pick([1,3,4])]:[step];
  if(kinds.every(k=>bars.some(i=>apply(k,i))))break;
 }
 return {step,seed,mode,base,sol,melody:melodyFor(R,mode,base,sol)};
}
function melodyFor(R,mode,base,sol){
 const pick=a=>a[Math.floor(R()*a.length)],range=[];for(let m=60;m<=79;m++)range.push(m);const white=[0,2,4,5,7,9,11];let prev=mode==='C'?67:69;
 const near=list=>list.slice().sort((a,b)=>Math.abs(a-prev)-Math.abs(b-prev));
 const out=[];
 sol.forEach((halves,i)=>{
  if(i===sol.length-1){const t=near(range.filter(m=>m%12===(mode==='C'?0:9)))[0];out.push([{midi:t,start:0,dur:4}]);return}
  const bar=[];
  [0,1].forEach(h=>{const c=halves[h]||halves[0],p=part(c),tones=pcs(c);
   // 分割した所は、そのコードらしい音を頭に置く
   const sig={sus4:5,aug:8,dim7:0,'7':4,m7:10,'m7(b5)':6}[c===base[i]?'':p.q];
   let t=h*2;pick([[2],[1,1],[1,.5,.5]]).forEach((d,k)=>{
    let m;
    if(k===0){const want=sig===undefined?tones:[(p.r+sig)%12];m=pick(near(range.filter(x=>want.includes(x%12))).slice(0,sig===undefined?3:1))}
    else{const ok=range.filter(x=>(tones.includes(x%12)||(white.includes(x%12)&&!tones.some(y=>Math.min((x-y+120)%12,(y-x+120)%12)===1)))&&x!==prev);m=pick(near(ok).slice(0,3))}
    bar.push({midi:m,start:t,dur:d});t+=d;prev=m})});
  out.push(bar)});
 return out;
}
// ---- 判定
const same=(a,b)=>a===b;
function judge(p,ans){
 const flat=[];ans.forEach((h,i)=>h.forEach((c,k)=>flat.push({c,i,k,base:c===p.base[i]})));
 const miss=[];p.melody.forEach((bar,i)=>{const h=ans[i],bad=bar.some(n=>{const at=[0,2].filter(t=>(n.start===t)||(n.start<=t&&n.start+n.dur>t)||(n.dur>1.5&&n.start<t+2&&n.start+n.dur>t));return at.some(t=>!pcs(h[t/2]||h[0]).includes(n.midi%12))});if(bad)miss.push(i+1)});
 const move=[];
 flat.forEach((x,j)=>{if(x.base)return;const y=flat[j+1],p1=part(x.c);if(p1.q==='sus2'||p1.q==='add9')return;
  const d=y?(part(y.c).r-p1.r+12)%12:-1,ok=!y?false:p1.q==='sus4'?d===0&&part(y.c).q!=='sus4':p1.q==='m7'||p1.q==='m7(b5)'?d===5&&part(y.c).q==='7':p1.q==='7'?d===5:p1.q==='dim7'?d===1:p1.q==='aug'?d===5||d===9:true;
  if(!ok)move.push(`${x.i+1}小節 ${x.c} の次が ${y?y.c:'ありません'}`)});
 const q=c=>part(c).q,has=f=>flat.some(f);
 const used=[null,
  has((x,j)=>q(x.c)==='sus4'&&flat[j+1]&&part(flat[j+1].c).r===part(x.c).r&&q(flat[j+1].c)!=='sus4'),
  ans.some(h=>h.length===2&&(q(h[0])==='m7'||q(h[0])==='m7(b5)')&&q(h[1])==='7'&&(part(h[1]).r-part(h[0]).r+12)%12===5),
  ans.some((h,i)=>h.length===2&&q(h[1])==='7'&&h[1]!==p.base[i]&&i<ans.length-1&&(part(h[1]).r+5)%12===part(p.base[i+1]).r),
  has(x=>q(x.c)==='dim7'||q(x.c)==='aug'),
  has(x=>!x.base)][p.step];
 const need=[null,'sus4 を置いて、同じ根の元のコードへ戻しましょう','1小節を分けて IIm7 → V7 にしましょう','次の小節へ向かう V7 を後半に挟みましょう','dim7 か aug を後半に挟みましょう','どこか1か所は元のコードから変えましょう'];
 return [{tag:'fit',title:'MELODY FIT',grade:miss.length===0?'o':miss.length===1?'d':'m',text:miss.length?`${miss.join('・')}小節：強い拍の音がコードに入っていません`:'メロディーとぶつかりません'},
  {tag:'move',title:'MOTION',grade:move.length?'d':'o',text:move.length?move.join(' / '):'入れた響きが自然に次へ進んでいます'},
  {tag:'task',title:'TECHNIQUE',grade:used?'o':'m',text:used?'このSTEPの技が使えています':need[p.step]}];
}
const HINTS=[
 {how:'1小節目が基本の響きです。2〜4小節目が「基本のまま」か「変わった」かを聴き、変わった所の種類を当てます。',third:'メジャーは明るい、マイナーは暗い。この2つは3度の音の違いです。',sus:'sus2・sus4は3度がないので、明るいとも暗いとも言えません。sus4は「戻りたい」感じ、sus2は開けた感じです。',tense:'add9はメジャーに9度を足したきらめき。augは落ち着かず上へ、dimは不安で狭い響きです。'},
 {how:'小節の「分割」を押し、前半にsus4、後半に元のコードを置きます。前後を聴き比べます。',fit:'前半の頭でメロディーが4度の音を鳴らしている小節が狙い目です。',move:'sus4は同じ根の元のコードへ戻して完成です（Gsus4 → G）。',task:'「元の進行」と切り替えて、戻る瞬間の動きを聴きます。'},
 {how:'V（G や E）の小節を「分割」し、前半にIIm7、後半にV7を置きます。',fit:'各半分の頭の音が、そのコードに入っているか確かめます。',move:'IIm7 → V7 → I の順です。Cへは Dm7 → G7、Amへは Bm7(b5) → E7。',task:'ベースが4度ずつ上がる動きを聴きます。'},
 {how:'次の小節へ進む直前を「分割」し、後半に次のコードのV7（セカンダリードミナント）を挟みます。',fit:'後半の頭に臨時の # や ♭ がある小節は、V7の3度のサインです。',move:'V7は必ず次の小節のコードへ進みます（A7 → Dm、E7 → Am、C7 → F）。',task:'元の進行と切り替えて、次のコードへ引っぱる力を聴きます。'},
 {how:'小節を「分割」し、後半にdim7かaugを経過和音として挟みます。',fit:'後半の頭の臨時の音を見ます。dim7は次のコードの半音下が根、augは5度が半音上です。',move:'dim7は半音上へ（C#dim7 → Dm）。augは5度がもう半音上がる先へ（Caug → F か Am）。',task:'ベースや内声が半音で動く感じを聴きます。'},
 {how:'これまでの技を2つ以上組み合わせます。自作メロではロールに音を置き、小節の元コードを選んでから作り替えます。',fit:'分割した半分ごとに、頭の音がコードに入るか確かめます。',move:'sus4は戻す、V7とdim7は行き先へ進めます。',task:'元の進行と何度も切り替えて、変えた効果があるかを耳で決めます。'}];
const TASKS=['1小節目の基本の響きと比べて、2〜4小節目の種類を当てます。「聴く」で基本→変化→基本の手本が鳴ります。',
 'どこか1小節を前後に分け、sus4を置いて元のコードへ戻します。','Vの小節を前後に分け、ツーファイブにします。','次の小節へ向かうセカンダリードミナントを、間に挟みます。','dim7かaugを経過和音として挟みます。','学んだ技を組み合わせて、進行を作り替えます。'];
// ---- 状態
let step=0,list=[],idx=0,ans=[],before=false,shownAns=false,mine=false,len=1;
const fixed=s=>s===0?EAR.map((_,k)=>generate(2500+k,0,k)):Array.from({length:8},(_,k)=>generate(2500+s*100+k,s));
let my={notes:[],base:['C','Am','F','G']};try{const s=JSON.parse(localStorage.getItem('csn025-my')||'null');if(s)my=s}catch(e){}
const saveMy=()=>{try{localStorage.setItem('csn025-my',JSON.stringify(my))}catch(e){}};
const myProb=()=>({step:5,base:my.base,melody:my.base.map((_,i)=>my.notes.filter(n=>n.start>=i*4&&n.start<i*4+4).map(n=>({midi:n.midi,start:n.start-i*4,dur:n.dur})))});
const P=()=>mine?myProb():list[idx];
const nb=()=>4;
const chordNotes=halves=>halves.flatMap((c,k)=>c?midis(c).map(m=>({midi:m,start:k*2,dur:halves.length===2?2:4,hand:'R'})):[]);
const halvesAt=i=>{const p=P();if(p.step===0)return [p.quiz[i]];return before?[p.base[i]]:ans[i]};
const UI={bars:nb,range:()=>[47,81],
 notes:i=>{const p=P(),a=chordNotes(halvesAt(i));return p.step===0?a:[...a,...p.melody[i].map(n=>({...n,hand:'M'}))]},
 view:i=>P().step===0&&!shownAns&&i>0?[]:UI.notes(i)};
// ---- 画面
function render(){
 const p=P();
 $('#steps').innerHTML=STEPNAME.map((t,i)=>`<button data-s="${i}" class="${i===step?'sel':''}">${t}</button>`).join('');
 document.querySelectorAll('#steps button').forEach(b=>b.onclick=()=>setStep(+b.dataset.s));
 $('#bars').style.gridTemplateColumns='repeat(4,minmax(0,1fr))';
 $('#bars').innerHTML=Array.from({length:4},(_,i)=>{
  if(p.step===0&&i===0)return `<div class="bar"><span class="n">1</span><button class="sel" tabindex="-1">${SNAME[p.base0]}</button><span class="sl">基本：${p.quiz[0]}</span></div>`;
  if(p.step===0)return `<div class="bar"><span class="n">${i+1}<span class="mark">${shownAns?(ans[i]===part(p.quiz[i]).q?' ○':' ×'):''}</span></span>${p.opts.map(v=>`<button data-i="${i}" data-q="${v||'maj'}" class="${ans[i]===v?'sel':''}">${SNAME[v]}</button>`).join('')}${shownAns?`<span class="sl">${p.quiz[i]}</span>`:''}</div>`;
  const last=i===3,split=ans[i].length===2,opts=options(p.base[i],p.base[i+1],p.step);
  const col=k=>`<div class="col">${split?`<span class="sl">${k?'後半':'前半'}</span>`:''}${opts.map(c=>`<button data-i="${i}" data-k="${k}" data-c="${c}" class="${ans[i][k]===c?'sel':''}">${c}</button>`).join('')}</div>`;
  return `<div class="bar"><span class="n">${i+1}</span>${mine?`<select data-b="${i}" aria-label="${i+1}小節の元コード">${['C','Dm','Em','E','F','G','Am'].map(c=>`<option ${c===p.base[i]?'selected':''}>${c}</option>`).join('')}</select>`:`<span class="base">元：${p.base[i]}</span>`}${last?'<span class="sl">最後はそのまま</span>':`<button class="split${split?' sel':''}" data-split="${i}">${split?'分割中（戻す）':'分割'}</button>`}<div class="cols">${col(0)}${split?col(1):''}</div></div>`}).join('');
 $('#ed').innerHTML=(step===0?`<div class="seg"><span class="lbl">聴く</span>${p.opts.map(v=>`<button data-demo="${v||'maj'}">${SNAME[v]}</button>`).join('')}</div>`
  :`<div class="seg"><button data-before="0" class="${before?'':'sel'}">作り替え</button><button data-before="1" class="${before?'sel':''}">元の進行</button></div>`)
  +(step===5?`<div class="seg"><button id="my" class="${mine?'sel':''}">MY</button>${mine?`<span class="lbl">音の長さ</span><button data-len="0.5">8分</button><button data-len="1">4分</button><button data-len="2">2分</button><button data-len="4">全</button><button id="clear">Clear</button><span class="lbl">クリックで置く／消す・ドラッグで移動・右端で長さ</span>`:''}</div>`:'');
 $('#song').style.display=$('#gen').style.display=$('#prev').style.display=$('#newq').style.display=mine?'none':'';
 $('#song').innerHTML=list.map((q,k)=>`<option value="${k}" ${k===idx?'selected':''}>${k+1}. ${q.step===0?q.title:q.base.join(' ')}</option>`).join('');
 $('#qno').textContent=mine?'':`${idx+1} / ${list.length}`;
 $('#task').textContent=`STEP ${step+1}｜${mine?'自作メロ（C メジャー／A マイナー）。ロールに音を置き、元コードを選んでから作り替えます。':TASKS[step]}`;
 $('#roll').style.cursor=mine?'crosshair':'';$('#roll').style.touchAction=mine?'none':'manipulation';
 document.querySelectorAll('[data-len]').forEach(b=>b.classList.toggle('sel',+b.dataset.len===len));
 draw();
}
function changed(){shownAns=false;clearRes(P().step===0?1:3);$('#alt').textContent='';render()}
function load(i){stop();idx=(i+list.length)%list.length;const p=P();ans=p.step===0?[p.base0,null,null,null]:p.base.map(c=>[c]);before=false;setHints(HINTS[step]);changed()}
function setStep(s){stop();step=s;mine=false;list=fixed(s);load(0)}
async function demo(q){await ready();stop();const p=P(),g=ac.createGain();g.connect(ac.destination);const t=ac.currentTime+.05,base=mk(p.root,p.base0);
 (q===p.base0?[base]:[base,mk(p.root,q),base]).forEach((x,k)=>midis(x).forEach(m=>note(ac,g,t+k*1.1,1,m,.06)))}
document.querySelector('.rol').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;const d=t.dataset,q=v=>v==='maj'?'':v;
 if(d.demo){demo(q(d.demo));return}
 if(d.before!==undefined){before=d.before==='1';render();return}
 if(t.id==='my'){stop();mine=!mine;ans=P().base.map(c=>[c]);before=false;changed();return}
 if(t.id==='clear'){stop();my.notes=[];saveMy();changed();return}
 if(d.len){len=+d.len;render();return}
 if(d.q){ans[+d.i]=q(d.q);changed();return}
 if(d.split!==undefined){const i=+d.split;ans[i]=ans[i].length===2?[ans[i][0]]:[ans[i][0],P().base[i]];before=false;changed();return}
 if(d.c){ans[+d.i][+d.k]=d.c;before=false;changed()}
});
document.querySelector('.rol').addEventListener('change',e=>{const b=e.target.dataset.b;if(b===undefined)return;stop();my.base[+b]=e.target.value;saveMy();ans[+b]=[e.target.value];e.target.blur();changed()});
$('#check').onclick=()=>{stop();const p=P();before=false;
 if(p.step===0){if(ans.includes(null)){$('#res').innerHTML='<span style="color:var(--target)">4小節ぶんすべて選んでください。</span>';return}
  shownAns=true;render();const bad=ans.map((a,i)=>a===part(p.quiz[i]).q?0:i+1).filter(Boolean),qs=bad.map(i=>part(p.quiz[i-1]).q);
  const tag=qs.some(x=>x===''||x==='m')?'third':qs.some(x=>x.startsWith('sus'))?'sus':'tense';
  showRes([{tag:bad.length?tag:'how',title:'EAR',grade:bad.length===0?'o':bad.length===1?'d':'m',text:bad.length?`${bad.join('・')}小節がちがいます。ロールに構成音を出したので、聴き直します`:'2〜4小節目を聴き分けられました'}],['sus','tense']);return}
 if(mine&&!my.notes.length){$('#res').innerHTML='<span style="color:var(--target)">先にロールへメロディーを置いてください。</span>';return}
 render();showRes(judge(p,ans),['move','task']);
};
$('#reveal').onclick=()=>{stop();const p=P();
 if(mine){$('#alt').textContent='自作メロには解答例がありません。分割して「元の進行」と聴き比べてください。';return}
 ans=p.step===0?p.quiz.map(c=>part(c).q):p.sol.map(h=>h.slice());$('#check').click();$('#alt').textContent='解答例を入れました。「元の進行」と聴き比べてください。'};
// Next/Prev は STEP をまたいで一本道（STEP6 の最後の先は新しい問題）
$('#prev').onclick=()=>{if(mine)return;if(idx>0)load(idx-1);else if(step>0){setStep(step-1);load(list.length-1)}};
$('#newq').onclick=()=>{if(mine)return;if(idx<list.length-1)load(idx+1);else if(step<5)setStep(step+1);else $('#gen').click()};$('#song').onchange=e=>{e.target.blur();load(+e.target.value)};
$('#gen').onclick=()=>{list.push(generate(10000+Math.floor(Math.random()*900000),step,P().stage));load(list.length-1)};
// ---- 自作メロのノート操作（CSN020 と同じ）
let drag=null;const roll=$('#roll');
const rollAt=e=>{const r=roll.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;return {x,y,midi:view.hi-Math.floor(y/view.ph),beat:(x-KW)/view.bw}};
const hitAt=q=>my.notes.find(n=>n.midi===q.midi&&q.beat>=n.start&&q.beat<n.start+n.dur);
const onEdge=(n,q)=>(n.start+n.dur-q.beat)*view.bw<=Math.min(9,n.dur*view.bw/3);
roll.addEventListener('pointerdown',e=>{if(!mine||e.button)return;const q=rollAt(e);if(q.x<KW){tone(q.midi);return}if(q.beat<0||q.beat>=16||q.midi<60)return;e.preventDefault();
 const old=my.notes.map(n=>({...n}));let n=hitAt(q),kind=n?(onEdge(n,q)?'size':'move'):'new';
 if(!n){const at=Math.floor(q.beat*2)/2;n={midi:q.midi,start:at,dur:Math.min(len,16-at)};my.notes.push(n)}
 drag={n,kind,old,x:q.x,y:q.y,grab:q.beat-n.start,moved:false};roll.setPointerCapture(e.pointerId);if(kind==='new')tone(n.midi);draw()});
roll.addEventListener('pointermove',e=>{if(!mine)return;const q=rollAt(e);
 if(!drag){const n=q.x>=KW&&hitAt(q);roll.style.cursor=n?(onEdge(n,q)?'ew-resize':'grab'):'crosshair';return}
 if(!drag.moved&&Math.hypot(q.x-drag.x,q.y-drag.y)>4){drag.moved=true;stop()}if(!drag.moved)return;const n=drag.n,half=x=>Math.round(x*2)/2;
 if(drag.kind==='move'){n.start=Math.max(0,Math.min(16-n.dur,half(q.beat-drag.grab)));const m=Math.max(60,Math.min(81,q.midi));if(m!==n.midi){n.midi=m;tone(m)}}
 else n.dur=Math.max(.5,Math.min(16-n.start,drag.kind==='new'?Math.ceil(q.beat*2)/2-n.start:half(q.beat)-n.start));draw()});
roll.addEventListener('pointerup',()=>{if(!drag)return;const {n,kind,moved,old}=drag;drag=null;
 const commit=()=>{stop();if(!moved&&kind!=='new')my.notes.splice(my.notes.indexOf(n),1);else{const s=n.start,end=s+n.dur;my.notes=my.notes.filter(m=>m===n||m.start<s||m.start>=end);my.notes.forEach(m=>{if(m!==n&&m.start<s&&m.start+m.dur>s)m.dur=s-m.start});my.notes.sort((a,b)=>a.start-b.start)}saveMy();changed()};
 if(moved)commit();else pending={commit,undo:()=>{my.notes=old;draw()},timer:setTimeout(()=>{pending=null;commit()},300)}});
roll.addEventListener('pointercancel',()=>{if(!drag)return;my.notes=drag.old;drag=null;draw()});
bindCommon();setStep(0);
