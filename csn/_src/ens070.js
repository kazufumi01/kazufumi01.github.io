// CSN070 Chorus & Quartet：4部合唱・弦楽四重奏。メロディー（ソプラノ／Vn1）は固定、コードに合わせて下3声（A・T・B）を選ぶ。
// build_ens.py が前に置く：APP, SONG（= BOUQUET か ODE）。
const SRC=SONG,SHIFT=SRC.shift||(SRC.id==='ode'?2:0),KEYN=SRC.keyName||(SRC.id==='ode'?'D':'C');
const USE={bouquet:['Verse1','Pre1','Chorus1']}[SRC.id]||null;
const SEC=[],BR=[];let SF=0,SP=0;
SRC.sections.forEach((s,k)=>{if(s.intro||(USE&&!USE.includes(s.n)))return;if(k===SRC.first)SF=SEC.length;if(k===SRC.peak)SP=SEC.length;SEC.push({n:s.n,a:BR.length,b:BR.length+s.b-s.a});for(let i=s.a;i<s.b;i++)BR.push(SRC.bars[i])});
if(USE){SF=0;SP=SEC.length-1}
const NB=BR.length,NS=SEC.length,START=USE?SP:SF;
// 声の音域（最終キーでもA5以下）に収まるよう、区間ごとにメロディーを1オクターブ上げるか決める（区間の中の動きは変えない）
const BOFF=(()=>{const top=81-SHIFT,O=[0,12];let dp=O.map(()=>({c:0,p:[]}));
 BR.forEach(b=>{const ms=b.m.map(n=>n[0]),cost=o=>ms.filter(m=>m+o<62||m+o>top).length*8;
  dp=O.map((o,k)=>{let bc=1e9,bp=null;dp.forEach((d,q)=>{const x=d.c+(ms.length&&b!==BR[0]&&q!==k?4:0);if(x<bc){bc=x;bp=d.p}});return {c:bc+cost(o),p:[...bp,o]}})});
 return dp.sort((a,b)=>a.c-b.c)[0].p})();
const secIdx=i=>SEC.findIndex(s=>i>=s.a&&i<s.b);
const RT={C:0,'C#':1,Db:1,D:2,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,Ab:8,A:9,Bb:10,B:11};
const QV={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],add9:[0,4,7],M7:[0,4,7,11],sus4:[0,5,7],dim:[0,3,6]};
const PN=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'],PNS=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const ROLE=['Root','3rd','5th','7th'];
const RANGES=[[[60,81],[55,74],[48,67],[40,62]],[[55,88],[55,81],[48,76],[36,64]]]; // 合唱（S A T B）／弦楽四重奏（Vn1 Vn2 Va Vc）
const VN=[['Soprano','Alto','Tenor','Bass'],['Violin 1','Violin 2','Viola','Cello']],VS=['S','A','T','B'];
const fresh=()=>({tr:0,ens:0,pick:[],dyn:Array(NS).fill(1)});
let st=fresh();
const KEY='csn:'+APP;
// ---- スロット（コード1つぶん）
const SL=[];BR.forEach((b,i)=>b.c.forEach(([cn,t0,L])=>{const [a,sl]=cn.split('/'),m=a.match(/^([A-G][b#]?)(.*)$/),iv=QV[m[2]]||QV[''],r=RT[m[1]];
 const pcs=iv.map(x=>(r+x)%12),sev=iv.length>3;
 // 旋律（8分音符のまま）と、その区間の代表音（コードの音で一番長いもの）
 const ns=b.m.filter(([,s])=>s>=t0&&s<t0+L);let anchor=null;
 const isCT=m_=>pcs.includes(m_%12);
 for(const n of ns){const ok=isCT(n[0]);if(!anchor||(ok&&!anchor.ok)||(ok===anchor.ok&&n[2]>anchor.d))anchor={m:n[0],d:n[2],ok}}
 if(!anchor)return;
 SL.push({i,t0,L,cn,pcs,sev,need:pcs.filter((p,k)=>!(sev&&k===2)),slash:sl?RT[sl]:undefined,m0:anchor.m,tri:!sev&&iv.length===3,last:false,bar:i})}));
SL[SL.length-1].last=true;
const NSL=SL.length,barSlots=i=>SL.map((s,j)=>[s,j]).filter(([s])=>s.i===i);
const sop=(m,i)=>m+BOFF[i]+st.tr;
const keyRoot=()=>st.tr%12; // 主音
const lab=pc=>(st.tr?PNS:PN)[((pc%12)+12)%12];
const chLab=cn=>{const [a,b]=cn.split('/'),m=a.match(/^([A-G][b#]?)(.*)$/),N=st.tr?PNS:PN,f=x=>N[(RT[x]+st.tr)%12];return f(m[1])+m[2]+(b?'/'+f(b):'')};
// ---- 候補：S（固定）に対して、A・T・B の高さの組み合わせをすべて作る
const _c={};
function cands(j){
 const k=j+':'+st.tr+':'+st.ens;if(_c[k])return _c[k];
 const s=SL[j],S=sop(s.m0,s.i),P=s.pcs.map(p=>(p+st.tr)%12),need=s.need.map(p=>(p+st.tr)%12),out=[];
 const inP=m=>P.includes(((m%12)+12)%12),role=m=>P.indexOf(((m%12)+12)%12);
 for(const pad of [0,3,6,9,12,18]){const R=RANGES[st.ens].map((r,q)=>q?[r[0]-pad,r[1]+pad]:r);
 for(let b=R[3][0];b<=R[3][1];b++){if(!inP(b))continue;if(s.slash!==undefined&&b%12!==(s.slash+st.tr)%12)continue;
  for(let t=Math.max(R[2][0],b+1);t<=R[2][1]&&t-b<=19;t++){if(!inP(t))continue;
   for(let a=Math.max(R[1][0],t+1);a<=Math.min(R[1][1],S-1);a++){if(!inP(a)||S-a>12||a-t>12)continue;
    const set=new Set([a%12,t%12,b%12]);if(inP(S))set.add(S%12);if(!need.every(p=>set.has(p)))continue;
    const cnt={};[a,t,b].concat(inP(S)?[S]:[]).forEach(m=>{const r=role(m);cnt[r]=(cnt[r]||0)+1});
    const dr=Object.keys(cnt).find(r=>cnt[r]>1);
    out.push({v:[S,a,t,b],b:role(b),sp:S-t<=12?0:1,db:dr===undefined?-1:+dr})}}}
 if(out.length)break}
 return _c[k]=out;
}
const AVAIL=(j,k,v)=>cands(j).some(c=>c[k]===v);
const dist=(x,y)=>x.reduce((a,m,k)=>a+Math.abs(m-y[k]),0);
// 希望の形（b・sp・db）に一番近い候補。優先は ベース＞ひろげ方＞かさねる音。ref の声部に近いものを選ぶ
function resolve(j,want,ref){
 const C=cands(j);let best=-1,bc=1e9;
 C.forEach((c,i)=>{let x=(c.b===want.b?0:1000)+(c.sp===want.sp?0:300)+(want.db===undefined||c.db===want.db||c.db===-1&&!SL[j].tri?0:60)+(ref?dist(c.v.slice(1),ref.slice(1)):0);if(x<bc){bc=x;best=i}});
 return best;
}
const cur_=j=>{const c=cands(j)[st.pick[j]];return c||cands(j)[0]};
const wantOf=j=>{const c=cur_(j);return {b:c.b,sp:c.sp,db:c.db<0?0:c.db}};
function defaults(){st.pick=[];let prev=null;for(let j=0;j<NSL;j++){const s=SL[j],w={b:s.slash!==undefined?s.pcs.indexOf((s.slash+0)%12):0,sp:0,db:0};const i=resolve(j,w,prev);st.pick.push(i);prev=cands(j)[i].v}}
// tr・ens が変わったら、今の選択に近い候補へ置き換える
function remap(oldv,dtr){const np=[];for(let j=0;j<NSL;j++){const C=cands(j),o=oldv[j].map(m=>m+dtr);let bi=0,bc=1e9;C.forEach((c,i)=>{const x=dist(c.v,o);if(x<bc){bc=x;bi=i}});np.push(bi)}st.pick=np}
defaults();
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.song===SRC.id&&s.st&&s.st.pick.length===NSL&&s.st.dyn.length===NS&&s.st.pick.every((p,j)=>cands.call(null,j)[p]!==undefined||true)){Object.assign(st,s.st);if(st.pick.some((p,j)=>!cands(j)[p]))defaults()}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({song:SRC.id,st}))}catch(e){}};
// ---- 音符
const voicing=j=>cur_(j).v; // [S,A,T,B]
const secOf_=i=>SEC.findIndex(s=>i>=s.a&&i<s.b);
const melNotes=i=>BR[i].m.map(([m,s,d])=>({midi:sop(m,i),start:s,dur:d,hand:'M'}));
const hasM=i=>BR[i].m.length>0;
function barNotes(i){
 const out=melNotes(i);
 barSlots(i).forEach(([s,j])=>{const v=voicing(j);[1,2,3].forEach(k=>out.push({midi:v[k],start:s.t0,dur:s.L,hand:VS[k]}))});
 return out;
}
const allNotes=()=>[...Array(NB).keys()].flatMap(i=>barNotes(i));
// ---- 判定
const inS=j=>typeof V==='undefined'||!V||V.all||(SL[j].i>=V.a&&SL[j].i<V.b); // 判定の範囲：いま開いている区間だけ（ALLのときは曲全体）
const bars_=f=>[...Array(NSL).keys()].filter(j=>inS(j)&&f(j)).map(j=>SL[j].i+1).filter((x,k,a)=>a.indexOf(x)===k);
const vs=j=>voicing(j);
function parallel(p,q){ // p→q の平行5度・8度（同じ方向、同じ間隔）
 for(let x=0;x<4;x++)for(let y=x+1;y<4;y++){const m1=p[x]-p[y],m2=q[x]-q[y],a=((m1%12)+12)%12,b=((m2%12)+12)%12;
  if((a===7||a===0)&&a===b&&p[x]!==q[x]&&p[y]!==q[y]&&Math.sign(q[x]-p[x])===Math.sign(q[y]-p[y]))return [x,y]}
 return null}
const big=(p,q)=>Math.abs(q[0]-p[0])>12; // 声域を替えた所（ソプラノが1オクターブ以上動く）は、追い越しとベースの跳躍を数えない
function overlap(p,q){if(big(p,q))return false;for(let x=0;x<3;x++){if(q[x+1]>p[x]||q[x]<p[x+1])return true}return false}
const par_=j=>j>0&&inS(j-1)&&parallel(vs(j-1),vs(j));
const innerMove=(a,b)=>Math.abs(a[1]-b[1])+Math.abs(a[2]-b[2]);
const bassLeap=(a,b)=>{if(big(a,b))return false;const d=Math.abs(a[3]-b[3]);return d>9&&d!==12};
function nudgeVars(S){
 const out=[],nm={b:'ベース',sp:'ひろげ方',db:'かさねる音'},vn={b:v=>ROLE[v],sp:v=>v?'Open':'Close',db:v=>ROLE[v]};
 for(let j=0;j<NSL;j++){const sl=SL[j],inv=()=>V.all||(sl.i>=V.a&&sl.i<V.b);
  for(const d of S.bar){if(d==='db'&&!sl.tri)continue;const vals=(d==='b'?[0,1,2,3]:d==='sp'?[0,1]:[0,1,2]).filter(v=>AVAIL(j,d,v));
   out.push([v=>{const w=wantOf(j);w[d]=v;st.pick[j]=resolve(j,w,cur_(j).v)},vals,v=>`${sl.i+1}小節（${chLab(sl.cn)}）の${nm[d]}を ${vn[d](v)} に`,inv])}}
 return out;
}
const _mic={};
function minInner(){ // 内声の動きの最小（このSTEPの判定項目を守ったうえで。動かせない項目は今の選択のまま）
 const dims=P().bar,T=P().tags,ok=(j,c)=>{const f=wantOf(j),sl=SL[j];
  if(!(dims.includes('b')||c.b===f.b)||!(dims.includes('sp')||c.sp===f.sp)||!(dims.includes('db')||!sl.tri||c.db===f.db||c.db===-1))return false;
  if(T.includes('dbl')&&(c.v.filter(m=>isLT(j,m)).length>1||(sl.sev&&c.v.filter(m=>m%12===(sl.pcs[3]+st.tr)%12).length>1)))return false;
  if(T.includes('bass')&&sl.slash===undefined&&c.b===2&&!sl.last)return false;
  if(T.includes('ending')&&sl.last&&sl.slash===undefined&&c.b!==0)return false;
  return true};
 const use=j=>{const C=cands(j).filter(c=>ok(j,c));return C.length?C:cands(j)};
 const good=(p,c)=>!(T.includes('par')&&parallel(p.v,c.v))&&!(T.includes('bass')&&bassLeap(p.v,c.v))&&!overlap(p.v,c.v);
 const js=[...Array(NSL).keys()].filter(inS);let dp=use(js[0]).map(c=>({c:0,v:c.v}));
 for(const j of js.slice(1))dp=use(j).map(c=>{const g=dp.filter(d=>good(d,c)),src=g.length?g:dp;return {c:Math.min(...src.map(d=>d.c+innerMove(d.v,c.v))),v:c.v}});
 return Math.min(...dp.map(d=>d.c));
}
const minI=()=>{const dims=P().bar,k=STEPS.indexOf(P())+(V.all?'all':V.a+'-'+V.b)+':'+st.tr+':'+st.ens+':'+SL.map((s,j)=>{const f=wantOf(j);return (dims.includes('b')?'':f.b)+(dims.includes('sp')?'':f.sp)+(dims.includes('db')?'':f.db)}).join('');return _mic[k]===undefined?(_mic[k]=minInner()):_mic[k]};
const LT=()=>(keyRoot()+11)%12; // 導音
const isLT=(j,v)=>{const s=SL[j];return v%12===LT()&&s.pcs.some(p=>(p+st.tr)%12===LT())};
const openR=k=>{let n=0,o=0;for(let j=0;j<NSL;j++)if(SEC[k].a<=SL[j].i&&SL[j].i<SEC[k].b&&AVAIL(j,'sp',1)){n++;o+=cur_(j).sp}return n?o/n:0};
const TOLB=Math.floor(NB*.05);
function judge(){
 const out=[],add=(tag,title,grade,text,n=0)=>out.push({tag,title,grade,text,n}),G=n=>n===0?'o':n<=Math.max(1,TOLB)?'d':'m';
 // BASS：大きな跳躍と、5度がベースの2転
 const lp=bars_(j=>j>0&&inS(j-1)&&bassLeap(vs(j-1),vs(j))),sec=bars_(j=>SL[j].slash===undefined&&cur_(j).b===2&&!SL[j].last);
 add('bass','BASS LINE',G(lp.length+sec.length),lp.length+sec.length?`${[...lp.map(x=>x+'小節（ベースが大きく跳ぶ）'),...sec.map(x=>x+'小節（5度がベース）')].join('・')}`:'ベースは歩くように動き、落ち着いています',lp.length+sec.length);
 if(inS(NSL-1)){const lastOk=cur_(NSL-1).b===0||SL[NSL-1].slash!==undefined;
 add('ending','ENDING',lastOk?'o':'m',lastOk?'最後はルート（ひとつ目の音）がベースで終わり、終止感があります':`最後（${NB}小節）はルートをベースにすると、曲が終わった感じになります`)}
 // PARALLELS
 const pp=bars_(j=>par_(j));
 add('par','PARALLELS',pp.length?'m':'o',pp.length?`${pp.join('・')}小節：2つの声が同じ方向に、5度か8度のまま動いています（声が1本に聞こえてしまいます）`:'平行5度・8度はありません',pp.length);
 // 内声のなめらかさ
 let mv=0,ov=[];for(let j=1;j<NSL;j++){if(!inS(j)||!inS(j-1))continue;mv+=innerMove(vs(j-1),vs(j));if(overlap(vs(j-1),vs(j)))ov.push(j)}
 const mi=minI(),ratio=mv/Math.max(1,mi);
 add('smooth','SMOOTH',ratio<=1.6&&!ov.length?'o':ratio<=2.4?'d':'m',`内声（A・T）の動きは合計 ${mv} 半音（いちばん少ない場合 ${mi}）${ov.length?`。声が追い越す所：${ov.map(j=>SL[j].i+1).join('・')}小節`:''}`,Math.max(0,mv-mi*1.6)+ov.length*5);
 // 重ねる音
 const lt=bars_(j=>{const v=vs(j);return v.filter(m=>isLT(j,m)).length>1||v.filter(m=>m%12===(SL[j].pcs[3]+st.tr)%12&&SL[j].sev).length>1}),th=SL.filter((s,j)=>inS(j)&&s.tri&&cur_(j).db===1).length/Math.max(1,SL.filter((s,j)=>inS(j)&&s.tri).length);
 add('dbl','DOUBLING',lt.length?'m':th>.5?'d':'o',lt.length?`${lt.join('・')}小節：導音（シ）か7th を重ねています。ここは重ねないでください`:th>.5?'3rdを重ねる所が半分を超えています。基本はルートを重ねます':'重ねる音は適切です',lt.length);
 // 広がり
 const both=j=>AVAIL(j,'sp',0)&&AVAIL(j,'sp',1),sw=bars_(j=>j>0&&cur_(j).sp!==cur_(j-1).sp&&both(j)&&both(j-1));
 add('space','SPACING',sw.length<=Math.max(3,NSL*.3)?'o':'d',sw.length>Math.max(3,NSL*.3)?`${sw.slice(0,6).join('・')}小節…：close と open が頻繁に入れ替わります。同じフレーズでは形をそろえましょう`:'ひろげ方がまとまっています');
 if(V.all){const d=openR(SP)-openR(SF);
 add('contrast','CONTRAST',d>=.5?'o':d>0?'d':'m',d>=.5?`盛り上がり（${SEC[SP].n}）は、最初（${SEC[SF].n}）より open で広く響きます`:`盛り上がり（${SEC[SP].n}）を open に、最初（${SEC[SF].n}）を close にすると、広がりで対比がつきます`,Math.max(0,.5-d)*10);
 const dd=st.dyn[SP]-st.dyn[SF];
 add('dyn','DYNAMICS',dd>0?'o':dd===0?'d':'m',dd>0?`${SEC[SF].n} は ${DYNL[st.dyn[SF]]}、${SEC[SP].n} は ${DYNL[st.dyn[SP]]}。盛り上がりが大きく聞こえます`:dd===0?`${SEC[SF].n} と ${SEC[SP].n} が同じ強さです`:`${SEC[SF].n} より ${SEC[SP].n} が弱くなっています`)}
 if(SHIFT&&V.all){const ok=st.tr===SHIFT;add('key','KEY',ok?'o':'d',ok?`原曲に近いキー（${KEYN}）で仕上がっています`:`ここまでは弾きやすい C で作りました。最後に ${KEYN} へ移して仕上げます（声の高さが変わります）`)}
 return out;
}
// ---- STEP
const STEPS=[
 {name:'1 ベース',bar:['b'],tags:['bass','ending'],
  task:'小節ごとに、ベース（いちばん下の声）が歌う音を Root・3rd・5th から選びます。ベースが変わっても上の声は自動でつながります。',
  terms:[['Root','コードの名前になっている音（C なら ド）'],['3rd','ルートから3つ目の音（C なら ミ）。ベースにする形を「第1転回形」と言います'],['5th','ルートから5つ目の音（C なら ソ）']],
  how:'ベースはコードの土台です。基本は Root。前の小節から「となり」の音に動けるなら 3rd を使うと、歩くように滑らかになります。最後は必ず Root で終わります。',
  demo:[['Rootだけ',(s,v)=>setLabels(s,v,w=>({...w,b:0}))],['3rdも使う',(s,v)=>runDP(s,v,['b'])]]},
 {name:'2 ひろげ方',bar:['b','sp'],tags:['space','contrast','bass','ending'],
  task:'上3声（S・A・T）を近くに集める Close か、間をあけて広げる Open かを選びます。静かな所は Close、盛り上がりは Open にします。',
  terms:[['Close','S・A・T が1オクターブ以内に集まる形。まとまった温かい響き'],['Open','Tが1オクターブより下に離れる形。広がって明るい響き（合唱で一番よく使う形）']],
  how:'フレーズの途中で Close と Open を切り替えると、声の高さが急に動いて不自然です。区間ごとにそろえます。',
  demo:[['Close',(s,v)=>setLabels(s,v,w=>({...w,sp:0}))],['Open',(s,v)=>setLabels(s,v,w=>({...w,sp:1}))]]},
 {name:'3 内声',bar:['sp','db'],tags:['dbl','smooth','space'],
  task:'同じ音を2つの声で歌う「かさねる音」を選び、A と T がなるべく動かないようにつなぎます（前のコードと同じ音は、そのまま残します）。',
  terms:[['かさねる音','3つの音のコードを4人で歌うので、どれか1音は2人で歌います。基本は Root'],['導音','キー（調）の7番目の音（C なら シ）。主音に戻りたがるので、重ねないこと']],
  how:'「共通する音は残す、ほかは一番近い音へ」。A と T が大きく跳ぶと、歌う人は覚えにくく、響きも濁ります。',
  demo:[['ばらばらに動く',(s,v)=>runDP(s,v,['sp','db'],'wild')],['なめらか',(s,v)=>runDP(s,v,['sp','db'])]]},
 {name:'4 平行を避ける',bar:['b','sp','db'],tags:['par','smooth','dbl','bass'],
  task:'2つの声が同じ方向に、5度か8度の間隔を保ったまま動く「平行5度・8度」を探して、なくします。CHECK で場所が小節番号で出ます。',
  terms:[['平行5度・8度','2つの声が同じ向きに動き、5度（C-G）か8度（C-C）の間隔が続くこと。2人の声が溶け合って、独立して聞こえなくなる'],['反行','ベースとソプラノが逆向きに動くこと。平行を避ける一番かんたんな方法']],
  how:'平行になったら、どちらかの声を反対向きに動かします。多くはベースを 3rd に変えるだけで直ります。',
  demo:[['近い音だけ（平行あり）',(s,v)=>runDP(s,v,['b','sp','db'],'par')],['平行なし',(s,v)=>runDP(s,v,['b','sp','db'])]]},
 {name:'5 完成',bar:['b','sp','db'],ctl:['ens','dyn','tr'],tags:['bass','ending','par','smooth','dbl','space','contrast','dyn','key'],
  task:'ここまでをまとめて判定します。さらに、合唱（Choir）と弦楽四重奏（Quartet）を切り替えて聴き比べ、セクションごとの強さ（p・mf・f）も決めます。全項目が ○ になれば完成です。',
  terms:[['Quartet','Violin 1・Violin 2・Viola・Cello の4人。同じ音でも、声と弦では響きの出かたが違います'],['p / mf / f','小さく／中くらい／大きく']],
  how:'直したいところは、前のSTEPに戻らなくてもこの画面で変えられます。仕上げは ALL で通して聴き、MIDI書出で保存します。',
  demo:[['Choir（合唱）',(s,v)=>s.ens=0],['Quartet（弦楽四重奏）',(s,v)=>s.ens=1]]}];
const HINTS={
 bass:'ベースは Root が基本。前の小節から2度（となり）で動けるなら 3rd を使います。5度は特別な場面だけ。大きく跳ぶのは避けます。',
 ending:'最後のコードは、ベースが Root で終わると「おしまい」と感じます。',
 par:'同じ向きに動く2声が 5度（C-G）か8度（C-C）のまま動いたら平行です。ベースを 3rd にして、反対向きに動かします。',
 smooth:'前のコードと同じ音は残し、ほかは一番近い音へ。A・T が3度以上跳ぶ所を探します。',
 dbl:'基本は Root を重ねます。導音（キーの7番目）と 7th は重ねません。',
 space:'ひろげ方は区間ごとにそろえます。頻繁に Close と Open を切り替えると不自然です。',
 contrast:'静かな最初は Close、盛り上がりは Open にすると、広がりで対比がつきます。',
 dyn:'p → mf → f。最初は控えめに、盛り上がりを一番大きくします。',
 key:'曲のキーを C から原曲のキーに替えます。声の高さが変わりますが、形はそのままです。'};
// ---- ラベル操作・DP（REVEAL と聴き比べに使う）
function setLabels(s,v,fn){const keep=st;st=s;let prev=null;for(let j=0;j<NSL;j++){const i=SL[j].i;if(i>=v.a&&i<v.b){const w=fn(wantOf(j));st.pick[j]=resolve(j,w,prev||cur_(j).v)}prev=cur_(j).v}st=keep}
// dims: 動かしてよい項目（b・sp・db）。mode: 'wild'＝ばらばら / 'par'＝平行を気にしない
let WC=14,IW=6;
function runDP(s,v,dims,mode){
 const keep=st;st=s;const js=[...Array(NSL).keys()].filter(j=>SL[j].i>=v.a&&SL[j].i<v.b),fixed={};
 js.forEach(j=>fixed[j]=wantOf(j));
 const ok=(j,c)=>{const f=fixed[j];if(!dims.includes('b')&&c.b!==f.b)return false;if(!dims.includes('sp')&&c.sp!==f.sp)return false;if(!dims.includes('db')&&SL[j].tri&&c.db!==f.db&&c.db!==-1)return false;return true};
 const T=P().tags,node=(j,c)=>{const sl=SL[j];let x=0;
  if(sl.pcs.length&&c.v.some((m,k)=>isLT(j,m)&&(k>0?true:false)&&c.v.filter(n=>isLT(j,n)).length>1))x+=1000;
  if(c.v.filter(m=>isLT(j,m)).length>1)x+=1000;
  if(sl.sev&&c.v.filter(m=>m%12===(sl.pcs[3]+st.tr)%12).length>1)x+=1000;
  if(c.db===1)x+=T.includes('dbl')?14:8;if(c.db===2)x+=3;
  if(sl.slash===undefined&&c.b===2&&!sl.last)x+=T.includes('bass')?300:30;
  if(sl.last&&c.b!==0&&sl.slash===undefined)x+=3000;
  if(V.all&&dims.includes('sp')&&mode!=='wild'&&P().tags.includes('contrast')){const k=secOf_(sl.i);if(k===SF&&c.sp===1)x+=WC;if(k===SP&&c.sp===0)x+=WC}
  return x};
 const tr_=(p,c)=>{let x=mode==='wild'?-3*innerMove(p.v,c.v):IW*innerMove(p.v,c.v)+Math.abs(p.v[3]-c.v[3])*.6;
  if(mode!=='wild'&&mode!=='par'&&parallel(p.v,c.v))x+=T.includes('par')?1500:20;
  if(mode!=='wild'&&overlap(p.v,c.v))x+=60;
  if(mode!=='wild'&&bassLeap(p.v,c.v))x+=T.includes('bass')?400:10;
  if(dims.includes('sp')&&mode!=='wild'&&p.sp!==c.sp)x+=P().tags.includes('space')?WC*.7+1:1;
  return x};
 let layer=null,prevJ=null;const back=[];
 js.forEach((j,n)=>{const C=cands(j).map((c,i)=>({c,i})).filter(({c})=>ok(j,c));const use=C.length?C:cands(j).map((c,i)=>({c,i}));
  const row=use.map(({c,i})=>{if(!layer)return {i,c,cost:node(j,c),from:-1};
   let best=1e18,bf=-1;layer.forEach((p,k)=>{const x=p.cost+tr_(p.c,c);if(x<best){best=x;bf=k}});return {i,c,cost:best+node(j,c),from:bf}});
  back.push(row);layer=row;prevJ=j});
 let k=layer.reduce((b,x,i,a)=>x.cost<a[b].cost?i:b,0);
 for(let n=js.length-1;n>=0;n--){st.pick[js[n]]=back[n][k].i;k=back[n][k].from}
 st=keep;
}
function solve(){
 const S=P(),cv=S.ctl||[];
 if(cv.includes('tr')&&SHIFT&&st.tr!==SHIFT){const o=[...Array(NSL).keys()].map(j=>voicing(j));const d=SHIFT-st.tr;st.tr=SHIFT;remap(o,d)}
 if(cv.includes('dyn')){st.dyn=Array(NS).fill(1);st.dyn[SF]=0;st.dyn[SP]=2}
 let best=null,bs=1e18;
 for(const [w,iw] of [[6,6],[14,6],[2,6],[40,6],[14,12],[40,14],[14,24],[120,6],[400,6],[1000,6]]){WC=w;IW=iw;runDP(st,V,S.bar);if(allOk()){WC=14;IW=6;return true}const sc=score();if(sc<bs){bs=sc;best=JSON.stringify(st.pick)}}
 WC=14;IW=6;if(best)st.pick=JSON.parse(best);return allOk();
}
const results=()=>judge().filter(x=>P().tags.includes(x.tag));
const score=()=>results().reduce((a,x)=>a+(x.grade==='o'?0:(x.grade==='d'?1000:2000)+x.n),0);
const allOk=()=>results().every(x=>x.grade==='o');
const finishText='完成！ ALL で通して聴いて、MIDI書出で保存できます（Soprano・Alto・Tenor・Bass の4トラック）';
function resetStep(S){
 for(const k of (S.ctl||[])){if(k==='dyn')st.dyn=Array(NS).fill(1);if(k==='ens'||k==='tr'){const o=[...Array(NSL).keys()].map(j=>voicing(j)),d=k==='tr'?-st.tr:0;st[k]=0;remap(o,d)}}
 const dims=S.bar||[];let prev=null;
 for(let j=0;j<NSL;j++){const w=wantOf(j),s=SL[j];if(dims.includes('b'))w.b=s.slash!==undefined?s.pcs.indexOf(s.slash):0;if(dims.includes('sp'))w.sp=0;if(dims.includes('db'))w.db=0;st.pick[j]=resolve(j,w,prev||cur_(j).v);prev=cur_(j).v}
}
// ---- 聴き比べ用の音
function demoNotes(fn){
 const keep=st;st=JSON.parse(JSON.stringify(st));const v=V.all?SV.find(x=>x.a===SEC[SF].a):V;fn(st,v);const out=[];
 for(let i=v.a;i<v.b;i++)barNotes(i).forEach(x=>out.push({...x,start:x.start+(i-v.a)*4,d:DYNF[st.dyn[secOf_(i)]],ens:st.ens}));st=keep;return out;
}
// ---- 音色：合唱はやわらかい母音、弦は弓の立ち上がり
const PAN={M:.3,A:.1,T:-.1,B:-.3};
function playNote(ctx,dest,t,dur,x){
 const ens=x.ens===undefined?st.ens:x.ens,f=mtof(x.midi),eq=!EQON?1:Math.pow(10,-Math.max(-6,Math.min(6,(ens?.21:.35)*(x.midi-70)))/20),amp=eq*(x.hand==='M'?.058:.046)*(x.d===undefined?DYNF[st.dyn[Math.max(0,secOf_(Math.min(NB-1,Math.floor((x.start||0)/4)+V.a)))]]:x.d);
 const g=ctx.createGain(),lp=ctx.createBiquadFilter(),pan=ctx.createStereoPanner?ctx.createStereoPanner():null,lfo=ctx.createOscillator(),lg=ctx.createGain();
 lp.type='lowpass';lp.frequency.value=ens?Math.min(5200,f*7+1200):Math.min(3200,f*4+700);lp.Q.value=.6;
 const o1=ctx.createOscillator(),o2=ctx.createOscillator();
 if(ens){o1.type='sawtooth';o2.type='sawtooth';o2.detune.value=9}else{o1.type='triangle';o2.type='sine';o2.frequency.value=f*2}
 o1.frequency.value=f;if(ens)o2.frequency.value=f;
 const g2=ctx.createGain();g2.gain.value=ens?.8:.3;o2.connect(g2);g2.connect(g);o1.connect(g);
 lfo.frequency.value=ens?5.2:5.8;lg.gain.value=ens?7:11;lfo.connect(lg);lg.connect(o1.detune);lg.connect(o2.detune);
 const at=ens?.09:.06,rel=.14;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp*(ens?1.1:1.05),t+at);g.gain.setValueAtTime(amp*(ens?1.1:1.05),Math.max(t+at,t+dur-.02));g.gain.linearRampToValueAtTime(0,t+dur+rel);
 g.connect(lp);if(pan){pan.pan.value=PAN[x.hand]||0;lp.connect(pan);pan.connect(dest)}else lp.connect(dest);
 [o1,o2,lfo].forEach(o=>{o.start(t);o.stop(t+dur+rel+.05)});
}
// ---- 画面
let solo='all';
const playFilter=x=>solo==='all'||x.hand===solo;
const vlab=k=>VN[st.ens][k];
function edHTML(){
 const S=P(),cv=S.ctl||[];let h='';
 h+=`<div class="seg"><span class="lbl">聴く声</span>${[['all','All'],['M',vlab(0)],['A',vlab(1)],['T',vlab(2)],['B',vlab(3)]].map(([v,t])=>btn('solo',0,v,t,solo===v)).join('')}</div>`;
 if(cv.includes('tr')&&SHIFT)h+=seg('曲のキー','tr',0,[[0,'C（練習用）'],[SHIFT,KEYN+'（原曲）']],st.tr);
 if(cv.includes('ens'))h+=seg('編成','ens',0,[[0,'Choir'],[1,'Quartet']],st.ens);
 if(!V.all&&cv.includes('dyn')){const k0=secOf_(V.a);h+=seg(`強さ（${SEC[k0].n}）`,'dyn',k0,[[0,'p'],[1,'mf'],[2,'f']],st.dyn[k0])}
 return h;
}
function barHTML(i){
 const S=P(),bv=S.bar,ss=barSlots(i);let h=`<span class="n">${i+1}</span>`;
 const cell=([s,j])=>{const c=cur_(j);let x=`<span class="ch">${chLab(s.cn)}</span>`;
  if(bv.includes('b'))x+=`<span class="sl">ベース</span>`+[0,1,2,3].filter(r=>s.pcs[r]!==undefined).map(r=>btn('b',j,r,ROLE[r],c.b===r,!AVAIL(j,'b',r))).join('');
  if(bv.includes('sp'))x+=`<span class="sl">ひろげ方</span>`+[[0,'Close'],[1,'Open']].map(([r,t])=>btn('sp',j,r,t,c.sp===r,!AVAIL(j,'sp',r))).join('');
  if(bv.includes('db')&&s.tri)x+=`<span class="sl">かさねる</span>`+[0,1,2].map(r=>btn('db',j,r,ROLE[r],c.db===r,!AVAIL(j,'db',r))).join('');
  return x};
 if(!ss.length)return `<div class="bar four"><span class="n">${i+1}</span><span class="ch">${BR[i].c.map(c=>chLab(c[0])).join(' ')}</span></div>`;
 h+=ss.length>1?`<div class="cols">${ss.map(x=>`<div class="col">${cell(x)}</div>`).join('')}</div>`:cell(ss[0]);
 return `<div class="bar four">${h}</div>`;
}
function onClick(d){
 const i=+d.i,v=+d.v;
 if(d.k==='solo'){solo=d.v;return false}
 if(d.k==='tr'||d.k==='ens'){const o=[...Array(NSL).keys()].map(j=>voicing(j)),dt=d.k==='tr'?v-st.tr:0;st[d.k]=v;remap(o,dt);return}
 if(d.k==='dyn'){st.dyn[i]=v;return}
 const w=wantOf(i);w[d.k]=v;st.pick[i]=resolve(i,w,cur_(i).v);
}
const UI={get:()=>JSON.parse(JSON.stringify(st)),set:v=>{st=v;clearRes(P().tags.length);render();save()},bars:()=>V.b-V.a,
 notes:i=>barNotes(V.a+i).map(x=>({...x,vel:Math.round((x.hand==='M'?[70,88,104]:[56,72,88])[st.dyn[secOf_(V.a+i)]]),d:DYNF[st.dyn[secOf_(V.a+i)]],ens:st.ens})),
 view:i=>barNotes(V.a+i).filter(playFilter),range:()=>RNG};
// ---- MIDI（4トラック・音色つき）
const partInfo=(h,notes)=>{const ch=h==='M'?0:VS.indexOf(h);return {name:VN[st.ens][ch],program:[[52,52,52,52],[40,40,41,42]][st.ens][ch],notes}};
function midiFile(){
 const PPQ=480,by={M:[],A:[],T:[],B:[]};
 for(let i=0;i<UI.bars();i++)UI.notes(i).forEach(x=>by[x.hand].push({...x,start:x.start+i*4}));
 const prog=[[52,52,52,52],[40,40,41,42]][st.ens],names=VN[st.ens];
 const be=(v,n)=>Array.from({length:n},(_,k)=>(v>>>(8*(n-1-k)))&255),vl=v=>{const a=[v&127];while(v>>=7)a.unshift(v&127|128);return a},chunk=(id,d)=>[...id].map(c=>c.charCodeAt(0)).concat(be(d.length,4),d),name=t=>[0,255,3,t.length,...[...t].map(c=>c.charCodeAt(0))];
 const tracks=[chunk('MTrk',[0,255,81,3,...be(Math.round(6e7/BPM),3),0,255,88,4,4,2,24,8,0,255,47,0])];
 Object.entries(by).forEach(([h,a],ch)=>{const ev=[];a.forEach(n=>{const on=Math.round(n.start*PPQ),off=Math.round((n.start+n.dur)*PPQ);ev.push([on,1,0x90|ch,n.midi,n.vel],[off,0,0x80|ch,n.midi,0])});ev.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
  let t=0;const d=name(names[ch]);d.push(0,0xC0|ch,prog[ch]);ev.forEach(e=>{d.push(...vl(e[0]-t),e[2],e[3],e[4]);t=e[0]});d.push(0,255,47,0);tracks.push(chunk('MTrk',d))});
 return new Uint8Array(chunk('MThd',[...be(1,2),...be(tracks.length,2),...be(PPQ,2)]).concat(...tracks));
}
