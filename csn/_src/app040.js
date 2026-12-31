const J=CSN020,C=J.CHORDS,SOLO=APP==='CSN050';
const NAMES=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
let off=0; // 読み込んだ曲は C／Am に移して持ち、表示と音を off 半音ずらす
const name=c=>NAMES[(NAMES.indexOf(c.replace('m',''))+off+12)%12]+(c.endsWith('m')?'m':'');
const TRI=['C','Dm','Em','E','F','G','Am'];
// ---- 曲
const fit=p=>{const s=J.allOk(p,TRI,1,1)[0];return s||p.bars.map(b=>[...TRI].sort((x,y)=>J.judgeBar(b,x).miss-J.judgeBar(b,y).miss)[0])};
// ---- 選択肢
const PAT={block:'全音符',beat:'4分刻み',off:'裏打ち',arp:'8分分散'};
const LH={root:'根音',fifth:'根音+5度',oct:'オクターブ',third:'根音+3度',broken:'分散1-5-10',alb:'アルベルティ'};
const pcs=c=>C[c].slice(0,3).map(x=>(x+off+12)%12);
const at=(pc,lo)=>lo+((pc-lo)%12+12)%12;
// 右手の和音：inv番目の構成音を一番下にして、base 以上に積む
function voicing(c,inv,base){const p=pcs(c);let m=at(p[inv%3],base);const out=[m];for(let k=1;k<3;k++){m=at(p[(inv+k)%3],m+1);out.push(m)}return out}
const low=()=>st.reg===0?36:43;
// 1小節ぶんの伴奏の音 {midi,start,dur,hand}
function barNotes(i){
 const c=song.chords[i],p=pcs(c),r=at(p[0],low()),third=at(p[1],r+1),fifth=at(p[2],r+1),out=[];
 const add=(midi,start,dur,hand='L')=>out.push({midi,start,dur,hand});
 if(!SOLO){
  const v=voicing(c,st.inv[i],st.rh===0?48:55),all=(s,d)=>v.forEach(m=>add(m,s,d,'R'));
  if(st.pat==='block'){add(r,0,4);all(0,4)}
  if(st.pat==='beat'){add(r,0,2);add(r,2,2);for(let b=0;b<4;b++)all(b,.9)}
  if(st.pat==='off'){add(r,0,1);add(fifth,2,1);all(1,.6);all(3,.6)}
  if(st.pat==='arp'){add(r,0,4);[0,1,2,1,0,1,2,1].forEach((k,q)=>add(v[k],q*.5,.5,'R'))}
 }else{
  const t=st.lh[i];
  if(t==='root')add(r,0,4);
  if(t==='fifth'){add(r,0,4);add(fifth,0,4)}
  if(t==='oct'){add(r,0,4);add(r+12,0,4)}
  if(t==='third'){add(r,0,4);add(third,0,4)}
  if(t==='broken')[r,fifth,third+12,fifth].forEach((m,k)=>add(m,k,1));
  if(t==='alb')[r,fifth,third,fifth,r,fifth,third,fifth].forEach((m,k)=>add(m,k*.5,.5));
  // 右手の厚み：1拍目・3拍目の旋律の下（1オクターブ以内）にコードの音を足す
  if(st.fill[i])song.bars[i].forEach(n=>{if(!(n.start===0||n.start===2||n.dur>1.5))return;const top=n.midi+off;let k=0;for(let m=top-3;m>=top-11&&k<st.fill[i];m--)if(p.includes(m%12)){add(m,n.start,n.dur,'R');k++}});
 }
 return out;
}
const mel=i=>song.bars[i].map(n=>({midi:n.midi+off,start:n.start,dur:n.dur,hand:'M'}));
// ---- 判定（決定的なルール。耳で聴いた好みは別に残る）
const density=()=>song.bars.flat().length/n_();
function move(a,b){return a.reduce((s,m,k)=>s+Math.abs(m-b[k]),0)}
const melMin=i=>Math.min(999,...mel(i).filter(m=>m.start===0||m.start===2||m.dur>1.5).map(m=>m.midi));
function bestInv(){ // 旋律と重ならない範囲で、移動量が最小の転回（全小節）
 const base=st.rh===0?48:55,pen=(i,x)=>Math.max(...x)>melMin(i)?1000:0;
 let dp=[0,1,2].map(v=>({cost:pen(0,voicing(song.chords[0],v,base)),path:[v]}));
 for(let i=1;i<n_();i++)dp=[0,1,2].map(v=>{const x=voicing(song.chords[i],v,base);return dp.map(d=>({cost:d.cost+pen(i,x)+move(voicing(song.chords[i-1],d.path[i-1],base),x),path:[...d.path,v]})).sort((a,b)=>a.cost-b.cost)[0]});
 const b=dp.sort((a,b)=>a.cost-b.cost)[0];return {cost:b.cost%1000,path:b.path};
}
const mud=notes=>notes.some(a=>notes.some(b=>a.start<b.start+b.dur&&b.start<a.start+a.dur&&a.midi<48&&b.midi>a.midi&&b.midi-a.midi<5));
const bars_=f=>Array.from({length:n_()},(_,i)=>i).filter(f).map(i=>i+1);
function judge(){
 const out=[];const add=(tag,title,grade,text)=>out.push({tag,title,grade,text});
 const muddy=bars_(i=>mud(barNotes(i)));
 if(!SOLO){
  const base=st.rh===0?48:55;let cost=0;for(let i=1;i<n_();i++)cost+=move(voicing(song.chords[i-1],st.inv[i-1],base),voicing(song.chords[i],st.inv[i],base));
  const min=bestInv().cost;
  add('lead','VOICE LEADING',cost<=min*1.25+2?'o':cost<=min*1.8+4?'d':'m',`右手の移動は合計 ${cost} 半音（最小 ${min}）`);
  const cross=bars_(i=>{const top=Math.max(...barNotes(i).filter(x=>x.hand==='R').map(x=>x.midi));return mel(i).some(m=>(m.start===0||m.start===2||m.dur>1.5)&&m.midi<top)});
  add('space','MELODY SPACE',cross.length===0?'o':cross.length<=n_()/4?'d':'m',cross.length?`${cross.join('・')}小節：右手の和音が旋律より上に出る`:'旋律が一番上で聞こえます');
  add('low','LOW END',muddy.length?'m':'o',muddy.length?`${muddy.join('・')}小節：C3より下で音の間隔が狭い`:'低音は濁りません');
  const d=density(),busy=d>=4&&(st.pat==='arp'||st.pat==='beat'),thin=d<3&&st.pat==='block';
  add('dense','DENSITY',busy||thin?'d':'o',busy?'旋律が細かいので、伴奏は少なめが合います':thin?'旋律が少ないので、伴奏に動きが欲しいところです':'旋律と伴奏の動きの量が合っています');
 }else{
  add('low','LOW END',muddy.length?'m':'o',muddy.length?`${muddy.join('・')}小節：C3より下で音の間隔が狭い`:'低音は濁りません');
  const hit=bars_(i=>{const ns=[...barNotes(i),...mel(i)],r=ns.filter(x=>x.hand!=='L'),l=ns.filter(x=>x.hand==='L');return l.some(a=>r.some(b=>a.start<b.start+b.dur&&b.start<a.start+a.dur&&a.midi>=b.midi))});
  add('hands','HANDS',hit.length?'m':'o',hit.length?`${hit.join('・')}小節：左手と右手の音域がぶつかる`:'左手と右手は分かれています');
  const thick=st.fill.filter(x=>x===2).length/n_(),none=st.fill.every(x=>!x);
  add('fill','MELODY',thick>.7||none?'d':'o',thick>.7?'ほとんどの小節が厚く、旋律が埋もれがちです':none?'右手が単音だけです。節目の小節に音を足してみましょう':'厚みに差があり、旋律が聞こえます');
  const same=new Set(st.lh).size===1,d=density(),busy=d>=4&&st.lh.filter(x=>x==='alb').length>n_()/2;
  add('dense','LEFT HAND',busy?'d':same&&n_()>=8?'d':'o',busy?'旋律が細かい曲で、左手も細かくなっています':same&&n_()>=8?'8小節すべて同じ形です。後半で変化をつけましょう':'左手の動きが曲に合っています');
 }
 return out;
}
const HINTS=SOLO?{low:'C3より下では、3度のような狭い間隔は濁ります。根音だけ・5度・オクターブにするか、左手の音域を上げます。',hands:'左手の上の音が右手の下の音より高くならないようにします。左手を低い音域にするか、形を変えます。',fill:'右手は旋律が一番上。下に足す音は節目（始まり・盛り上がり・終わり）を中心にします。0・1・2音を小節ごとに使い分けます。',dense:'旋律が細かいときは左手を伸ばし、旋律が長い音のときは分散で動かします。8小節なら後半で形を変えます。'}
:{lead:'共通する音は同じ高さに残し、ほかの音は一番近い音へ動かします。転回形（基本・1転・2転）を小節ごとに選びます。',space:'右手の和音は旋律より下に置きます。重なるときは右手の音域を「低」にするか、転回形を変えます。',low:'C3より下は根音だけにします。狭い間隔の和音を低く置くと濁ります。',dense:'旋律が忙しいときは全音符か裏打ち、旋律がゆったりのときは刻みや分散で動きを足します。'};
// ---- STEP（使える選択肢と判定する項目を少しずつ増やす）
const ALLPAT=Object.keys(PAT),ALLLH=Object.keys(LH);
const STEPS=SOLO?[
 {name:'1 左手の3つの形',lh:['root','fifth','oct'],tags:['use','low','hands'],use:()=>[new Set(st.lh).size>=2,'左手の形を2種類以上使いましょう'],hint:'小節ごとに形を変えます。始まりと終わりは厚め（オクターブ）、間は軽めにすると流れが出ます。',book:['b4'],task:'左手を「根音・根音+5度・オクターブ」から選びます。濁らず、右手とぶつからない形にします。',demo:[['根音だけ',{lh:'root'}],['根音+5度',{lh:'fifth'}]]},
 {name:'2 左手の動き',lh:ALLLH,tags:['use','low','hands','dense'],use:()=>[st.lh.some(x=>x==='broken'||x==='alb'),'分散かアルベルティを1小節以上使いましょう'],hint:'旋律が伸びている小節に、分散1-5-10かアルベルティを入れます。',book:['b4','s4'],task:'左手に分散の形を足します。旋律の細かさに合わせて動きを選びます。',demo:[['オクターブ',{lh:'oct'}],['分散1-5-10',{lh:'broken'}]]},
 {name:'3 右手の厚み',lh:['root','fifth','oct'],fill:true,tags:['fill','hands','low'],book:['b4','s4'],task:'旋律の下に足す音の数（0・1・2）を小節ごとに選びます。',demo:[['単音',{fill:0}],['2音を足す',{fill:2}]]},
 {name:'4 両手を合わせる',lh:ALLLH,fill:true,tags:['fill','hands','low','dense'],book:['s4'],task:'左手の形と右手の厚みを合わせて、ソロにします。',demo:[['8分のアルベルティ',{lh:'alb'}],['分散1-5-10',{lh:'broken'}]]},
 {name:'5 総合（8小節）',lh:ALLLH,fill:true,tags:['use','fill','hands','low','dense'],use:()=>[String([st.lh.slice(0,4),st.fill.slice(0,4)])!==String([st.lh.slice(4),st.fill.slice(4)]),'前半と後半で形か厚みを変えましょう'],hint:'後半の4小節で左手の形か右手の厚みを変えると、展開になります。',book:['l8'],midi:true,task:'8小節のソロです。後半で左手の形や厚みを変えて、展開を作ります。',demo:null}]
:[
 {name:'1 転回形',pats:['block'],tags:['lead','space','low'],book:['b4'],task:'全音符の和音で、小節ごとの転回形（基本・1転・2転）を選び、なめらかにつなぎます。',demo:[['基本形だけ',{inv:[0,0,0,0]}],['近い音へつなぐ',{inv:'best'}]]},
 {name:'2 右手の音域',pats:['block'],rh:true,tags:['lead','space','low'],book:['b4','s4'],task:'右手の音域と転回形を選び、旋律がいちばん上で聞こえるようにします。',demo:[['右手 低',{rh:0,inv:'best'}],['右手 中',{rh:1,inv:'best'}]]},
 {name:'3 全音符と裏打ち',pats:['block','off'],rh:true,tags:['lead','space','low','dense'],book:['b4','s4'],task:'全音符と裏打ちを、旋律の細かさで使い分けます。',demo:[['全音符',{pat:'block',inv:'best'}],['裏打ち',{pat:'off',inv:'best'}]]},
 {name:'4 刻みと分散',pats:ALLPAT,rh:true,tags:['lead','space','low','dense'],book:['s4'],task:'4分刻みと8分分散も使って、曲に合う動きを選びます。',demo:[['4分刻み',{pat:'beat',inv:'best'}],['8分分散',{pat:'arp',inv:'best'}]]},
 {name:'5 総合（8小節）',pats:ALLPAT,rh:true,reg:true,tags:['lead','space','low','dense'],book:['l8'],midi:true,task:'8小節の伴奏を作ります。音域とパターンをすべて使えます。',demo:null}];
const TERMS=SOLO?[
 [['根音','コードのいちばん元になる1音（C コードなら C）'],['5度','根音から数えて5番目の音（C なら G）'],['オクターブ','同じ名前の、8つ上の音']],
 [['分散','和音の音を同時ではなく順に弾く形'],['分散1-5-10','根音・5度・1オクターブ上の3度を順に弾く'],['アルベルティ','下・上・中・上と8分音符で刻む形']],
 [['厚み','同時に鳴らす音の数。旋律の下にコードの音を0〜2個足す']],
 [['左手の形','左手で弾く音の組み合わせと動き'],['右手の厚み','旋律の下に足すコードの音の数']],
 [['展開','前半と後半で弾き方を変えて、先へ進む感じを作ること']]]
:[
 [['全音符','1小節伸ばす音'],['転回形','和音のいちばん下の音を入れ替えた形（基本・1転・2転）']],
 [['音域','弾く高さの範囲'],['旋律','メロディー']],
 [['裏打ち','2拍目と4拍目に和音を弾く形']],
 [['4分刻み','1拍ごとに和音を弾く形'],['8分分散','和音の音を8分音符で1つずつ弾く形']],
 [['音域','弾く高さの範囲'],['パターン','伴奏のくり返しの形']]];
const KIND={b4:p=>p.type!=='歌メロ'&&p.bars.length===4,s4:p=>p.type==='歌メロ'&&p.bars.length===4,l8:p=>p.bars.length===8};
const toSong=p=>({...p,chords:p.answer&&p.answer.length?p.answer.slice():fit(p),off:0,label:`${p.mode==='C'?'C':'Am'} ${p.type==='歌メロ'?'歌メロ':'基本'} ${p.bars.length}小節`});
let step=0,si=0,list=[],song,st,asked=null;
const P=()=>STEPS[step];
const n_=()=>song.bars.length;
const fresh=()=>({pat:'block',rh:1,reg:0,inv:Array(n_()).fill(0),fill:Array(n_()).fill(0),lh:Array(n_()).fill('root')});
const results=()=>{const r=judge();if(P().use){const [ok,t]=P().use();r.unshift({tag:'use',title:'VARIATION',grade:ok?'o':'m',text:ok?'形の変化がついています':t})}return r.filter(x=>P().tags.includes(x.tag))};
const score=()=>results().reduce((a,x)=>a+(x.grade==='o'?0:x.grade==='d'?1:2),0);
// 解答例：このSTEPの選択肢の中で、全項目○になる組み合わせを乱数で探す
function solve(){
 const S=P(),n=n_(),R=a=>a[Math.floor(Math.random()*a.length)],vars=[];
 if(!SOLO){if(S.pats.length>1)vars.push(()=>st.pat=R(S.pats));if(S.rh)vars.push(()=>st.rh=R([0,1]));if(S.reg)vars.push(()=>st.reg=R([0,1]));for(let i=0;i<n;i++)vars.push(()=>st.inv[i]=R([0,1,2]))}
 else{vars.push(()=>st.reg=R([0,1]));for(let i=0;i<n;i++){vars.push(()=>st.lh[i]=R(S.lh));if(S.fill)vars.push(()=>st.fill[i]=R([0,1,2]))}}
 const copy=()=>JSON.parse(JSON.stringify(st));
 for(let t=0;t<12;t++){
  st=fresh();
  if(!SOLO){st.pat=R(S.pats);if(S.rh)st.rh=R([0,1]);st.inv=bestInv().path.slice()}
  else if(t<6){ // まず音楽的な型：前半は軽く、後半は厚め。節目の小節に右手の音を足す
   const h=Math.ceil(n/2),has=v=>S.lh.includes(v),a=has('fifth')?'fifth':S.lh[0],b=has('broken')&&t%2===0?'broken':has('oct')?'oct':S.lh[S.lh.length-1];
   st.reg=t<3?0:1;st.lh=st.lh.map((_,i)=>i===n-1?'root':i<h?a:b);if(S.fill)st.fill=st.fill.map((_,i)=>i===n-1?(t%3===2?0:1):i===0||i===h?1:0)}
  else{st.lh=st.lh.map(()=>R(S.lh));if(S.fill)st.fill=st.fill.map(()=>R([0,1,2]))}
  let best=score();
  for(let k=0;k<250&&best;k++){const keep=copy();R(vars)();if(R([0,1]))R(vars)();const v=score();if(v>best)st=keep;else best=v}
  if(!best)return true;
 }
 return false;
}
function usable(p){const keep=[song,st,off];song=toSong(p);off=0;st=fresh();const trivial=!score(),ok=solve();[song,st,off]=keep;return ok&&!trivial}
// 生成の歌メロは8小節なので、4小節のSTEPでは前半を使う
function make(k,seed){const mode=seed%2?'C':'Am',p=J.generate(seed,mode,k==='b4'?'基本':'歌メロ',1);return k==='s4'?{...p,bars:p.bars.slice(0,4),answer:p.answer&&p.answer.slice(0,4)}:p}
const cache={};
function book(s){
 if(cache[s])return cache[s];const keep=step;step=s;const out=[];
 for(const k of STEPS[s].book){let c=0;for(const p of J.PROBLEMS){if(c>=(STEPS[s].book.length>1?3:5))break;if(KIND[k](p)&&usable(p)){out.push(toSong(p));c++}}}
 for(let seed=4000+s*100,t=0;out.length<4&&t<200;t++,seed++){const k=STEPS[s].book[t%STEPS[s].book.length],p=make(k,seed);if(KIND[k](p)&&usable(p))out.push(toSong(p))}
 step=keep;return cache[s]=out;
}
// ---- 聴き比べと聴き分け（C Am F G の見本）
function phrase(set){
 const keep=[song,st,off];off=0;song={chords:['C','Am','F','G'],bars:[[{midi:76,start:0,dur:4}],[{midi:76,start:0,dur:4}],[{midi:77,start:0,dur:4}],[{midi:74,start:0,dur:4}]]};st=fresh();
 for(const [k,v] of Object.entries(set)){if(k==='lh'||k==='fill')st[k]=Array(4).fill(v);else if(k!=='inv')st[k]=v}
 if(set.inv==='best')st.inv=bestInv().path.slice();else if(set.inv)st.inv=set.inv.slice();
 const out=song.bars.map((_,i)=>[...barNotes(i),...mel(i)].map(x=>({...x,start:x.start+i*4})));[song,st,off]=keep;return out.flat();
}
async function sound(k){const ns=phrase(P().demo[k][1]);stop();const my=token;await ready();if(my!==token)return;bus=ac.createGain();bus.connect(ac.destination);const t=ac.currentTime+.08;
 ns.forEach(x=>note(ac,bus,t+x.start*SPB,x.dur*SPB*.92,x.midi,x.hand==='M'?MEL:.045))}
function demoRow(){const d=P().demo;$('#demo').innerHTML=d?`<span class="lbl">聴き比べ</span><button data-demo="0">${d[0][0]}</button><button data-demo="1">${d[1][0]}</button><button id="quiz" title="どちらかをランダムに鳴らします。聞き分けてみましょう">？どっち（クイズ）</button>${asked===null?'':`<button data-ans="0">${d[0][0]}だ</button><button data-ans="1">${d[1][0]}だ</button>`}`:'';
 if(!d)return;document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>sound(+b.dataset.demo));
 $('#quiz').onclick=()=>{if(asked===null)asked=Math.random()<.5?0:1;sound(asked);demoRow()};
 document.querySelectorAll('[data-ans]').forEach(b=>b.onclick=()=>{$('#alt').textContent=(+b.dataset.ans===asked?'○ 正解。':'× ちがいます。')+`鳴ったのは「${d[asked][0]}」です。`;asked=null;demoRow()})}
// ---- 画面
const HOW=SOLO?['左手は1音か2音から始めます。「聴く」で根音だけと5度の厚みを比べます。','旋律が長い音の小節は左手を分散で動かし、細かい小節は伸ばします。','右手はいちばん上が旋律です。足す音は始まり・盛り上がり・終わりの小節を中心にします。','まず左手を決め、あとから節目の小節に右手の音を足します。','前半と後半で左手の形か厚みを変えます。']
:['共通する音は同じ高さに残し、ほかの音は一番近い音へ動かします。「聴く」で基本形だけと比べます。','右手の和音が旋律より上に出たら、右手の音域を「低」にするか転回形を変えます。','旋律が細かいときは全音符、ゆったりのときは裏打ちで動きを足します。','旋律が忙しい所に刻みや分散を重ねると窮屈です。','前の4小節で決めた形を土台に、後半の音域や動きを考えます。'];
const seg=(label,key,opts)=>`<div class="seg"><span class="lbl">${label}</span>${Object.entries(opts).map(([v,t])=>`<button data-g="${key}" data-v="${v}" class="${String(st[key])===v?'sel':''}">${t}</button>`).join('')}</div>`;
const INVN=['基本','1転','2転'];
function render(){
 const S=P(),pick=(o,keys)=>Object.fromEntries(keys.map(k=>[k,o[k]]));
 $('#ed').innerHTML='<div class="seg" id="demo"></div>'+(!SOLO&&S.pats.length>1?seg('Pattern','pat',pick(PAT,S.pats)):'')+(S.rh?seg('右手の音域','rh',{0:'低',1:'中'}):'')+(S.reg||SOLO?seg('左手の音域','reg',{0:'低',1:'中'}):'')+(S.midi?'<label class="btn">メロディー読込（MIDI）<input type="file" id="mfile" accept=".mid,.midi" hidden></label>':'');
 if(S.midi)$('#mfile').onchange=importMidi;
 demoRow();
 $('#bars').style.gridTemplateColumns=`repeat(${n_()},minmax(0,1fr))`;
 $('#bars').innerHTML=song.bars.map((_,i)=>`<div class="bar${SOLO?' four':''}"><span class="n">${i+1}</span><select data-c="${i}" aria-label="${i+1}小節のコード">${TRI.map(c=>`<option value="${c}" ${song.chords[i]===c?'selected':''}>${name(c)}</option>`).join('')}</select>`+
  (SOLO?(S.fill?`<span class="sl">右手に足す音</span><span style="display:flex;gap:2px">${[0,1,2].map(v=>`<button data-f="${i}" data-v="${v}" class="${st.fill[i]===v?'sel':''}" style="flex:1">${v}</button>`).join('')}</span>`:'')+`<span class="sl">左手</span>${S.lh.map(v=>`<button data-l="${i}" data-v="${v}" class="${st.lh[i]===v?'sel':''}">${LH[v]}</button>`).join('')}`
   :[0,1,2].map(v=>`<button data-i="${i}" data-v="${v}" class="${st.inv[i]===v?'sel':''}">${INVN[v]}</button>`).join(''))+'</div>').join('');
 draw();
}
function dirty(){clearRes(P().tags.length);render();record()}
document.querySelector('.rol').addEventListener('click',e=>{const d=e.target.dataset;if(d.v===undefined||!(d.g||d.i!==undefined||d.f!==undefined||d.l!==undefined))return;stop();
 if(d.g)st[d.g]=d.g==='pat'?d.v:+d.v;else if(d.i!==undefined)st.inv[+d.i]=+d.v;else if(d.f!==undefined)st.fill[+d.f]=+d.v;else if(d.l!==undefined)st.lh[+d.l]=d.v;dirty()});
document.querySelector('.rol').addEventListener('change',e=>{if(e.target.dataset.c!==undefined){stop();song.chords[+e.target.dataset.c]=e.target.value;e.target.blur();dirty()}});
function load(i){
 stop();histReset();asked=null;si=(i+list.length)%list.length;song=list[si];off=song.off;st=fresh();
 $('#steps').innerHTML=STEPS.map((s,k)=>`<button data-s="${k}" class="${k===step?'sel':''}">${s.name}</button>`).join('');
 document.querySelectorAll('#steps button').forEach(b=>b.onclick=()=>setStep(+b.dataset.s));
 $('#song').innerHTML=list.map((s,k)=>`<option value="${k}" ${k===si?'selected':''}>${k+1}. ${s.label}</option>`).join('');
 $('#qno').textContent=`${si+1} / ${list.length}`;
 $('#task').textContent=`STEP ${step+1}｜${P().task}`;terms(TERMS[step]);
 const H={how:HOW[step]};P().tags.forEach(t=>H[t]=t==='use'?P().hint:HINTS[t]);setHints(H);document.querySelector('#hints .hint').classList.add('on');$('#alt').textContent='';dirty();
}
function setStep(s,at=0){stop();step=s;list=book(s).map(x=>({...x,chords:x.chords.slice()}));load(at)}
const UI={get:()=>({st,chords:song.chords}),set:v=>{st=v.st;song.chords=v.chords;clearRes(P().tags.length);render()},bars:n_,notes:i=>[...barNotes(i),...mel(i)],range:()=>{const a=song.bars.flatMap((_,i)=>[...barNotes(i),...mel(i)].map(x=>x.midi));return [Math.min(36,...a)-1,Math.max(76,...a)+1]}};
$('#check').onclick=()=>{stop();showRes(results(),['how',...P().tags.slice(0,1)])};
$('#reveal').onclick=()=>{
 stop();const keep=JSON.parse(JSON.stringify(st)),found=solve();if(!found)st=keep;render();record();$('#check').click();$('#alt').textContent=found?'解答例を入れました':'全項目○の解答例は見つかりませんでした';
};
// Next/Prev は STEP をまたいで一本道（STEP5 の最後の先は新しい問題）
$('#prev').onclick=()=>{if(si>0)load(si-1);else if(step>0)setStep(step-1,book(step-1).length-1)};
$('#newq').onclick=()=>{if(si<list.length-1)load(si+1);else if(step<4)setStep(step+1);else $('#gen').click()};
$('#song').onchange=e=>{e.target.blur();load(+e.target.value)};
$('#gen').onclick=()=>{const k=P().book[P().book.length-1];for(let t=0;t<60;t++){const p=make(k,1000+Math.floor(Math.random()*900000));if(KIND[k](p)&&usable(p)){list.push({...toSong(p),label:`生成 ${p.mode} ${p.bars.length}小節`});load(list.length-1);return}}$('#alt').textContent='問題を作れませんでした。もう一度押してください。'};
/*COMMON*/
async function importMidi(e){const f=e.target.files[0];e.target.value='';if(!f)return;try{
 const my=readMidi(await f.arrayBuffer()),k=detectKey(my),bars=Array.from({length:my.bars},()=>[]);
 for(const n of my.notes){let t=n.start,left=n.dur;while(left>0&&t<my.bars*4){const i=Math.floor(t/4),d=Math.min(left,4-t%4);bars[i].push({midi:n.midi-k.off,start:t%4,dur:d});t+=d;left-=d}}
 const p={mode:k.mode,type:'MY',bars};off=0;list.push({...p,chords:fit(p),off:k.off,label:`MIDI ${f.name.slice(0,20)}`});load(list.length-1);$('#alt').textContent='コードは自動で仮置きしています。小節の上で直せます';
}catch(err){$('#alt').textContent=err.message}}
bindCommon();setStep(0);
