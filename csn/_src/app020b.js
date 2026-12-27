// CSN020 の4〜7段：8小節の練習（bridge020b.js）と曲「明日からの花束」（song-bouquet.js）でのコード付けとリハモ
const CH=CSN020.CHORDS,NAMES=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const SECT=[['サビ 前半',24],['サビ 後半',32],['Aメロ',8],['Bメロ',16]];
const P3=['C','Dm','Em','F','G','Am'],P7=['Cmaj7','Dm7','Em7','Fmaj7','G7','Am7','Bm7(b5)'],P2=[...P3,...P7,'Fadd9','C/E','C/G','G/B'];
const GROUPS=[['3和音',P3],['四声（7th）',P7],['add9・分数',['Fadd9','C/E','C/G','G/B']],['リハモ',['E7','A7','D7','Fm','Gsus4']]];
const SONG=SECT.map(([name,b])=>{const bars=BOUQUET.bars.slice(b,b+8);return {name,bars,orig:bars.map(x=>x.c[0][0])}});
const P79=['Fadd9','C/E','C/G','G/B'];
const STEPS=[
 {id:'b0',no:4,name:'8小節',probs:BRIDGE[0],pal:P3,tags:['fit','bass','flow'],task:'長さが倍の8小節に、3和音を付けます。4小節ずつの「問い」と「答え」で考えます。',terms:[['8小節のまとまり','4小節目でいったん区切り、8小節目で終わる形が基本です']],hint:{how:'まず4小節目と8小節目を決めます。4小節目は G（続く感じ）か Am、8小節目は C（終わる感じ）が基本です。'}},
 {id:'b1',no:5,name:'7th',probs:BRIDGE[1],pal:[...P3,...P7],tags:['fit','bass','flow','color'],need:{n:4,test:c=>P7.includes(c),ok:'四声（7th）',ng:'四声（7th）を4小節以上使いましょう'},task:'四声（7th）で付けます。メロディーの長い音が「7度」になるコードを探します。',terms:[['四声（7th）','3和音に7度の音を足した4つの音（Fmaj7 は F・A・C・E）']],hint:{color:'長い音を7度にすると響きが豊かになります（ミ→Fmaj7、ファ→G7、レ→Em7、ソ→Am7、ド→Dm7、シ→Cmaj7）。'}},
 {id:'b2',no:6,name:'分数・add9',probs:BRIDGE[2],pal:[...P3,...P7,...P79],tags:['fit','bass','flow','color'],need:{n:2,test:c=>P79.includes(c),ok:'add9・分数コード',ng:'add9・分数コードを2小節以上使いましょう'},task:'分数コードでベースを階段のようにつなぎ、add9 で響きを足します。',terms:[['分数コード','下の音（ベース）を指定した形。G/B は G のコードでベースがシ'],['add9','3和音に9度（1オクターブ上の2度）を足した形（Fadd9 は F・A・C・G）']],hint:{color:'C→G/B→Am7→C/G のように、ベースが1音ずつ下がる形を作れます。'}},
 {id:0,no:7,sub:'3和音・四声',name:'明日花',probs:SONG,song:1,pal:[...P3,...P7],task:'メロディーに合うコードを、小節ごとに選びます。まず3和音、次に四声（7th）も試します。',terms:[['3和音','根音・3度・5度の3つの音のコード（C なら C・E・G）'],['四声（7th）','3和音に7度の音を足した4つの音（Cmaj7 は C・E・G・B、Am7 は A・C・E・G）']],tags:['fit','bass','flow']},
 {id:1,no:7,sub:'響きを足す',name:'明日花',probs:SONG,song:1,need:{n:2,test:c=>!P3.includes(c),ok:'7th・add9・分数コード',ng:'7th・add9・分数コードを2小節以上使いましょう'},pal:P2,task:'7th・add9・分数コードで、響きとベースの動きを足します。',terms:[['7th / add9','3和音に音を1つ足した形（G7 は G・B・D・F、Fadd9 は F・A・C・G）'],['分数コード','下の音（ベース）を指定した形。C/G は C のコードでベースが G']],tags:['fit','bass','flow','color']},
 {id:2,no:7,sub:'リハモ',name:'明日花',probs:SONG,song:1,reharm:1,pal:[...P2,'E7','A7','D7','Fm','Gsus4'],task:'原曲のコードを2小節以上替えて、別の響きにします（リハモ）。メロディーは変えません。',terms:[['リハモ','メロディーはそのまま、コードを付け替えること'],['セカンダリードミナント','次のコードへ強く向かう7th（Am の前の E7 など）'],['モーダルインターチェンジ','同じ C のマイナーから持ってくるコード（Fm）']],tags:['fit','bass','flow','reharm']}];
const HINT={how:'まず、各小節の1拍目と3拍目、そして長い音を見ます。その音が入っているコードから試します。',
 fit:'長い音がコードの音（か 7th・9th・6th）なら合います。コードの音の半音上が長く鳴ると濁ります（C の上の F など）。',
 bass:'ベース（紫の音）が隣の音へ動くか、同じ音にとどまると滑らかです。分数コード（C/G・G/B・C/E）で作れます。',
 flow:'E7 は Am、A7 は Dm、D7 は G、Fm は C へ進むと解決します。同じコードを3小節続けないようにします。始まりは C でなくても大丈夫です（F や Am から始まる曲も多い）。',
 color:'2小節以上で、7th・add9・分数コードを使います。',
 reharm:'2小節以上を原曲と違うコードにします。メロディーの長い音が入る別のコードを探します（Am7 の小節を Fmaj7 にする、など）。'};
const PROB=()=>STEPS[step].probs[si],BAR=i=>PROB().bars[i],ORIG=i=>PROB().orig[i];
const root=c=>NAMES.indexOf(c.match(/^[A-G][#b]?/)[0]);
const bass=c=>c.includes('/')?CH[c][0]:root(c);
let step=0,si=0,ans=[],playingRef=null;
const n_=()=>8,pc=m=>((m%12)+12)%12;
const mel=i=>BAR(i).m.map(([midi,start,dur])=>({midi,start,dur,hand:'M'}));
// 右手は前のコードに近い転回形を選び、メロディーより下（D3〜G4）に置く
function upperOf(pcs,prev){let best=null,bc=1e9;const u=[...new Set(pcs)].sort((x,y)=>x-y);
 for(let k=0;k<u.length;k++)for(const base of [48,60]){const v=[];let last=base-1;for(let j=0;j<u.length;j++){let m=base+u[(k+j)%u.length];while(m<=last)m+=12;v.push(m);last=m}
  if(v[0]<50||v[v.length-1]>67)continue;const mean=v.reduce((x,y)=>x+y,0)/v.length;
  const cost=Math.abs(mean-57)*.6+(prev?v.reduce((x,m)=>x+Math.min(...prev.map(p=>Math.abs(p-m))),0):0);if(cost<bc){bc=cost;best=v}}
 return best||u.map(p=>48+p);}
function voiceSeq(list){let prev=null;return list.map(c=>{if(!c)return [];const up=upperOf(c.includes('/')?CH[c.split('/')[0]]:CH[c],prev);prev=up;
 return [{midi:36+bass(c),start:0,dur:4,hand:'L'},...up.map(midi=>({midi,start:0,dur:4,hand:'R'}))]});}
const barNotes=(i,list)=>voiceSeq(list)[i]||[];
// ---- 判定（★1〜5。正解は1つではない）
const key=m=>m.start%2===0||m.dur>=1.5;
function noteKind(c,midi){const r=root(c),up=c.includes('/')?CH[c.split('/')[0]]:CH[c],p=pc(midi);
 if(up.includes(p)||bass(c)===p)return 'chord';
 if(up.some(q=>(p-q+12)%12===1))return 'clash';
 const iv=(p-r+12)%12;return [2,9,10,11,5].includes(iv)?'tension':'out';}
function fitBar(i,c){let sum=0,got=0,clash=0;for(const m of BAR(i).m.map(([midi,start,dur])=>({midi,start,dur}))){if(!key(m))continue;const k=noteKind(c,m.midi);sum+=m.dur;got+=m.dur*(k==='chord'?1:k==='tension'?.75:0);if(k==='clash'&&m.dur>=1)clash++}
 return {r:sum?got/sum:1,clash};}
const RESOLVE={E7:['Am','Am7'],A7:['Dm','Dm7'],D7:['G','G7','Gsus4','G/B'],Fm:['C','Cmaj7','C/E','C/G'],Gsus4:['G','G7','C','Cmaj7']};
function judge(list){
 const out=[],add=(tag,title,star,text)=>out.push({tag,title,star,grade:star===5?'o':star>=3?'d':'m',text});
 if(list.some(c=>!c)){return [{tag:'fit',title:'NOTES FIT',star:1,grade:'m',text:`${list.map((c,i)=>c?0:i+1).filter(Boolean).join('・')}小節のコードをまだ選んでいません`}]}
 const f=list.map((c,i)=>fitBar(i,c)),avg=f.reduce((a,x)=>a+x.r,0)/8,cl=f.map((x,i)=>x.clash?i+1:0).filter(Boolean),weak=f.map((x,i)=>x.r<.6?i+1:0).filter(Boolean);
 let s=avg>=.85?5:avg>=.75?4:avg>=.62?3:avg>=.45?2:1;s=Math.max(1,s-cl.length);
 add('fit','NOTES FIT',s,cl.length?`${cl.join('・')}小節：長い音が半音でぶつかります`:weak.length?`${weak.join('・')}小節：長い音がコードに入っていません`:'メロディーとコードが合っています');
 let jump=0;for(let i=1;i<8;i++){const d=(bass(list[i])-bass(list[i-1])+12)%12;if(d===6)jump++;if(d===4||d===8)jump+=.5}
 add('bass','BASS LINE',Math.max(1,Math.round(5-jump)),jump>=1?'ベースの大きな跳び（3度・増4度）が多めです':'ベースが無理なく動いています');
 const un=list.map((c,i)=>RESOLVE[c]&&i<7&&!RESOLVE[c].includes(list[i+1])?i+1:0).filter(Boolean);let run=1,long=0;for(let i=1;i<8;i++){run=list[i]===list[i-1]?run+1:1;if(run===3)long++}
 add('flow','FLOW',Math.max(1,5-un.length*2-long),un.length?`${un.join('・')}小節：次の小節で解決していません`:long?'同じコードが3小節以上続きます':'流れが自然です');
 const need=STEPS[step].need;if(need){const n=list.filter(need.test).length;add('color','COLOR',n>=need.n?5:n?3:1,n>=need.n?`${need.ok}が${n}小節で使えています`:need.ng)}
 if(STEPS[step].reharm){const n=list.filter((c,i)=>c!==ORIG(i)).length;add('reharm','REHARM',n>=2?5:n?3:1,n>=2?`原曲と違うコードが${n}小節あります`:'原曲と違うコードを2小節以上にしましょう')}
 return out;
}
const total=r=>Math.round(r.reduce((a,x)=>a+x.star,0)/r.length*20);
// ---- お手本（別解）：定番の進行を手で組んだもの。EX[STEP][区間] = [名前, コード, ひとこと]
const L=s=>s.split(' ');
const NEAR='原曲の IV→V→vi→I の流れのまま',SUB='F（サブドミナント）で始め、V→iii→vi とつなぐ王道進行',REL='平行調の主和音 Am から始める、少し切ない流れ';
const EXDATA=[[[['原曲に近い例','Fmaj7 G7 Am7 C Fmaj7 G7 Am7 C',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Em7 Am7 Dm7 G7 C C',SUB],['平行調（Am）始まりの例','Am7 Fmaj7 C G Am7 Fmaj7 Am7 C',REL]],[['原曲に近い例','Fmaj7 G7 Am7 C Fmaj7 G7 Am7 C',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Em7 Am7 Dm7 G7 Am7 C',SUB],['平行調（Am）始まりの例','Am7 Fmaj7 C G Fmaj7 G7 Am7 C',REL]],[['原曲に近い例','Fmaj7 G7 Am7 C Fmaj7 G7 Am7 C',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Am7 C Dm7 G7 Am7 C',SUB],['平行調（Am）始まりの例','Am7 G Am7 C F G7 Am7 C',REL]],[['原曲に近い例','Fmaj7 G7 Am7 C Fmaj7 G7 Am7 C',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Em7 Am7 Dm7 G7 Am7 C',SUB],['平行調（Am）始まりの例','Am7 G Am7 C Fmaj7 G7 Am7 C',REL]]],[[['原曲に近い例','Fmaj7 G7 Am7 C/G Fmaj7 G7 Am7 C/G',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Em7 Am7 Fadd9 G/B C C/G',SUB],['平行調（Am）始まりの例','Am7 Fadd9 C/G G/B Am7 Fadd9 Am7 C/G',REL]],[['原曲に近い例','Fmaj7 G7 Am7 C/G Fmaj7 G7 Am7 C/G',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Em7 Am7 Dm7 G7 Am7 C',SUB],['平行調（Am）始まりの例','Am7 Fadd9 C/G G/B Fadd9 G7 Am7 C/G',REL]],[['原曲に近い例','Fadd9 G7 Am7 C/G Fmaj7 G7 Am7 C',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Am7 C/G Dm7 G7 Am7 C',SUB],['平行調（Am）始まりの例','Am7 G/B Am7 C/G Fadd9 G7 Am7 C/G',REL]],[['原曲に近い例','Fmaj7 G7 Am7 C/G Fmaj7 G7 Am7 C/G',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Em7 Am7 Dm7 G7 Am7 C/G',SUB],['平行調（Am）始まりの例','Am7 G/B Am7 C/G Fadd9 G7 Am7 C/G',REL]]],[[['原曲に近い例（2小節だけ変更）','Fadd9 G7 Am7 C/G Fadd9 G7 Em7 Am7',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Em7 Am7 Dm7 G7 C C',SUB],['平行調（Am）始まりの例','Am7 Fmaj7 C G7 Am7 Fmaj7 Am7 C',REL]],[['原曲に近い例（2小節だけ変更）','Fadd9 G7 Am7 C/G Dm7 G7 Am7 C',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Em7 Am7 Fmaj7 Fm C C',SUB],['平行調（Am）始まりの例','Am7 Fmaj7 C G7 Fmaj7 G7 Am7 C',REL]],[['原曲に近い例（2小節だけ変更）','Fadd9 G7 Am7 C/G Dm7 G7 Am7 C',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Am7 C Dm7 G7 Am7 C',SUB],['平行調（Am）始まりの例','Am7 G Am7 C Fmaj7 G7 Am7 C',REL]],[['原曲に近い例（2小節だけ変更）','Fadd9 G7 Em7 Am7 Fadd9 G7 Am7 C/G',NEAR],['サブドミナント始まりの例','Fmaj7 G7 Em7 Am7 Dm7 G7 Am7 C',SUB],['平行調（Am）始まりの例','Am7 G Am7 C Fmaj7 G7 Am7 C',REL]]]];
const EX=[[],[],[]];
EXDATA.forEach((st,n)=>st.forEach((sec,k)=>{EX[n][k]=sec.map(([name,ch,why])=>[name,L(ch),why])}));
const variants=()=>{const S=STEPS[step],p=PROB();return S.song?[...(S.id>0?[['原曲のコード',p.orig,'']]:[]),...EX[S.id][si]]:[['基本の例',p.orig,'いちばん素直な付け方'],['別の付け方の例',p.alt,'同じメロディーでも別の答えがあります']]};
// お手本の行はピアノ伴奏アプリ（CSN045）と同じ：種類を選ぶ → 聴く／止める → 重ねて表示
let vk=0,showRef=false;
const WHY0='この曲の実際のコードです';
function refButtons(){const v=VC[vk],why=v[2]||WHY0;
 $('#demo').innerHTML=`<span class="lbl">お手本</span><select id="vsel" aria-label="お手本の種類">${VC.map(([n],k)=>`<option value="${k}" ${k===vk?'selected':''}>${n}</option>`).join('')}</select><button id="refplay">${playingRef===vk?'■ 止める':'▶ 聴く'}</button><button id="refshow" class="${showRef?'sel':''}" aria-pressed="${showRef}">重ねて表示</button><button id="full"></button>
 <div id="vdesc">${v[1].join(' | ')}<br>${why}。このアプリの判定では <b>${total(judge(v[1]))}点</b><br><b>正解は1つではありません。</b>お手本が正解とは限らず、お手本と違っても判定が★5なら立派な正解です。</div>`;
 $('#vsel').onchange=e=>{e.target.blur();stop();refOff();vk=+e.target.value;refButtons();render()};
 $('#refplay').onclick=()=>playRef(vk);
 $('#refshow').onclick=()=>{showRef=!showRef;refButtons();render()};
 $('#full').onclick=playFull;fullButton();}
let refTimer=0;
function refOff(){clearTimeout(refTimer);if(playingRef!==null){playingRef=null;refButtons()}}
async function playRef(k){const was=playingRef===k;stop();refOff();if(was)return;await ready();stop();playingRef=k;refButtons();
 const l=VC[k][1],g=ac.createGain();g.connect(ac.destination);bus=g;const t=ac.currentTime+.1;
 const vs=voiceSeq(l);l.forEach((c,i)=>{const acc=vs[i];acc.forEach(x=>note(ac,g,t+i*4*SPB,3.7*SPB,x.midi,Math.min(.05,.2/acc.length)));mel(i).forEach(x=>note(ac,g,t+(i*4+x.start)*SPB,x.dur*SPB*.92,x.midi,MEL))});
 refTimer=setTimeout(()=>{if(playingRef===k){stop();refOff()}},(32*SPB+.6)*1000);
 $('#alt').textContent=`お手本「${VC[k][0]}」を鳴らしています。自分の版は PLAY で聴いて比べましょう`;}
// ---- 通しで聴く（自分の版）と、原曲との小節ごとの聴き比べ
const ORDER=[2,3,0,1];
const saved=k=>{try{const a=JSON.parse(localStorage.getItem(`csn020-bouquet-${STEPS[step].id}-${k}`));return Array.isArray(a)&&a.length===8&&a.every(Boolean)?a:null}catch(e){return null}};
function fullButton(){if(!STEPS[step].song){const e=$('#full');if(e)e.hidden=true;return}const n=SECT.filter((_,k)=>saved(k)).length,b=$('#full');if(!b)return;b.disabled=n<4;b.textContent=playingRef==='full'?'■ 止める':n<4?`通しで聴く（完成 ${n}/4）`:'▶ 自分の版を通しで聴く';}
async function playSeq(key,items,label){const was=playingRef===key;stop();refOff();if(was)return;await ready();stop();playingRef=key;refButtons();
 const g=ac.createGain();g.connect(ac.destination);bus=g;const t=ac.currentTime+.1;
 const vs=voiceSeq(items.map(x=>x[0]));items.forEach(([c,b],i)=>{const acc=vs[i];acc.forEach(x=>note(ac,g,t+i*4*SPB,3.7*SPB,x.midi,Math.min(.05,.2/acc.length)));b.m.map(([midi,start,dur])=>({midi,start,dur})).forEach(x=>note(ac,g,t+(i*4+x.start)*SPB,x.dur*SPB*.92,x.midi,MEL))});
 refTimer=setTimeout(()=>{if(playingRef===key){stop();refOff()}},(items.length*4*SPB+.6)*1000);$('#alt').textContent=label;}
const playFull=()=>playSeq('full',ORDER.flatMap(k=>saved(k).map((c,i)=>[c,SONG[k].bars[i]])),'Aメロ → Bメロ → サビ の順に、選んだコードで鳴らします');
function compare(){const R=STEPS[step].song?'原曲':'基本の例',d=ans.map((c,i)=>[c,ORIG(i),i]).filter(([c,o])=>c&&c!==o);if(!d.length)return;
 $('#res').insertAdjacentHTML('beforeend',`<div style="grid-column:1/-1;width:100%;flex-basis:100%;margin-top:10px"><div style="font-size:12px;color:var(--sub);margin-bottom:6px">${R}と違う小節を聴き比べ（あなた → ${R}）。違うこと自体は間違いではありません。</div><div style="display:flex;flex-wrap:wrap;gap:4px">${d.map(([c,o,i])=>`<button data-cmp="${i}" style="text-transform:none">${i+1}小節 ${c} → ${o}</button>`).join('')}</div></div>`);
 document.querySelectorAll('[data-cmp]').forEach(e=>e.onclick=()=>{const i=+e.dataset.cmp;playSeq('cmp'+i,[[ans[i],BAR(i)],[ORIG(i),BAR(i)]],`${i+1}小節：${ans[i]} のあとに ${ORIG(i)}`)});}
// ---- 画面
const store=()=>{try{localStorage.setItem(`csn020-bouquet-${STEPS[step].id}-${si}`,JSON.stringify(ans))}catch(e){}fullButton()};
function render(){
 $('#bars').style.gridTemplateColumns='repeat(8,minmax(0,1fr))';
 $('#bars').innerHTML=ans.map((c,i)=>`<div class="bar"><span class="n">${i+1}</span><select data-c="${i}" aria-label="${i+1}小節のコード"><option value="">—</option>${GROUPS.map(([g,l])=>{const o=l.filter(x=>STEPS[step].pal.includes(x));return o.length?`<optgroup label="${g}">${o.map(x=>`<option ${x===c?'selected':''}>${x}</option>`).join('')}</optgroup>`:''}).join('')}</select>${showRef&&VC?`<div class="refc">お手本 ${VC[vk][1][i]}</div>`:''}</div>`).join('');
 document.querySelectorAll('[data-c]').forEach(e=>e.onchange=()=>{stop();refOff();ans[+e.dataset.c]=e.value;e.blur();store();dirty()});
 draw();
}
function dirty(){clearRes(STEPS[step].tags.length);render();record()}
function load(i){stop();refOff();histReset();si=(i+STEPS[step].probs.length)%STEPS[step].probs.length;VC=null;
 try{ans=JSON.parse(localStorage.getItem(`csn020-bouquet-${STEPS[step].id}-${si}`))}catch(e){ans=null}if(!Array.isArray(ans)||ans.length!==8)ans=Array(8).fill('');
 const S=STEPS[step],link=(n,t)=>`<a href="../#step=${n-1}" style="display:inline-flex;align-items:center;color:var(--text);text-decoration:none;font-size:12px;padding:0 10px">${n} ${t}</a>`,
 btn=(k,label,on)=>`<button data-s="${k}" class="${on?'sel':''}">${label}</button>`;
 $('#steps').innerHTML=link(1,'基本')+link(2,'歌メロ')+link(3,'MIX')+[0,1,2].map(k=>btn(k,`${STEPS[k].no} ${STEPS[k].name}`,k===step)).join('')+btn(3,'7 明日花',step>=3)+(step>=3?'<span style="align-self:center;color:var(--sub);padding:0 4px">›</span>'+[3,4,5].map(k=>btn(k,STEPS[k].sub,k===step)).join(''):'');
 document.querySelectorAll('#steps button').forEach(b=>b.onclick=()=>{step=+b.dataset.s;load(0)});
 $('#song').innerHTML=S.probs.map((p,k)=>`<option value="${k}" ${k===si?'selected':''}>${p.name}（8小節）</option>`).join('');$('#qno').textContent=`${si+1} / ${S.probs.length}`;
 $('#task').textContent=`STEP ${S.no}${S.song?'-'+(step-2):''}｜${S.task}（${S.song?`明日からの花束・${PROB().name}、C に移調`:`練習メロディー「${PROB().name}」、C`}）`;terms([...S.terms,['答えは複数','正解は1つではありません。お手本も一例で、もっと良い答えもあります']]);
 const H={how:S.hint?.how||HINT.how};S.tags.forEach(t=>H[t]=S.hint?.[t]||HINT[t]);setHints(H);document.querySelector('#hints .hint').classList.add('on');$('#alt').textContent='';
 VC=variants();vk=0;refButtons();dirty();}
const UI={get:()=>ans,set:v=>{ans=v;store();clearRes(STEPS[step].tags.length);render()},bars:n_,range:()=>[36,76],notes:i=>[...barNotes(i,ans),...mel(i)],view:i=>[...(showRef&&VC?barNotes(i,VC[vk][1]).map(x=>({...x,hand:'G'})):[]),...UI.notes(i)],dot:m=>[0,2,4,5,7,9,11].includes(pc(m))};
$('#ed').innerHTML='<div class="seg" id="demo"></div>';
$('#check').onclick=()=>{stop();refOff();const r=judge(ans),t=total(r);showRes(r.map(x=>({tag:x.tag,title:`${x.title} ${'★'.repeat(x.star)}${'☆'.repeat(5-x.star)}`,grade:x.grade,text:x.text})),['fit','flow']);
 $('#res').insertAdjacentHTML('afterbegin',`<div style="grid-column:1/-1;width:100%;flex-basis:100%;font-weight:700">${t}点　<span style="font-weight:400;color:var(--sub);font-size:12px">正解は複数あります。点は目安なので、耳で良いと思えばそれも正解です。</span></div>`);compare()};
let rv=0;
$('#reveal').onclick=()=>{stop();refOff();const list=variants().filter(v=>v[0]!=='原曲のコード'),e=list[rv++%list.length];ans=e[1].slice();store();render();record();$('#check').click();$('#alt').textContent=`${e[0]}：${e[2]}。もう一度押すと別の例になります。お手本が唯一の正解ではありません。`};
$('#prev').onclick=()=>{if(si>0)load(si-1);else if(step>0){step--;load(STEPS[step].probs.length-1)}else location.href='../#step=2'};
$('#newq').onclick=()=>{if(si<STEPS[step].probs.length-1)load(si+1);else if(step<STEPS.length-1){step++;load(0)}else load(0)};
$('#song').onchange=e=>{e.target.blur();load(+e.target.value)};
$('#gen').style.display='none';
// お手本の再生中に PLAY を押しても、重ねて鳴らさない
$('#play').addEventListener('click',()=>{if(playingRef!==null){stop();refOff()}},true);
const hs=location.hash.match(/s=([0-3])/);if(hs)step=+hs[1];
bindCommon();load(0);
