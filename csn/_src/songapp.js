// 曲を完成させるアプリ。MODE（'acc'＝弾き語り伴奏／'solo'＝ピアノソロ）と SONG は build_songs.py が前に置く。
// ロール・再生・ヒント・MIDI書出などの共通部分は ui030.js（CSN020準拠）。
if(SONG.bl)BL=SONG.bl;if(SONG.bpm){BPM=SONG.bpm;SPB=60/BPM} // 3拍子など：1拍＝8分音符のときは bpm に8分音符の速さを入れる
const isAcc=(s,d)=>BL===3?(s===0||d>=1.5):(s===0||s===2||d>1.5); // 強拍の音
const ACC=MODE==='acc',BR=SONG.bars,NB=BR.length,SEC=SONG.sections,NS=SEC.length;
// 章：長い曲は章ごとに5 STEPを進める（選んだ内容は曲全体に残る。判定は今の章の小節だけ）
const CHS=(SONG.chapters||[{n:'',first:SONG.first,peak:SONG.peak}]).map((c,i)=>{const ss=SEC.filter(x=>(x.ch||0)===i);return {...c,a:Math.min(...ss.map(x=>x.a)),b:Math.max(...ss.map(x=>x.b))}});
let chap=0;const CH=()=>CHS[chap];
let V=null; // いま開いている区間（8小節ずつ。ALL=この章全体）
const SC=()=>V&&!V.all?V:CH(); // 判定の範囲：開いている8小節だけ（ALL のときは章全体）
const RT={C:0,'C#':1,Db:1,D:2,Eb:3,'D#':3,E:4,F:5,'F#':6,Gb:6,G:7,Ab:8,'G#':8,A:9,Bb:10,B:11};
const QV={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],dim7:[0,3,6,9],add9:[0,4,7,2],M7:[0,4,7,11],sus4:[0,5,7],'6':[0,4,7,9],m6:[0,3,7,9],dim:[0,3,6]};
function cinfo(n){const [a,b]=n.split('/'),m=a.match(/^([A-G][b#]?)(.*)$/),r=(RT[m[1]]+st.tr)%12,iv=QV[m[2]];return {root:r,tones:iv.map(x=>(r+x)%12),bass:b?(RT[b]+st.tr)%12:r,seventh:iv.includes(10)||iv.includes(11)}}
const PN=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'],PNS=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const lab=c=>{const [a,b]=c.split('/'),m=a.match(/^([A-G][b#]?)(.*)$/),N=st.tr?PNS:PN,f=x=>N[(RT[x]+st.tr)%12];return f(m[1])+m[2]+(b?'/'+f(b):'')};
// 右手に使う3音：7thコードは 根音・3度・7度（5度を省く）
const triad=c=>{const k=cinfo(c);return k.seventh?[k.tones[0],k.tones[1],k.tones[3]]:k.tones.slice(0,3)};
const at=(pc,lo)=>lo+((pc-lo)%12+12)%12;
const secOf=i=>SEC.findIndex(s=>i>=s.a&&i<s.b);
const DYNF=[.55,.78,1],DYNL=['p','mf','f'];
const PATN={block:'全音符',off:'裏打ち',beat:'4分刻み',arp:'8分分散'},BASSN={root:'根音',rootfifth:'根音→5度',oct:'オクターブ'};
const LHN={arp3:'分散3音',rep16:'根音の連打',root:'根音',fifth:'根音+5度',oct:'オクターブ',third:'根音+3度',broken:'分散1-5-10',alb:'アルベルティ'};
const INVN=['基本','1転','2転'];
const LH_BASIC=['root','fifth','oct'],LH_ALL=Object.keys(LHN).filter(k=>(k!=='arp3'&&k!=='rep16')||BL===3);
// ---- 状態（STEPをまたいで残る。曲全体で1つ）
const fresh=()=>({tr:0,reg:ACC?1:0,inv:Array(NB).fill(0),pat:Array(NB).fill('block'),bass:Array(NB).fill('root'),lh:Array(NB).fill('root'),fill:Array(NB).fill(0),dbl:Array(NS).fill(0),dyn:Array(NS).fill(1)});
let st=fresh();
const KEY='csn:'+APP;
let showRef=false;
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.song===SONG.id&&s.st&&s.st.inv.length===NB&&s.st.tr!==undefined&&s.st.dyn.length===NS)st=s.st}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({song:SONG.id,st}))}catch(e){}};
// ---- 音符
const MS=i=>BR[i].m.map(([m,s,d])=>[m+st.tr,s,d]);
const mel=i=>MS(i).map(([midi,start,dur])=>({midi,start,dur,hand:'M'}));
const hasM=i=>BR[i].m.length>0;
const refNotes=i=>{const v=VC[vkey()];return v?(v.notes[i]||[]):[]}; // いま選んでいるお手本の、この小節の音（下の「お手本」ブロック）
const base=()=>st.reg===0?48:55;
function voicing(cn,inv,b){const p=triad(cn);let m=at(p[inv%3],b);const o=[m];for(let k=1;k<3;k++){m=at(p[(inv+k)%3],m+1);o.push(m)}return o}
function barNotes(i){
 const out=[],add=(midi,start,dur,hand='L')=>out.push({midi,start,dur,hand}),lowb=ACC?36:(st.reg===0?36:43),M=MS(i);
 for(const [cn,t0,L] of BR[i].c){
  const k=cinfo(cn),r=at(k.bass,lowb),fifth=at((k.root+7)%12,r+1),third=at(k.tones[1],r+1);
  if(ACC){
   const v=voicing(cn,st.inv[i],base()),all=(s,d)=>v.forEach(m=>add(m,s,d,'R')),bs=st.bass[i],p=st.pat[i];
   if(bs==='oct'){add(r,t0,L);add(r+12,t0,L)}else if(bs==='rootfifth'&&L>=2){add(r,t0,L/2);add(fifth,t0+L/2,L/2)}else add(r,t0,L);
   if(p==='block')all(t0,L);
   if(p==='beat')for(let b=0;b<L;b++)all(t0+b,.9);
   if(p==='off')for(let b=1;b<L;b+=2)all(t0+b,.6);
   if(p==='arp')for(let q=0;q<L*2;q++)add(v[[0,1,2,1][q%4]],t0+q*.5,.5,'R');
  }else{
   const t=st.lh[i];
   if(t==='root')add(r,t0,L);
   if(t==='fifth'){add(r,t0,L);add(fifth,t0,L)}
   if(t==='oct'){add(r,t0,L);add(r+12,t0,L)}
   if(t==='third'){add(r,t0,L);add(third,t0,L)}
   if(t==='broken')for(let b=0;b<L;b++)add([r,fifth,third+12,fifth][b%4],t0+b,1);
   if(t==='arp3')[r,fifth,r+12].forEach((m,q)=>add(m,t0+q*.5,.5)); // 根音・5度・オクターブを16分で（「エリーゼのために」の左手の形）
   if(t==='rep16')for(let q=0;q<L*2;q++)add(r,t0+q*.5,.5); // 根音を16分で連打（C部分の左手）
   if(t==='alb')for(let q=0;q<L*2;q++)add([r,fifth,third,fifth][q%4],t0+q*.5,.5);
   if(!M.length)voicing(cn,0,60).forEach(m=>add(m,t0,L,'R')); // イントロなど旋律のない小節は右手で和音
   else if(st.fill[i]){const p=triad(cn);M.forEach(([m,s,d])=>{if(s<t0||s>=t0+L||!isAcc(s,d))return;let n=0;for(let x=m-3;x>=m-11&&n<st.fill[i];x--)if(p.includes(((x%12)+12)%12)){add(x,s,d,'R');n++}})}
  }
 }
 if(!ACC&&st.dbl[secOf(i)])M.forEach(([m,s,d])=>add(m-12,s,d,'R')); // 旋律のオクターブ下を重ねる
 return out;
}
// ---- 判定（決定的なルール。耳で聴いた好みは別に残る）
const TOL=()=>Math.floor((CH().b-CH().a)*.05); // 長い曲では、1〜2小節のはみ出しまでは許す
const bars_=f=>[...Array(NB).keys()].filter(i=>i>=SC().a&&i<SC().b&&f(i)).map(i=>i+1);
const onsets=i=>BR[i].m.length,busy=i=>onsets(i)>=5;
function mud(ns){return ns.some(a=>ns.some(b=>a.start<b.start+b.dur&&b.start<a.start+a.dur&&a.midi<48&&b.midi<48&&b.midi>a.midi&&b.midi-a.midi<5))}
const move=(a,b)=>a.reduce((s,m,k)=>s+Math.abs(m-b[k]),0);
const melMin=i=>Math.min(999,...MS(i).filter(([,s,d])=>isAcc(s,d)).map(n=>n[0]));
function plan(inv,a=0,b=NB){let c=0,prev=null;for(let i=a;i<b;i++)BR[i].c.forEach(x=>{const v=voicing(x[0],inv[i],base());if(prev)c+=move(prev,v);prev=v});return c}
const _bi={},bestInv=()=>_bi[st.reg+':'+st.tr]||(_bi[st.reg+':'+st.tr]=bestInv0());
function bestInv0(){ // 旋律より下で、移動量が最小の転回形（全小節）
 const bs=base(),vo=(i,v)=>BR[i].c.map(x=>voicing(x[0],v,bs)),pen=(i,v)=>hasM(i)&&Math.max(...vo(i,v).flat())>melMin(i)?1000:0,
  int=(i,v)=>{const a=vo(i,v);let c=0;for(let k=1;k<a.length;k++)c+=move(a[k-1],a[k]);return c};
 let dp=[0,1,2].map(v=>({c:pen(0,v)+int(0,v),mv:int(0,v),path:[v]}));
 for(let i=1;i<NB;i++)dp=[0,1,2].map(v=>{const x=vo(i,v),b=dp.map(d=>({c:d.c+move(vo(i-1,d.path[i-1]).slice(-1)[0],x[0]),mv:d.mv+move(vo(i-1,d.path[i-1]).slice(-1)[0],x[0]),path:d.path})).sort((a,b)=>a.c-b.c)[0];return {c:b.c+pen(i,v)+int(i,v),mv:b.mv+int(i,v),path:[...b.path,v]}});
 const b=dp.sort((a,b)=>a.c-b.c)[0];return {cost:b.mv,path:b.path};
}
const WL={rep16:2,arp3:1.5,root:1,fifth:1.5,oct:2,third:1.5,broken:2.5,alb:3},WP={block:1,off:2,beat:3,arp:3};
const hot=i=>{const k=secOf(i),c=CHS[SEC[k].ch||0];return !!c&&c.first!==c.peak&&c.peak===k}; // 盛り上がりの区間：動きが多い・厚くても減点しない
const wBar=i=>ACC?WP[st.pat[i]]:WL[st.lh[i]]+st.fill[i]*.7+(st.dbl[secOf(i)]?2:0);
const wSec=s=>{let t=0;for(let i=SEC[s].a;i<SEC[s].b;i++)t+=wBar(i);return t/(SEC[s].b-SEC[s].a)};
function judge(){
 const out=[],add=(tag,title,grade,text,n=0)=>out.push({tag,title,grade,text,n}),muddy=bars_(i=>mud(barNotes(i)));
 add('low','LOW END',muddy.length?'m':'o',muddy.length?`${muddy.join('・')}小節：C3より下で音の間隔が狭く、濁ります`:'低音は濁りません',muddy.length);
 if(ACC){
  const cost=plan(st.inv,SC().a,SC().b),min=plan(bestInv().path,SC().a,SC().b);
  add('lead','VOICE LEADING',cost<=min*1.25+2?'o':cost<=min*1.8+4?'d':'m',`右手の移動は合計 ${cost} 半音（最小 ${min}）`,Math.max(0,cost-min*1.25-2));
  const cross=bars_(i=>hasM(i)&&Math.max(...barNotes(i).filter(x=>x.hand==='R').map(x=>x.midi))>melMin(i));
  add('space','VOCAL SPACE',cross.length<=TOL()?'o':cross.length<=NB/4?'d':'m',cross.length?`${cross.join('・')}小節：右手の和音が歌のメロディーより上に出ます`:'歌のメロディーが一番上で聞こえます',cross.length);
  const bz=bars_(i=>!hot(i)&&busy(i)&&(st.pat[i]==='arp'||st.pat[i]==='beat'));
  add('dense','DENSITY',bz.length>TOL()?'d':'o',bz.length?`${bz.join('・')}小節：歌が細かいので、伴奏は全音符か裏打ちが合います`:'歌と伴奏の動きの量が合っています',bz.length);
 }else{
  const hit=bars_(i=>{const ns=[...barNotes(i),...mel(i)],r=ns.filter(x=>x.hand!=='L'),l=ns.filter(x=>x.hand==='L');return l.some(a=>r.some(b=>a.start<b.start+b.dur&&b.start<a.start+a.dur&&a.midi>=b.midi))});
  add('hands','HANDS',hit.length?'m':'o',hit.length?`${hit.join('・')}小節：左手と右手の音域がぶつかります`:'左手と右手は分かれています',hit.length);
  const mb=[...Array(NB).keys()].filter(i=>hasM(i)&&i>=SC().a&&i<SC().b),nh=mb.filter(i=>!hot(i)),thick=nh.filter(i=>st.fill[i]===2).length/Math.max(1,nh.length),none=mb.every(i=>!st.fill[i]);
  add('fill','MELODY',thick>.7||(none&&mb.length)?'d':'o',thick>.7?'ほとんどの小節が厚く、旋律が埋もれがちです':(none&&mb.length)?'右手が単音だけです。節目の小節に音を足してみましょう':'厚みに差があり、旋律が聞こえます');
  const bz=bars_(i=>!hot(i)&&busy(i)&&(st.lh[i]==='alb'||st.lh[i]==='broken'));
  add('dense','DENSITY',bz.length>TOL()?'d':'o',bz.length?`${bz.join('・')}小節：旋律が細かいので、左手は伸ばす形が合います`:'旋律と左手の動きの量が合っています',bz.length);
 }
 if(SONG.rhFixed){const bad=bars_(i=>{const r=SONG.ref[i].filter(x=>x[1]===0&&x[0]<60);if(!r.length||!(BR[i].c&&BR[i].c.length))return false;const lo=Math.min(...r.map(x=>x[0]));if(((lo+st.tr-cinfo(BR[i].c[0][0]).root)%12+12)%12!==0)return false;/* 原曲の最低音が根音でない小節は対象外 */const mine=barNotes(i).filter(x=>x.hand==='L'&&x.start===0);return !(mine.length&&((Math.min(...mine.map(x=>x.midi))-lo-st.tr)%12+12)%12===0)});
  add('match','LIKE THE SCORE',bad.length?'d':'o',bad.length?`${bad.join('・')}小節：原曲の左手の最初の音（根音）と違います。左手の音域を「低」にして、根音から始まる形にします`:'左手の最初の音が原曲と同じです',bad.length)}
 const F=CH().first,Pk=CH().peak,d=wSec(Pk)-wSec(F),multi=F!==Pk;
 if(multi)add('contrast','CONTRAST',d>=.5?'o':d>0?'d':'m',d>=.5?`盛り上がり（${SEC[Pk].n}）が最初（${SEC[F].n}）より厚く動きます`:`盛り上がり（${SEC[Pk].n}）を、最初（${SEC[F].n}）より厚く・動きを多くしましょう`,Math.max(0,.5-d)*10);
 const dd=st.dyn[Pk]-st.dyn[F];
 if(!multi)add('dyn','DYNAMICS','o',`${SEC[F].n} の強さは ${DYNL[st.dyn[F]]} です。聴いて、曲に合う強さを選びましょう`);else add('dyn','DYNAMICS',dd>0?'o':dd===0?'d':'m',dd>0?`${SEC[F].n} は ${DYNL[st.dyn[F]]}、${SEC[Pk].n} は ${DYNL[st.dyn[Pk]]}。盛り上がりが大きく聞こえます`:dd===0?`${SEC[F].n} と ${SEC[Pk].n} が同じ強さです。盛り上がりを強く（または最初を弱く）しましょう`:`${SEC[F].n} より ${SEC[Pk].n} が弱くなっています`);
 const L=CH().b-1,calm=ACC?st.pat[L]==='block'||st.pat[L]==='off':['root','fifth','oct'].includes(st.lh[L]);
 if(CH().b===NB)add('ending','ENDING',calm?'o':'d',calm?'最後の小節は静かに終わります':`最後（${L+1}小節）は動かさず、伸ばして終わると終止感が出ます`);
 if(SONG.shift){const ok=st.tr===SONG.shift;add('key','KEY',ok?'o':'d',ok?`原曲のキー（${SONG.keyName}）で仕上がっています`:`ここまでは弾きやすい C で作りました。最後に原曲のキー（${SONG.keyName}）へ移して仕上げます`)}
 return out;
}
// ---- STEP
const D0=(a,b)=>(s,v)=>{};
const STEPS=ACC?[
 {name:'1 コード',bar:['inv'],ctl:['reg'],tags:['lead','space','low'],
  task:'小節ごとに転回形（基本・1転・2転）と右手の音域を選びます。歌のメロディーの下で、前のコードから近い音へなめらかにつなぎます。',
  terms:[['転回形','和音の一番下の音を入れ替えた形（基本・1転・2転）'],['右手の音域','右手で弾く高さの範囲（低・中）']],
  how:'共通する音は同じ高さに残し、ほかの音は一番近い音へ動かします。「聴き比べ」で基本形だけと比べます。',
  demo:[['基本形だけ',(s,v)=>{for(let i=v.a;i<v.b;i++)s.inv[i]=0}],['近い音へつなぐ',(s,v)=>{const p=bestInv().path;for(let i=v.a;i<v.b;i++)s.inv[i]=p[i]}]]},
 {name:'2 パターン',bar:['pat','inv'],ctl:['reg'],tags:['lead','space','low','dense','use','contrast','ending'],
  use:()=>[new Set(st.pat).size>=2,'2種類以上のパターンを使いましょう'],hint:'同じパターンが続くと単調です。Aは全音符や裏打ちで控えめに、盛り上がりは4分刻みや8分分散で動かします。',
  task:'小節ごとに伴奏の動き（全音符・裏打ち・4分刻み・8分分散）を選びます。歌が細かい小節は控えめに、盛り上がりは動きを増やします。',
  terms:[['裏打ち','2拍目と4拍目に和音を弾く形'],['4分刻み','1拍ごとに和音を弾く形'],['8分分散','和音の音を8分音符で1つずつ弾く形']],
  how:'歌が細かい小節は全音符か裏打ち、歌がのびる小節は刻みや分散で動きを足します。',
  demo:[['全音符',(s,v)=>{for(let i=v.a;i<v.b;i++)s.pat[i]='block'}],['8分分散',(s,v)=>{for(let i=v.a;i<v.b;i++)s.pat[i]='arp'}]]},
 {name:'3 ベース',bar:['bass'],tags:['low','use'],
  use:()=>[new Set(st.bass).size>=2,'ベースの形を2種類以上使いましょう'],hint:'コードが変わる所は根音を弾きます。盛り上がりはオクターブ、静かな所は根音だけにすると厚みの差が出ます。',
  task:'左手のベース（根音・根音→5度・オクターブ）を小節ごとに選びます。低い音で濁らないようにします。',
  terms:[['根音','コードのいちばん元になる1音（C なら C）'],['5度','根音から数えて5番目の音（C なら G）'],['オクターブ','同じ名前の、8つ上の音']],
  how:'ベースはコードの一番下の音です。静かな所は根音だけ、盛り上がりはオクターブで厚くします。',
  demo:[['根音だけ',(s,v)=>{for(let i=v.a;i<v.b;i++)s.bass[i]='root'}],['オクターブ',(s,v)=>{for(let i=v.a;i<v.b;i++)s.bass[i]='oct'}]]},
 {name:'4 強弱',bar:[],ctl:['dyn'],tags:['dyn'],
  task:'セクションごとの強さ（p＝小さく、mf＝中くらい、f＝大きく）を決めます。盛り上がりを一番大きくします。',
  terms:[['p','小さく（ピアノ）'],['mf','中くらい（メゾフォルテ）'],['f','大きく（フォルテ）']],
  how:'p → mf → f の順に大きくなります。聴き手は最初と最後の差で盛り上がりを感じます。',
  demo:[['p（小さく）',(s,v)=>{for(let k=secOf(v.a);k<=secOf(v.b-1);k++)s.dyn[k]=0}],['f（大きく）',(s,v)=>{for(let k=secOf(v.a);k<=secOf(v.b-1);k++)s.dyn[k]=2}]]},
 {name:'5 完成',bar:['pat','inv','bass'],ctl:['reg','dyn'],tags:['lead','space','low','dense','use','contrast','dyn','ending'],
  use:()=>[new Set(st.pat).size>=2&&new Set(st.bass).size>=2,'パターンとベースを、それぞれ2種類以上使いましょう'],hint:'パターンとベースに変化があるか確認します。',
  task:'ここまでの選択をすべてまとめて判定します。全項目が ○ になれば完成です。ALL で通しで聴いて、MIDIを書き出せます。',
  terms:[['ALL','曲の全体を通して聴く表示']],
  how:'直したいところは、前のSTEPに戻らなくてもこの画面で変えられます。仕上げは ALL で通して聴きます。',demo:null}]
:SONG.rhFixed?[
 {name:'1 左手の土台',bar:['lh'],lhOpts:LH_BASIC,ctl:['reg'],tags:['use','low','hands'],
  use:()=>[new Set(st.lh).size>=2,'左手の形を2種類以上使いましょう'],hint:'曲の始まりと終わりは根音をしっかり、間は軽くします。',
  task:'右手（メロディー）は原曲のままです。左手を「根音・根音+5度・オクターブ」から小節ごとに選びます。右手とぶつからず、濁らない形にします。',
  terms:[['根音','コードのいちばん元になる1音（Am なら A）'],['5度','根音から数えて5番目の音（A なら E）'],['オクターブ','同じ名前の、8つ上の音']],
  how:'「聴き比べ」で根音だけと5度の厚みを比べます。「お手本」を重ねると、ベートーヴェンの左手が見えます。',
  demo:[['根音だけ',(s,v)=>{for(let i=v.a;i<v.b;i++)s.lh[i]='root'}],['根音+5度',(s,v)=>{for(let i=v.a;i<v.b;i++)s.lh[i]='fifth'}]]},
 {name:'2 左手の動き',bar:['lh'],lhOpts:LH_ALL,ctl:['reg'],tags:['use','low','hands','dense'],
  use:()=>[st.lh.some(x=>x==='arp3'||x==='broken'||x==='alb'),'分散3音・分散1-5-10・アルベルティのどれかを1小節以上使いましょう'],hint:'右手が止まっている拍（小節の頭）に、左手を分散で動かすと、右手と交代で弾いている形になります。',
  task:'左手に動く形を足します。右手が細かい小節は左手を伸ばし、右手が休む拍に左手が動くようにします。',
  terms:[['分散3音','根音・5度・オクターブを16分音符で順に弾く形。「エリーゼのために」の左手'],['アルベルティ','下・上・中・上と16分音符で刻む形']],
  how:'「エリーゼのために」は、右手と左手が交代で分散和音を弾きます。左手は小節の頭の16分音符3つです。',
  demo:[['オクターブ',(s,v)=>{for(let i=v.a;i<v.b;i++)s.lh[i]='oct'}],['分散3音',(s,v)=>{for(let i=v.a;i<v.b;i++)s.lh[i]='arp3'}]]},
 {name:'3 強弱',bar:[],ctl:['dyn'],tags:['dyn'],
  task:'セクションごとの強さ（p・mf・f）を決めます。原曲は最初が pp（とても小さく）です。後半を少し強くします。',
  terms:[['p / mf / f','小さく／中くらい／大きく']],
  how:'p → mf → f の順に大きくなります。この曲は小さな音の中で、ほんの少し強くするだけで山になります。',
  demo:[['p（小さく）',(s,v)=>{for(let k=secOf(v.a);k<=secOf(v.b-1);k++)s.dyn[k]=0}],['f（大きく）',(s,v)=>{for(let k=secOf(v.a);k<=secOf(v.b-1);k++)s.dyn[k]=2}]]},
 {name:'4 原曲と比べる',bar:['lh'],lhOpts:LH_ALL,ctl:['reg'],tags:['match','low','hands'],
  task:'ベートーヴェンの左手（お手本）と比べます。「お手本を重ねて表示」して、左手の最初の音（根音）をそろえます。',
  terms:[['お手本','原曲の左手。灰色で重ねて表示し、▶で聴ける']],
  how:'原曲の左手は、小節の頭に根音（Am は A2、E7 は E2）を弾きます。左手の音域を「低」にし、根音から始まる形を選びます。',
  demo:null},
 {name:'5 完成',bar:['lh'],lhOpts:LH_ALL,ctl:['reg','dyn'],tags:['use','low','hands','dense','dyn','ending','match'],
  use:()=>[st.lh.some(x=>x==='arp3'||x==='broken'||x==='alb')&&new Set(st.lh).size>=2,'左手の形を2種類以上、動く形を1小節以上使いましょう'],hint:'左手の形に変化があり、動く形が1か所以上あるか確認します。',
  task:'ここまでの選択をまとめて判定します。全項目が ○ になれば完成です。ALL で通して聴いて、MIDIを書き出せます。',
  terms:[['ALL','曲の全体を通して聴く表示']],
  how:'直したいところは、前のSTEPに戻らなくてもこの画面で変えられます。',demo:null}]
:[
 {name:'1 左手の土台',bar:['lh'],lhOpts:LH_BASIC,ctl:['reg'],tags:['use','low','hands'],
  use:()=>[new Set(st.lh).size>=2,'左手の形を2種類以上使いましょう'],hint:'小節ごとに形を変えます。始まりと盛り上がりは厚め（オクターブ）、間は軽めにすると流れが出ます。',
  task:'左手を「根音・根音+5度・オクターブ」から小節ごとに選びます。濁らず、右手とぶつからない形にします。',
  terms:[['根音','コードのいちばん元になる1音（C なら C）'],['5度','根音から数えて5番目の音（C なら G）'],['オクターブ','同じ名前の、8つ上の音']],
  how:'左手は1音か2音から始めます。「聴き比べ」で根音だけと5度の厚みを比べます。',
  demo:[['根音だけ',(s,v)=>{for(let i=v.a;i<v.b;i++)s.lh[i]='root'}],['根音+5度',(s,v)=>{for(let i=v.a;i<v.b;i++)s.lh[i]='fifth'}]]},
 {name:'2 左手の動き',bar:['lh'],lhOpts:LH_ALL,ctl:['reg'],tags:['use','low','hands','dense'],
  use:()=>[st.lh.some(x=>x==='broken'||x==='alb'),'分散かアルベルティを1小節以上使いましょう'],hint:'旋律が伸びている小節に、分散1-5-10かアルベルティを入れます。',
  task:'左手に分散の形を足します。旋律の細かさに合わせて動きを選びます。',
  terms:[['分散','和音の音を同時ではなく順に弾く形'],['分散1-5-10','根音・5度・1オクターブ上の3度を順に弾く'],['アルベルティ','下・上・中・上と8分音符で刻む形']],
  how:'旋律が長い音の小節は左手を分散で動かし、細かい小節は伸ばします。',
  demo:[['オクターブ',(s,v)=>{for(let i=v.a;i<v.b;i++)s.lh[i]='oct'}],['分散1-5-10',(s,v)=>{for(let i=v.a;i<v.b;i++)s.lh[i]='broken'}]]},
 {name:'3 右手の厚み',bar:['fill'],tags:['fill','hands','low'],
  task:'旋律の下に足すコードの音の数（0・1・2）を小節ごとに選びます。',
  terms:[['厚み','同時に鳴らす音の数。旋律の下にコードの音を0〜2個足す']],
  how:'右手は旋律が一番上です。足す音は始まり・盛り上がり・終わりの小節を中心にします。',
  demo:[['単音',(s,v)=>{for(let i=v.a;i<v.b;i++)s.fill[i]=0}],['2音を足す',(s,v)=>{for(let i=v.a;i<v.b;i++)s.fill[i]=2}]]},
 {name:'4 盛り上げる',bar:['lh','fill'],lhOpts:LH_ALL,ctl:['dbl'],tags:['contrast','hands','low'],
  task:'盛り上がりのセクションを、オクターブ重ね・左手の形・右手の厚みで厚くします。最初のセクションより動きも音数も多くします。',
  terms:[['オクターブ重ね','旋律の1オクターブ下に同じ音を足す。ピアノ編曲の定番の盛り上げ方']],
  how:'いつも重ねると効果が薄れます。盛り上がりのセクションだけに使います。',
  demo:[['重ねない',(s,v)=>{for(let k=secOf(v.a);k<=secOf(v.b-1);k++)s.dbl[k]=0}],['オクターブ重ね',(s,v)=>{for(let k=secOf(v.a);k<=secOf(v.b-1);k++)s.dbl[k]=1}]]},
 {name:'5 強弱と完成',bar:['lh','fill'],lhOpts:LH_ALL,ctl:['reg','dbl','dyn'],tags:['use','low','hands','dense','fill','contrast','dyn','ending'],
  use:()=>[new Set(st.lh).size>=2&&st.lh.some(x=>x==='broken'||x==='alb'),'左手に2種類以上の形と、分散・アルベルティを使いましょう'],hint:'左手の形に変化があり、動く形が1か所以上あるか確認します。',
  task:'セクションごとの強さ（p・mf・f）を決めて、全項目を判定します。全項目が ○ になれば完成です。ALL で通しで聴いて、MIDIを書き出せます。',
  terms:[['p / mf / f','小さく／中くらい／大きく']],
  how:'直したいところは、前のSTEPに戻らなくてもこの画面で変えられます。仕上げは ALL で通して聴きます。',
  demo:[['p（小さく）',(s,v)=>{for(let k=secOf(v.a);k<=secOf(v.b-1);k++)s.dyn[k]=0}],['f（大きく）',(s,v)=>{for(let k=secOf(v.a);k<=secOf(v.b-1);k++)s.dyn[k]=2}]]}];
const HINTS=ACC?{
 key:'曲のキーを C から原曲のキーに替えます。黒鍵が増えても、形（転回形・パターン）はそのままです。',
 lead:'共通する音は同じ高さに残し、ほかの音は一番近い音へ動かします。転回形（基本・1転・2転）を小節ごとに選びます。',
 space:'右手の和音は歌のメロディーより下に置きます。ぶつかるときは右手の音域を「低」にするか、転回形を変えます。',
 low:'C3より下では、3度のような狭い間隔は濁ります。低い音は根音・5度・オクターブにします。',
 dense:'歌が細かい小節（5音以上）は全音符か裏打ちで控えめに。歌がのびる小節は、刻みや分散で動きを足します。',
 contrast:'Aは控えめに、盛り上がりは刻みや分散で動きを増やします。セクションの対比が曲の起伏になります。',
 dyn:'p → mf → f。最初は控えめに、盛り上がりを一番大きくします。',
 ending:'最後の小節は全音符で静かに終わると、終止感が出ます。'}
:{
 key:'曲のキーを C から原曲のキーに替えます。黒鍵が増えても、形（左手の形・右手の厚み）はそのままです。',
 low:'C3より下では、3度のような狭い間隔は濁ります。根音だけ・5度・オクターブにするか、左手の音域を上げます。',
 hands:'左手の上の音が右手の下の音より高くならないようにします。左手を低い音域にするか、形を変えます。',
 fill:'右手は旋律が一番上。下に足す音は節目（始まり・盛り上がり・終わり）を中心にします。0・1・2音を小節ごとに使い分けます。',
 dense:'旋律が細かい小節は左手を伸ばし、旋律が長い音の小節は分散で動かします。',
 contrast:'盛り上がりのセクションを、左手の形・右手の厚み・オクターブ重ねで厚くします。',
 dyn:'p → mf → f。最初は控えめに、盛り上がりを一番大きくします。',
 ending:'最後の小節は左手を伸ばして、静かに終わると終止感が出ます。',
 match:'原曲の左手は、小節の頭にコードの根音を弾きます。左手の音域を「低」にして、根音から始まる形を選びます。'};
if(SONG.shift){const L=STEPS[STEPS.length-1];L.tags=[...L.tags,'key'];L.ctl=[...L.ctl,'tr']}
let step=0;
const SV=SEC.flatMap(s=>{const n=s.b-s.a,k=Math.ceil(n/8),w=n/k;return Array.from({length:k},(_,j)=>({a:s.a+j*w,b:s.a+(j+1)*w,n:k>1?`${s.n} ${j+1}/${k}`:s.n,c:s.ch||0}))}); // 8小節を超える区間は前半・後半に分けて表示
const ALLS=CHS.map((c,i)=>({a:c.a,b:c.b,all:true,n:CHS.length>1?'ALL（この章）':'ALL（通し）',c:i})),WHOLE={a:0,b:NB,all:true};
const PATH=[];CHS.forEach((_,c)=>STEPS.forEach((S,k)=>{SV.filter(v=>v.c===c).forEach(v=>PATH.push({c,k,v}));if(k===STEPS.length-1)PATH.push({c,k,v:ALLS[c]})}));
const P=()=>STEPS[step];
const results=()=>{const S=P(),r=judge();if(S.use&&(V.all||V.b-V.a>=2)){const [ok,t]=S.use();r.unshift({tag:'use',title:'VARIATION',grade:ok?'o':'m',text:ok?'形の変化がついています':t})}const F=CH().first,Pk=CH().peak;return r.filter(x=>S.tags.includes(x.tag)).filter(x=>V.all||(!['contrast','ending','key'].includes(x.tag)&&(x.tag!=='dyn'||F===Pk||[F,Pk].includes(secOf(V.a)))))};
const score=()=>results().reduce((a,x)=>a+(x.grade==='o'?0:(x.grade==='d'?1000:2000)+x.n),0);
const allOk=()=>results().every(x=>x.grade==='o');
// ---- 解答例：このSTEPで選べるものだけを変えて、全項目○になる組み合わせを探す
// このSTEPで選べるものの一覧：[setter, 値の候補, 説明文を作る関数, 小節番号（なければ-1）]
function buildVars(S){
 const vars=[],bv=S.bar||[],cv=S.ctl||[];
 const each=(n,vals,f,lab,ok0=()=>true)=>{const ok=i=>ok0(i)&&(n===NB?(i>=SC().a&&i<SC().b):((SEC[i].ch||0)===chap));for(let i=0;i<n;i++)if(ok(i))vars.push([v=>f(i,v),vals,v=>lab(i,v),i,n])};
 if(cv.includes('reg'))vars.push([v=>st.reg=v,[0,1],v=>`${ACC?'右手':'左手'}の音域を「${v?'中':'低'}」に`,-1]);
 if(cv.includes('tr'))vars.push([v=>st.tr=v,[0,SONG.shift],v=>`曲のキーを ${v?SONG.keyName:'C'} に`,-1]);
 const B_=i=>`${i+1}小節の`;
 if(ACC){
  if(bv.includes('inv'))each(NB,[0,1,2],(i,v)=>st.inv[i]=v,(i,v)=>`${B_(i)}転回形を「${INVN[v]}」に`);
  if(bv.includes('pat'))each(NB,Object.keys(PATN),(i,v)=>st.pat[i]=v,(i,v)=>`${B_(i)}伴奏を「${PATN[v]}」に`);
  if(bv.includes('bass'))each(NB,Object.keys(BASSN),(i,v)=>st.bass[i]=v,(i,v)=>`${B_(i)}ベースを「${BASSN[v]}」に`);
 }else{
  if(bv.includes('lh'))each(NB,S.lhOpts,(i,v)=>st.lh[i]=v,(i,v)=>`${B_(i)}左手を「${LHN[v]}」に`,i=>BR[i].c.length>0);
  if(bv.includes('fill'))each(NB,[0,1,2],(i,v)=>st.fill[i]=v,(i,v)=>`${B_(i)}右手に足す音を ${v} 個に`,hasM);
  if(cv.includes('dbl'))each(NS,[0,1],(k,v)=>st.dbl[k]=v,(k,v)=>`${SEC[k].n} のオクターブ重ねを「${v?'あり':'なし'}」に`,k=>!SEC[k].intro);
 }
 if(cv.includes('dyn'))each(NS,[0,1,2],(k,v)=>st.dyn[k]=v,(k,v)=>`${SEC[k].n} の強さを ${DYNL[v]} に`);
 return vars;
}
function solve(){for(let k=0;k<4;k++)if(solve0(k<3))return true;return false} // 乱数の運が悪い場合に備えて数回やり直す
function solve0(fixReg){ // fixReg：ほかの章で決めた「音域」は動かさずに探す
 const S=P(),R=a=>a[Math.floor(Math.random()*a.length)],bv=S.bar||[];let vars=buildVars(S);if(fixReg)vars=vars.filter(v=>v[3]!==-1||/キー/.test(v[2](0)));
 const copy=()=>JSON.parse(JSON.stringify(st)),keep=copy();
 for(let t=0;t<30;t++){
  if(t>0){st=JSON.parse(JSON.stringify(keep));vars.forEach(([f,vals])=>f(R(vals)));if(ACC&&bv.includes('inv'))st.inv=bestInv().path.slice()}
  let best=score();
  for(let pass=0;pass<4&&!allOk();pass++){ // 1つずつ、全部の値を試して一番よいものを残す
   const order=vars.slice().sort(()=>Math.random()-.5);let moved=false;
   for(const [f,vals] of order){if(allOk())break;let bv_=null,bs=best;const kp=copy();
    for(const v of vals){st=JSON.parse(JSON.stringify(kp));f(v);const sc=score();if(sc<bs){bs=sc;bv_=v}}
    st=kp;if(bv_!==null){f(bv_);best=bs;moved=true}}
   if(!moved)break}
  if(allOk())return true;
 }
 st=keep;return false;
}
// 「次の1手」：いま見ている区間で、いちばん判定がよくなる1か所の変更を探す
let nudgeMove=null;
function nudge(){
 const S=P(),vars=buildVars(S),kp=JSON.parse(JSON.stringify(st)),base0=score();let best=null;
 if(allOk()){nudgeMove=null;return null}
 const inView=([,,,i,n])=>i<0||V.all||(n===NB?(i>=V.a&&i<V.b):(secOf(V.a)===i));
 for(const [f,vals,lab,i,n] of vars){if(!inView([0,0,0,i,n]))continue;
  for(const v of vals){st=JSON.parse(JSON.stringify(kp));f(v);const sc=score();if(sc<base0&&(!best||sc<best.sc)){const k=JSON.stringify(st);if(k!==JSON.stringify(kp))best={sc,f,v,text:lab(v)}}}}
 st=kp;nudgeMove=best;return best;
}
// ---- 音高ごとの音量補正：メロディーが跳躍したとき、高い音ほど大きく／低い音ほど小さく聞こえて音色が変わったように感じるのを防ぐ。
// 合成音（三角波＋2倍音）のA特性音量を音高ごとに計算し、C4(60)の音量にそろえる（下げは最大−6 dB、上げは最大+3 dBまで）。メロディーは和音より小さく鳴らしているので、デモ音量の基準（RMS −18／ピーク −6 dBFS）は超えない。
const AW=f=>{const q=f*f,r=12194**2*q*q/((q+20.6**2)*Math.sqrt((q+107.7**2)*(q+737.9**2))*(q+12194**2));return 20*Math.log10(r)+2};
const LA=m=>{const f=440*2**((m-69)/12);let s=0;const add=(fr,a)=>{if(fr<20000)s+=(a*10**(AW(fr)/20))**2/2};for(let k=1;k<=39;k+=2)add(f*k,.8106/(k*k));add(2*f,.25);return 10*Math.log10(s)};
const PC=[...Array(128).keys()].map(m=>{const d=Math.max(-6,Math.min(3,LA(60)-LA(m)));return 10**(d/20)}),pcomp=m=>PC[Math.max(0,Math.min(127,Math.round(m)))];
// ---- 音源（実サンプル）：csn-sound.js があれば、和音・お手本はピアノの実サンプルで鳴らす。メロディーは合成音のまま（歌の代わりのシンセメロ）。
// 読み込み中・サンプルなしのときは従来の合成音。共通モジュール：compose-apps/sound/module/
let snd=null,proxy=null,pdest=null;
const SK=%SK%; // 合成音とサンプルの音量（RMS）をそろえる係数（実測）
let sndP=null;
function sndInit(){if(snd||typeof CSNSound==='undefined'||!ac)return;proxy=ac.createGain();
 const o=typeof CSN_SND_MAN!=='undefined'?{manifest:CSN_SND_MAN,embedded:CSN_SND_EMB}:{base:typeof CSN_SND_BASE!=='undefined'?CSN_SND_BASE:'snd/'};snd=CSNSound.create(ac,proxy,o);sndP=snd.use(['piano'])}
// 公開版：画面が出てから、ピアノ音源（約2MB）を先に取り寄せて保存しておく（読み込み中は合成音で鳴る）。通信量を抑える設定のときは取り寄せない
if(typeof CSN_SND_BASE!=='undefined'&&typeof CSNSound!=='undefined'&&!(navigator.connection&&navigator.connection.saveData))addEventListener('load',()=>(window.requestIdleCallback||setTimeout)(async()=>{try{const m=(await(await fetch(CSN_SND_BASE+'manifest.json')).json()).piano;await Promise.all(Object.values(m.notes).map(f=>fetch(CSN_SND_BASE+m.dir+'/'+f)))}catch(e){}}))
function pn(ctx,dest,t,dur,x,amp){
 if(x.hand==='M'||!snd||ctx!==ac||snd.mode==='synth'){note(ctx,dest,t,dur,x.midi,amp);return}
 const st_=snd.status().piano;if(!st_||st_.state!=='ready'){note(ctx,dest,t,dur,x.midi,amp);return}
 if(dest!==pdest){try{proxy.disconnect()}catch(e){}proxy.connect(dest);pdest=dest}
 snd.note(t,dur,x.midi,Math.min(1,amp*SK*(1+Math.max(0,x.midi-72)/24)),'piano')}
{const _r=ready;ready=async()=>{await _r();sndInit();if(sndP){await Promise.race([sndP,new Promise(r=>setTimeout(r,4000))])}};const _s=stop;stop=()=>{_s();if(snd)snd.stopAll()}}
// ---- お手本（別解）：お手本は1つではなく、弾き方・コードの違う例を選んで聴き比べる
// orig=もとの演奏／basic=基本に忠実／judge=アプリの判定に忠実（全項目★5）／flow=動きのあるアレンジ（リハモ版はCSN020のコード付けへ移した）
let vcur=SONG.ref?'orig':'basic',refOn=false;const VC={},vkey=()=>vcur+':'+st.tr+':'+st.reg;
const VARS=()=>[...(SONG.ref?[['orig',SONG.id==='elise'?'原曲どおり（ベートーヴェンの左手）':'作曲者のアレンジ（v3のピアノ）']]:[]),['basic','基本に忠実'],['judge','アプリの判定に忠実'],['flow','動きのあるアレンジ']];
const PKS=()=>new Set(CHS.map(c=>c.peak));
function mkState(kind){
 const s=fresh();s.tr=st.tr;s.reg=st.reg;const pk=PKS(),k=st;st=s;
 try{
  CHS.forEach(c=>{SEC.forEach((x,j)=>{if((x.ch||0)===CHS.indexOf(c))s.dyn[j]=x.intro?0:j===c.peak?2:1})});
  if(kind==='basic'){
   if(ACC){s.inv=bestInv().path.slice()}
   else for(let i=0;i<NB;i++)s.lh[i]=pk.has(secOf(i))?'fifth':'root'}
  if(kind==='flow'){
   if(ACC){s.inv=bestInv().path.slice();for(let i=0;i<NB;i++){const p=pk.has(secOf(i));s.pat[i]=busy(i)?'off':p?'arp':'beat';s.bass[i]=p?'oct':'rootfifth'}}
   else for(let i=0;i<NB;i++){const p=pk.has(secOf(i));s.lh[i]=!BR[i].c.length?'root':BL===3?(p?'alb':'arp3'):busy(i)?'oct':p?'alb':'broken';s.fill[i]=SONG.rhFixed||!hasM(i)?0:(p?2:1);}
   if(!SONG.rhFixed&&!ACC)CHS.forEach(c=>{if(!SEC[c.peak].intro)s.dbl[c.peak]=1})}
 }finally{st=k}
 return s}
function solveAll(s){ // 判定に忠実：各章の最後のSTEPの解答例（REVEAL）をつなぐ
 const k={st,chap,step,V};st=s;try{for(let c=0;c<CHS.length;c++){chap=c;step=STEPS.length-1;V=ALLS[c];solve()}return st}finally{const r=st;st=k.st;chap=k.chap;step=k.step;V=k.V;s=r}}
function withVar(s,chm,fn){const k=st,kc=BR.map(b=>b.c);st=s;if(chm)chm.forEach((c,i)=>BR[i].c=c);try{return fn()}finally{st=k;BR.forEach((b,i)=>b.c=kc[i])}}
function varScore(s,chm){return withVar(s,chm,()=>{const k={chap,step,V};let sum=0,n=0;try{for(let c=0;c<CHS.length;c++){chap=c;step=STEPS.length-1;V=ALLS[c];results().forEach(x=>{sum+=STAR(x);n++})}}finally{chap=k.chap;step=k.step;V=k.V}return Math.round(sum/Math.max(1,n)*20)})}
const VP={}; // 作成中のお手本（同じものを二重に作らず、待っている処理にも同じ結果を返す）
function ensureVar(){const key=vkey();if(VC[key])return Promise.resolve(VC[key]);return VP[key]||(VP[key]=buildVar(key).finally(()=>{delete VP[key]}))}
// 重ね表示・学習モードで必要なお手本が未作成なら、作ってから描き直す（表示と演奏がずれないように）
function needVar(){if((showRef||(learnOn&&lsrc==='ref'))&&!VC[vkey()]){const k=vkey();ensureVar().then(()=>{if(k===vkey()){render();if(learnOn)draw(null)}})}}
async function buildVar(key){
 $('#alt').textContent='お手本を作っています…';await new Promise(r=>setTimeout(r,30));
 try{let v;
  if(vcur==='orig')v={notes:SONG.ref.map(r=>r.map(([m,s,d])=>({midi:m+st.tr,start:s,dur:d,hand:'G'}))),desc:SONG.id==='elise'?'ベートーヴェンが書いた左手。アプリの判定とは別物なので、判定では△になる小節もあります':'REAPERの「ピアノ弾き語り_v3」のピアノ。作曲者本人の演奏データで、アプリの判定の対象ではありません'};
  else{let s=mkState(vcur==='judge'?'basic':vcur),chm=null,desc='';
   if(vcur==='judge'){s=solveAll(s);desc='全項目が★5になる組み合わせ（REVEALの解答例と同じ考え方）です。機械的に選ぶので、音楽的に最高とは限りません'}
   if(vcur==='basic')desc=ACC?'全音符を、メロディーの下で動きが小さい転回形で。根音のベースだけの、いちばん基本の形です':'左手は根音（盛り上がりは根音+5度）だけ。まず基本をおさえたい人向けの形です';
   if(vcur==='flow')desc=ACC?'盛り上がりは8分分散とオクターブのベース、歌が細かい所は裏打ち。動きで起伏をつけた例です':'左手は分散和音、盛り上がりはアルベルティとオクターブ重ね。動きで起伏をつけた例です';
   const notes=withVar(s,chm,()=>BR.map((_,i)=>barNotes(i).map(x=>({...x,hand:'G'}))));
   v={notes,desc,score:varScore(s,chm),chm}}
  VC[key]=v;return v}finally{if($('#alt').textContent==='お手本を作っています…')$('#alt').textContent=''}}
// お手本の操作は、ロールの下の「表示」の行（MELODY／CHORDS）と、その下の「お手本」の行に置く。理由：お手本は編集ではなく見比べる道具なので、編集の行（上）とは分け、CSN020共通の「表示切替はロールの下」に合わせる。
const RB=document.createElement('div');RB.className='row';RB.id='refbar';RB.style.cssText='align-items:center;gap:6px;margin-top:6px;padding:6px 8px;border:1px solid var(--line,#2B3542)';
{const row=$('#mel').parentElement;row.after(RB);
 row.insertAdjacentHTML('beforeend','<button id="refshow" title="お手本の音を白い枠線で、ロールに重ねます">お手本を重ねる</button><button id="learnbtn" title="縦に流れるピアノロールと楽譜で、実際の演奏をイメージします">📖 学習モード</button><span id="reflg" style="font-size:12px;color:var(--sub);align-self:center;margin-left:6px"></span>');
 $('#refshow').onclick=()=>{showRef=!showRef;render()};$('#learnbtn').onclick=toggleLearn}
function refBarUpdate(){
 const v=VC[vkey()],sel=VARS().map(([k,t])=>`<option value="${k}" ${k===vcur?'selected':''}>${t}</option>`).join('');
 RB.innerHTML=`<span class="lbl" style="margin:0 4px">お手本</span><select id="vsel" aria-label="お手本の種類">${sel}</select><button id="refplay">${refOn?'■ 止める':'▶ お手本を聴く'}</button>
 <div id="vdesc" style="flex-basis:100%;font-size:12px;line-height:1.6;color:var(--sub);margin:2px 2px 0">${v?v.desc+(v.score!=null?`。このアプリの判定では <b style="color:var(--text)">${v.score}点</b>`:''):'（「お手本を聴く」か「お手本を重ねる」を押すと作ります）'}<br><b style="color:var(--text)">正解は1つではありません。</b>お手本が正解とは限らず、お手本と違っても判定が★5なら立派な正解です。</div>`;
 $('#vsel').onchange=async e=>{e.target.blur();vcur=e.target.value;stop();await ensureVar();render()};
 $('#refplay').onclick=()=>refOn?stop():playRef();
 $('#refshow').classList.toggle('sel',showRef);$('#learnbtn').classList.toggle('sel',learnOn);$('#reflg').textContent=showRef?'白い枠＝お手本の音':''}
async function playRef(){ // お手本を、いま開いている区間だけ聴く。自分のPLAYとは同時に鳴らさない（始める前に止める）
 stop();const my=token;await ready();const v=await ensureVar();if(my!==token)return;render();refOn=true;bus=ac.createGain();bus.connect(ac.destination);const t=ac.currentTime+.1;
 for(let i=V.a;i<V.b;i++){const o=(i-V.a)*BL;if(showM)mel(i).forEach(x=>pn(ac,bus,t+(o+x.start)*SPB,x.dur*SPB*.92,x,MEL*.9*pcomp(x.midi)));refNotes(i).forEach(x=>pn(ac,bus,t+(o+x.start)*SPB,x.dur*SPB*.92,x,.045*DYNF[st.dyn[secOf(i)]]/ .78))}
 const b=$('#refplay');if(b)b.textContent='■ 止める';$('#alt').textContent=`お手本「${VARS().find(x=>x[0]===vcur)[1]}」を鳴らしています。自分のデータはPLAYで聴いて比べましょう`;
 setTimeout(()=>{if(my===token&&refOn)stop()},((V.b-V.a)*BL*SPB+1.2)*1000)}
{const _s2=stop;stop=()=>{_s2();if(refOn){refOn=false;const b=document.querySelector('#refplay');if(b)b.textContent='▶ お手本を聴く'}};const _p=play;play=()=>{stop();return _p()}}
// ---- 聴き比べ
let asked=null;
function demoNotes(fn){
 const keep=st;st=JSON.parse(JSON.stringify(st));const v=V.all?SV.find(x=>x.a===SEC[CH().first].a):V;fn(st,v);const out=[];
 for(let i=v.a;i<v.b;i++)[...barNotes(i),...mel(i)].forEach(x=>out.push({...x,start:x.start+(i-v.a)*BL,d:DYNF[st.dyn[secOf(i)]]}));st=keep;return out;
}
async function sound(k){const ns=demoNotes(P().demo[k][1]);stop();const my=token;await ready();if(my!==token)return;bus=ac.createGain();bus.connect(ac.destination);const t=ac.currentTime+.08;
 ns.forEach(x=>pn(ac,bus,t+x.start*SPB,x.dur*SPB*.92,x,x.hand==='M'?MEL*x.d*pcomp(x.midi):.045*x.d))}
function demoRow(){const d=P().demo;$('#demo').innerHTML=d?`<span class="lbl">聴き比べ</span><button data-demo="0">${d[0][0]}</button><button data-demo="1">${d[1][0]}</button><button id="quiz" title="どちらかをランダムに鳴らします。聞き分けてみましょう">？どっち（クイズ）</button>${asked===null?'':`<button data-ans="0">${d[0][0]}だ</button><button data-ans="1">${d[1][0]}だ</button>`}`:'';
 if(!d)return;document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>sound(+b.dataset.demo));
 $('#quiz').onclick=()=>{if(asked===null)asked=Math.random()<.5?0:1;sound(asked);demoRow()};
 document.querySelectorAll('[data-ans]').forEach(b=>b.onclick=()=>{$('#alt').textContent=(+b.dataset.ans===asked?'○ 正解。':'× ちがいます。')+`鳴ったのは「${d[asked][0]}」です。`;asked=null;demoRow()})}
// ---- 画面
const btn=(k,i,v,t,on)=>`<button data-k="${k}" data-i="${i}" data-v="${v}" class="${on?'sel':''}">${t}</button>`;
const seg=(label,k,i,opts,cur)=>`<div class="seg"><span class="lbl">${label}</span>${opts.map(([v,t])=>btn(k,i,v,t,String(cur)===String(v))).join('')}</div>`;
const barHTML=i=>{const S=P(),bv=S.bar;if(!BR[i].c.length)return `<div class="bar four"><span class="n">${i+1}</span><span class="ch">—</span><span class="sl">左手は休み（弱起）</span></div>`;let h=`<span class="n">${i+1}</span><span class="ch">${BR[i].c.map(c=>lab(c[0])).join(' ')}</span>`;
 const row=(label,k,opts,cur)=>`<span class="sl">${label}</span>`+Object.entries(opts).map(([v,t])=>btn(k,i,v,t,cur===v)).join('');
 if(bv.includes('pat'))h+=row('伴奏','pat',PATN,st.pat[i]);
 if(bv.includes('inv'))h+=`<span class="sl">転回形</span>`+INVN.map((t,v)=>btn('inv',i,v,t,st.inv[i]===v)).join('');
 if(bv.includes('bass'))h+=row('ベース','bass',BASSN,st.bass[i]);
 if(bv.includes('lh'))h+=row('左手','lh',Object.fromEntries(S.lhOpts.map(v=>[v,LHN[v]])),st.lh[i]);
 if(bv.includes('fill'))h+=`<span class="sl">右手に足す音</span><span style="display:flex;gap:2px">${[0,1,2].map(v=>`<button data-k="fill" data-i="${i}" data-v="${v}" class="${st.fill[i]===v?'sel':''}" style="flex:1">${v}</button>`).join('')}</span>`;
 return `<div class="bar four">${h}</div>`};
let RNG=[36,76];
function render(){
 const S=P(),cv=S.ctl||[];let ed='<div class="seg" id="demo"></div>';
 
 ed+='<div class="seg"><button id="nudge" title="いま見ている区間で、判定がいちばんよくなる1か所を教えます">次の1手</button></div>';
 if(cv.includes('tr'))ed+=seg('曲のキー','tr',0,[[0,'C（練習用）'],[SONG.shift,SONG.keyName+'（原曲）']],st.tr);
 if(cv.includes('reg'))ed+=seg(ACC?'右手の音域':'左手の音域','reg',0,[[0,'低'],[1,'中']],st.reg);
 if(!V.all){const k0=secOf(V.a);
  if((SEC[k0].like!==undefined||SEC[k0].src)&&(S.bar.length||cv.includes('dyn'))){const nm=SEC[k0].srcName||SEC[SEC[k0].like].n;ed+=`<div class="seg"><button data-k="copy" data-i="${k0}" data-v="0" title="${nm}の選択をこの区間にコピーします">↻ ${nm}と同じにする</button></div>`}
  if(cv.includes('dyn'))ed+=seg(`強さ（${SEC[k0].n}）`,'dyn',k0,[[0,'p'],[1,'mf'],[2,'f']],st.dyn[k0]);
  if(cv.includes('dbl')&&!SEC[k0].intro)ed+=seg(`オクターブ重ね（${SEC[k0].n}）`,'dbl',k0,[[0,'なし'],[1,'あり']],st.dbl[k0])}
 $('#ed').innerHTML=ed;demoRow();
 refBarUpdate();if(learnOn)learnBuild();needVar();
 $('#nudge').onclick=showNudge;
 const n=V.b-V.a;$('#bars').style.display=V.all?'none':'';
 if(!V.all){$('#bars').style.gridTemplateColumns=`repeat(${n},minmax(0,1fr))`;$('#bars').innerHTML=Array.from({length:n},(_,k)=>barHTML(V.a+k)).join('')}
 const a=[...Array(NB).keys()].flatMap(i=>[...barNotes(i),...mel(i)].map(x=>x.midi));RNG=[Math.min(36,...a)-1,Math.max(76,...a)+1];
 draw();
}
function dirty(){clearRes(P().tags.length);render();record();save()}
document.querySelector('.rol').addEventListener('click',e=>{const b=e.target.closest('button[data-k]');if(!b)return;const d=b.dataset,i=+d.i;stop();
 const v=d.k==='pat'||d.k==='bass'||d.k==='lh'?d.v:+d.v;
 if(d.k==='copy'){const A=SEC[i],B=A.src?{a:A.src[0],b:A.src[1]}:SEC[A.like];if(A.b-A.a===B.b-B.a){for(const a of ['inv','pat','bass','lh','fill'])for(let j=0;j<A.b-A.a;j++)st[a][A.a+j]=st[a][B.a+j];if(A.like!==undefined){st.dyn[i]=st.dyn[A.like];st.dbl[i]=st.dbl[A.like]}}}
 else if(d.k==='reg'||d.k==='tr')st[d.k]=v;else st[d.k][i]=v;dirty()});
const UI={get:()=>JSON.parse(JSON.stringify(st)),set:v=>{st=v;clearRes(P().tags.length);render();save()},bars:()=>V.b-V.a,
 view:i=>[...(showRef?refNotes(V.a+i):[]),...UI.notes(i)],
 notes:i=>[...barNotes(V.a+i),...mel(V.a+i)].map(x=>({...x,vel:Math.round((x.hand==='M'?[72,92,110]:[54,72,90])[st.dyn[secOf(V.a+i)]])})),range:()=>RNG};
// 音の大きさは STEP 4/5 の強弱（p/mf/f）で変わる。f が従来の最大（RMS −18 dBFS以下／ピーク −6 dBFS以下）
function schedBar(ctx,dest,t0,i){const d=DYNF[st.dyn[secOf(V.a+i)]],all=UI.notes(i),acc=all.filter(x=>x.hand!=='M'),most=Math.max(1,...acc.map(a=>acc.filter(b=>b.start<=a.start&&a.start<b.start+b.dur).length)),amp=Math.min(.07,.2/most)*d;
 all.forEach(x=>{if(x.hand==='M'?showM:showC)pn(ctx,dest,t0+x.start*SPB,x.dur*SPB*.92,x,x.hand==='M'?MEL*d*pcomp(x.midi):amp)})}
const _exp=exportMidi;exportMidi=async()=>{ // 書き出しは常に曲全体。CSNMidi があれば、パート別トラックの全体MIDI＋パート別MIDIをZIPで
 if(typeof CSNMidi==='undefined'){const k=V;V=WHOLE;try{await _exp()}finally{V=k}return}
 const say=t=>$('#alt').textContent=t,u=BL===3&&SONG.bpm?.5:1; // 3/8は1拍＝8分音符なので四分音符単位に直す
 const parts={M:[],R:[],L:[]};
 for(let i=0;i<NB;i++)[...barNotes(i),...mel(i)].forEach(x=>{const d=st.dyn[secOf(i)],vel=Math.round((x.hand==='M'?[72,92,110]:[54,72,90])[d]);(parts[x.hand]||parts.R).push({midi:x.midi,start:(i*BL+x.start)*u,dur:x.dur*u,vel})});
 const kn=(SONG.shift&&st.tr===SONG.shift)?SONG.keyName:SONG.key,minor=/m$/.test(kn),tonic=kn.replace(/m$/,'');
 const title=(document.title.split(' ')[0]||'CSN')+'_'+SONG.id,P=[];
 if(parts.M.length)P.push({name:'Melody',program:80,notes:parts.M});
 P.push({name:ACC?'Piano Chords':'Piano RH',program:0,notes:parts.R});P.push({name:ACC?'Piano Bass':'Piano LH',program:0,notes:parts.L});
 await CSNMidi.save({title,bpm:BPM*u,ts:BL===3?[3,SONG.bpm?8:4]:[BL,4],key:{tonic,minor},markers:SEC.map(x=>({beat:x.a*BL*u,text:x.n})),parts:P.filter(p=>p.notes.length)},{say})};
function showNudge(){
 stop();const m=nudge();
 if(!m){$('#alt').innerHTML=allOk()?'このSTEPの判定はすべて ○ です。CHECK を押して確かめましょう':'この区間では、1か所の変更でよくなる所が見つかりませんでした。ほかの区間を見るか、REVEAL で解答例を見ます';return}
 $('#alt').innerHTML=`次の1手：<b>${m.text}</b>　<button id="nudgego">この1手を入れる</button>`;
 $('#nudgego').onclick=()=>{m.f(m.v);dirty();$('#alt').textContent=`入れました：${m.text}。聴いてみましょう`}}
function header(){
 $('#steps').innerHTML=STEPS.map((s,k)=>`<button data-s="${k}" class="${k===step?'sel':''}">${s.name}</button>`).join('');
 document.querySelectorAll('#steps button').forEach(b=>b.onclick=()=>setStep(+b.dataset.s));
 if(CHS.length>1){let c=$('#chap');if(!c){c=document.createElement('select');c.id='chap';c.setAttribute('aria-label','章を選ぶ');c.onchange=e=>{e.target.blur();chap=+e.target.value;setStep(0)};$('#song').before(c)}c.innerHTML=CHS.map((x,i)=>`<option value="${i}" ${i===chap?'selected':''}>${x.n}</option>`).join('')}
 $('#song').innerHTML=[...SV.filter(v=>v.c===chap),ALLS[chap]].map((v,k)=>`<option value="${k}" ${v===V?'selected':''}>${v.all?v.n:`${v.n}（${v.a+1}〜${v.b}小節）`}</option>`).join('');
 $('#qno').textContent=`${CHS.length>1?CH().n+' ':''}STEP ${step+1} / ${STEPS.length}`;
}
function stepText(){
 const S=P();$('#task').textContent=`STEP ${step+1}｜${S.task}`;terms(S.terms);
 const H={how:S.how};S.tags.forEach(t=>H[t]=t==='use'?S.hint:HINTS[t]);setHints(H);document.querySelector('#hints .hint').classList.add('on');
}
function setStep(k,v){stop();asked=null;const changed=k!==step||!document.querySelector('#hints .hint');step=k;V=v||(PATH.find(p=>p.c===chap&&p.k===k)||PATH[0]).v;header();if(changed)stepText();$('#alt').textContent='';dirty()}
const cur=()=>PATH.findIndex(p=>p.c===chap&&p.k===step&&p.v===V);
const goto=e=>{chap=e.c;setStep(e.k,e.v)};
$('#prev').onclick=()=>{const i=cur();if(i>0)goto(PATH[i-1]);else if(i<0)setStep(step)};
$('#newq').onclick=()=>{const i=cur();if(i>=0&&i<PATH.length-1)goto(PATH[i+1]);else if(i<0&&step<STEPS.length-1)setStep(step+1)};
$('#song').onchange=e=>{e.target.blur();const v=[...SV.filter(v=>v.c===chap),ALLS[chap]][+e.target.value];setStep(step,v)};
$('#gen').onclick=()=>{stop();const f=fresh(),S=P();for(const k of [...(S.bar||[]),...(S.ctl||[])])st[k]=Array.isArray(f[k])?f[k].slice():f[k];$('#alt').textContent='このSTEPの選択を最初に戻しました';dirty()};
$('#check').onclick=()=>{stop();const r=results();showRes(r,['how',...P().tags.slice(0,1)]);
 if(step===STEPS.length-1&&V.all&&r.every(x=>x.grade==='o'))$('#alt').textContent='完成！ ALL で通して聴いて、MIDI書出で保存できます'};
$('#reveal').onclick=()=>{stop();const keep=JSON.parse(JSON.stringify(st)),found=solve();if(!found)st=keep;render();record();save();$('#check').click();$('#alt').textContent=found?'解答例を入れました':'全項目○の解答例は見つかりませんでした'};
// ---- ピアノ学習モード：上から落ちてくる音（縦のピアノロール）を下の鍵盤で弾くイメージと、同じ音の楽譜を並べて見る
let learnOn=false,lsrc='mine',LD=null,LG=null;const HC={M:'#8BE9FF',R:'#FFB84D',L:'#B08BFF'},hOf=x=>x.hand==='G'?(x.midi>=60?'R':'L'):x.hand;
const LP=document.createElement('div');LP.id='learnp';LP.style.cssText='display:none;margin-top:12px;padding-top:10px;border-top:1px solid var(--line,#2B3542)';
LP.innerHTML=`<div class="row" style="align-items:center;gap:8px;margin-bottom:8px"><div class="lbl">PIANO LEARNING</div><select id="lsrc" aria-label="表示する演奏"><option value="mine">自分のデータ</option><option value="ref">お手本（上で選んだ種類）</option></select><button id="lplay">▶ PLAY</button><span style="font-size:12px;color:var(--sub)">上から落ちてくる音が下の鍵盤に着いた瞬間に弾きます（青＝メロディー、橙＝右手、紫＝左手）。右は同じ音の楽譜です（休符は省略）</span></div><div style="display:flex;gap:10px;flex-wrap:wrap"><canvas id="lroll" style="width:440px;height:400px;flex:none;background:#0B0E12"></canvas><div id="lscorew" style="flex:1;min-width:380px;height:400px;overflow:auto;background:#F6F3EC;border-radius:2px"><svg id="lscore" xmlns="http://www.w3.org/2000/svg"></svg></div></div>`;
document.querySelector('.rol').append(LP);
LP.querySelector('#lsrc').onchange=async e=>{e.target.blur();lsrc=e.target.value;if(lsrc==='ref')await ensureVar();learnBuild();draw(null);refBarUpdate()};
LP.querySelector('#lplay').onclick=()=>{$('#play').click()};
function toggleLearn(){learnOn=!learnOn;LP.style.display=learnOn?'':'none';$('#learnbtn').classList.toggle('sel',learnOn);if(learnOn){learnBuild();draw(null);LP.scrollIntoView({block:'nearest',behavior:'smooth'})}}
const SIGN=()=>SONG.shift&&st.tr===SONG.shift?4:0,SHL=['F','C','G','D'],LET7=['C','D','E','F','G','A','B'];
function spell(m){const pc=((m%12)+12)%12,o=Math.floor(m/12)-1,fl=SIGN()===0&&(pc===10||(pc===3&&!/m$/.test(SONG.key))),T=fl?['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B']:['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'],n=T[pc],L=LET7.indexOf(n[0]),acc=n.length>1?(n[1]==='#'?1:-1):0,sig=SIGN()>0&&SHL.slice(0,SIGN()).includes(n[0])?1:0;return{D:o*7+L,acc,show:acc!==sig,nat:acc===0&&sig===1}}
function learnData(){const a=V.a,b=Math.min(NB,V.a+8),out=[],useRef=lsrc==='ref'&&VC[vkey()];
 for(let i=a;i<b;i++){const base=(i-a)*BL;(useRef?[...refNotes(i),...mel(i)]:[...barNotes(i),...mel(i)]).forEach(x=>out.push({midi:x.midi,t:base+x.start,dur:x.dur,h:hOf(x),bar:i-a}))}
 return{notes:out,n:b-a,a}}
function learnBuild(){
 LD=learnData();const u=BL===3&&SONG.bpm?.5:1,NS_='http://www.w3.org/2000/svg',svg=LP.querySelector('#lscore'),W=Math.max(380,LP.querySelector('#lscorew').clientWidth-8),s=6.5,per=4,rows=Math.ceil(LD.n/per),sysH=205,x0=62+SIGN()*7,barW=(W-x0-8)/per;
 let h='';const E=(t,a,inner='')=>`<${t} ${Object.entries(a).map(([k,v])=>`${k}="${v}"`).join(' ')}>${inner}</${t}>`,ln=(x1,y1,x2,y2,w=1,c='#222')=>E('line',{x1,y1,x2,y2,stroke:c,'stroke-width':w}),tx=(x,y,t,sz=11,c='#222',w=400,an='start')=>E('text',{x,y,'font-size':sz,fill:c,'font-weight':w,'text-anchor':an,'font-family':'sans-serif'},t);
 LG={rows:[],x0,barW,W,sysH};
 for(let r=0;r<rows;r++){
  const y0=r*sysH+50,tb=y0+4*s,bt=y0+4*s+54,bb=bt+4*s;LG.rows.push({top:y0-32,bot:bb+10});
  for(let k=0;k<5;k++){h+=ln(x0-40,y0+k*s,W-8,y0+k*s,.8,'#333')+ln(x0-40,bt+k*s,W-8,bt+k*s,.8,'#333')}
  h+=ln(x0-40,y0,x0-40,bb,1.4)+tx(x0-36,y0+3.2*s,'G',20,'#222',700)+tx(x0-36,bt+2.8*s,'F',20,'#222',700);
  h+=E('text',{x:x0-40,y:y0-18,'font-size':10,fill:'#777','font-family':'sans-serif'},'');
  for(let k=0;k<SIGN();k++){const L=['F','C','G','D'][k],Dt=[38,35,39,36][k],Db=[24,21,25,22][k];h+=tx(x0-18+k*7,y0+(30+4*0-Dt+ -0)*0+ (4*s)-(Dt-30)*s/2+3.5,'♯',13)+tx(x0-18+k*7,bt+4*s-(Db-18)*s/2+3.5,'♯',13)}
  for(let c=0;c<per;c++){const bi=r*per+c;if(bi>=LD.n)break;const bx=x0+c*barW;h+=ln(bx,y0,bx,bb,1)+(c===per-1||bi===LD.n-1?ln(bx+barW,y0,bx+barW,bb,1):'')+tx(bx+3,y0-34,String(LD.a+bi+1),9,'#888');
   BR[LD.a+bi].c.forEach(([cn,a_])=>{h+=tx(bx+6+(a_/BL)*(barW-14),y0-18,lab(cn),12,'#145A73',700)})}
 }
 const X=(bi,t)=>x0+(bi%per)*barW+8+(t/BL)*(barW-16),Yt=(bi,D,bass)=>{const r=Math.floor(bi/per),y0=r*sysH+50,top=bass?y0+4*s+54:y0,bot=top+4*s,D0=bass?18:30;return bot-(D-D0)*s/2};
 // 声部ごとにまとめる：treble上向き(メロディー)・treble下向き(右手の伴奏)・bass
 const voices={};LD.notes.forEach(x=>{const bass=x.h==='L',v=bass?'B':x.h==='M'?'TU':'TD',k=v+'|'+x.t.toFixed(3)+'|'+x.dur.toFixed(3);(voices[k]=voices[k]||{v,bass,t:x.t,dur:x.dur,bar:x.bar,ms:[],h:x.h}).ms.push(x.midi)});
 const grp=Object.values(voices).sort((a,b)=>a.t-b.t);
 const head=(g)=>{const q=g.dur*u,ty=q>=3.5?'w':q>=2.5?'hd':q>=1.75?'h':q>=1.25?'qd':q>=.875?'q':q>=.625?'ed':q>=.375?'e':'s';return ty};
 const byV={};grp.forEach(g=>{g.ty=head(g);(byV[g.v]=byV[g.v]||[]).push(g)});
 const ledger=(x,D,bass,bi)=>{let o='';const D0=bass?18:30;for(let d=D0-2;d>=D;d-=2)o+=ln(x-s*.9,Yt(bi,d,bass),x+s*.9,Yt(bi,d,bass),.9,'#333');for(let d=D0+10;d<=D;d+=2)o+=ln(x-s*.9,Yt(bi,d,bass),x+s*.9,Yt(bi,d,bass),.9,'#333');return o};
 Object.values(byV).forEach(list=>{
  list.forEach(g=>{const sp=g.ms.map(spell).sort((a,b)=>a.D-b.D),bi=g.bar,x=X(bi,g.t-bi*BL),yy=sp.map(p=>Yt(bi,p.D,g.bass)),mid=Yt(bi,g.bass?22:34,g.bass),up=g.v==='TU'?true:g.v==='TD'?false:(yy.reduce((a,b)=>a+b)/yy.length>mid);g.x=x;g.up=up;g.yy=yy;g.sp=sp;
   const filled=!['w','hd','h'].includes(g.ty);sp.forEach((p,k)=>{const y=yy[k],xo=(Math.abs(k>0&&Math.abs(p.D-sp[k-1].D)<2?1:0))*0;h+=ledger(x,p.D,g.bass,bi)+E('ellipse',{cx:x,cy:y,rx:s*.62,ry:s*.46,transform:`rotate(-20 ${x} ${y})`,fill:filled?(HC[hOf({hand:g.h,midi:g.ms[k]})]&&g.h==='M'?'#0E6E8C':'#222'):'#F6F3EC',stroke:g.h==='M'?'#0E6E8C':'#222','stroke-width':1.2});
    if(p.show)h+=tx(x-s*1.9,y+3.5,p.acc>0?'♯':p.acc<0?'♭':'♮',12);if(g.ty.endsWith('d')&&g.ty!=='w')h+=E('circle',{cx:x+s*1.1,cy:y-(Math.round(y/ (s/2))%2?0:s/4),r:1.3,fill:'#222'})});
   if(g.ty!=='w'){const hi=Math.min(...yy),lo=Math.max(...yy),sx=up?x+s*.6:x-s*.6;g.sx=sx;g.tip=up?hi-s*3.5:lo+s*3.5;g.base=up?lo:hi}
  });
  // 8分・16分は4分音符ごとの連続を連桁(beam)でつなぐ
  const short=list.filter(g=>['e','ed','s'].includes(g.ty)),used=new Set();
  for(let i=0;i<short.length;i++){if(used.has(short[i]))continue;const run=[short[i]];while(i+1<short.length){const a=short[i],b=short[i+1];if(Math.abs(a.t+a.dur-b.t)<1e-6&&Math.floor(a.t*u+1e-6)===Math.floor(b.t*u+1e-6)&&a.up===b.up&&a.bar===b.bar){run.push(b);i++}else break}
   if(run.length>1){const up=run[0].up,tipY=up?Math.min(...run.map(g=>g.tip)):Math.max(...run.map(g=>g.tip));run.forEach(g=>{used.add(g);h+=ln(g.sx,g.base,g.sx,tipY,1.1)});
    const bw=up?1:-1,x1=run[0].sx,x2=run[run.length-1].sx;h+=E('polygon',{points:`${x1},${tipY} ${x2},${tipY} ${x2},${tipY+3.2*bw*(up?1:-1)*(up?1:1)} ${x1},${tipY+3.2*(up?1:-1)}`,fill:'#222'});
    for(let k=0;k<run.length-1;k++)if(run[k].ty==='s'&&run[k+1].ty==='s'){const yy2=tipY+(up?5.2:-5.2);h+=E('polygon',{points:`${run[k].sx},${yy2} ${run[k+1].sx},${yy2} ${run[k+1].sx},${yy2+(up?2.6:-2.6)} ${run[k].sx},${yy2+(up?2.6:-2.6)}`,fill:'#222'})}}
  }
  list.forEach(g=>{if(g.ty==='w'||used.has(g))return;h+=ln(g.sx,g.base,g.sx,g.tip,1.1);if(['e','ed','s'].includes(g.ty)){const d=g.up?1:-1,n=g.ty==='s'?2:1;for(let k=0;k<n;k++)h+=E('path',{d:`M${g.sx},${g.tip+(g.up?1:-1)*k*3.5*(g.up?1:1)*(g.up?1:1)} q${6*d>0?6:6},${5*d} ${2},${11*d}`,stroke:'#222','stroke-width':1.3,fill:'none'})}});
 });
 h+=E('line',{id:'lcur',x1:0,y1:0,x2:0,y2:0,stroke:'#E5484D','stroke-width':2,opacity:0});
 svg.setAttribute('width',W);svg.setAttribute('height',rows*sysH+10);svg.innerHTML=h;LG.X=X;LG.per=per}
function learnFall(pos){
 const c=LP.querySelector('#lroll');if(!c||!LD)return;const g=c.getContext('2d'),dpr=window.devicePixelRatio||1,W=c.clientWidth,H=c.clientHeight;
 if(c.width!==Math.round(W*dpr)||c.height!==Math.round(H*dpr)){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
 g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle='#0B0E12';g.fillRect(0,0,W,H);
 const ms=LD.notes.map(x=>x.midi);let lo=Math.min(...ms,60)-2,hi=Math.max(...ms,72)+2;const blk=m=>[1,3,6,8,10].includes(((m%12)+12)%12);while(blk(lo))lo--;while(blk(hi))hi++;if(hi-lo<24)hi=lo+24;while(blk(hi))hi++;
 const wh=[];for(let m=lo;m<=hi;m++)if(!blk(m))wh.push(m);const wk=W/wh.length,KH=86,FH=H-KH,win=BL*2,pps=FH/win,p=pos==null?0:pos;
 const kx=m=>{if(!blk(m))return wh.indexOf(m)*wk;return wh.indexOf(m-1)*wk+wk*.68},kw=m=>blk(m)?wk*.6:wk;
 for(let i=0;i<wh.length;i++){if(wh[i]%12===0){g.fillStyle='#151B23';g.fillRect(i*wk,0,wk,FH)}}
 g.strokeStyle='#1C2430';g.lineWidth=1;wh.forEach((m,i)=>{g.beginPath();g.moveTo(i*wk,0);g.lineTo(i*wk,FH);g.stroke()});
 for(let b=0;b<=LD.n;b++){const y=FH-(b*BL-p)*pps;if(y>=0&&y<=FH){g.strokeStyle='#3A4656';g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();g.fillStyle='#6C7A8C';g.font='10px sans-serif';g.textAlign='left';g.fillText(String(LD.a+b+1),3,y-3)}}
 const act={};
 LD.notes.forEach(x=>{const e=x.t+x.dur;if(e<=p||x.t>=p+win)return;let y1=FH-(x.t-p)*pps,y0=FH-(e-p)*pps;y1=Math.min(y1,FH);y0=Math.max(y0,0);if(y1-y0<3)y0=y1-3;const on=x.t<=p&&p<e;if(on)act[x.midi]=HC[x.h];
  g.fillStyle=HC[x.h];g.globalAlpha=on?1:.82;const w=kw(x.midi)-3;g.fillRect(kx(x.midi)+1.5,y0,w,y1-y0-1.5);g.globalAlpha=1;if(on){g.strokeStyle='#fff';g.lineWidth=1.5;g.strokeRect(kx(x.midi)+1.5,y0,w,y1-y0-1.5)}});
 g.fillStyle='#0B0E12';g.fillRect(0,FH,W,KH);
 wh.forEach((m,i)=>{g.fillStyle=act[m]||'#E6E9ED';g.fillRect(i*wk+.5,FH,wk-1,KH);if(m%12===0){g.fillStyle='#445';g.font='10px sans-serif';g.textAlign='center';g.fillText('C'+(Math.floor(m/12)-1),i*wk+wk/2,H-4)}});
 for(let m=lo;m<=hi;m++)if(blk(m)&&m>lo&&m<hi){g.fillStyle=act[m]||'#14181E';g.fillRect(kx(m),FH,kw(m),KH*.6)}
 g.fillStyle='rgba(255,255,255,.5)';g.fillRect(0,FH-1,W,2);
 const cur=LP.querySelector('#lcur');if(cur&&LG){if(pos==null||pos<0||pos>=LD.n*BL)cur.setAttribute('opacity',0);else{const bi=Math.floor(pos/BL),x=LG.X(bi,pos-bi*BL),r=LG.rows[Math.floor(bi/LG.per)];cur.setAttribute('x1',x);cur.setAttribute('x2',x);cur.setAttribute('y1',r.top);cur.setAttribute('y2',r.bot);cur.setAttribute('opacity',.85)}}}
{const _d=draw;draw=function(pos){_d(pos);if(learnOn)learnFall(pos)}}
// ---- 段階採点：各項目を★1〜5で。点数は★の平均を100点満点に直したもの（合唱以降のアプリも同じ）
const STAR=x=>x.grade==='o'?5:x.grade==='d'?(x.n<=1?4:3):(x.n<=2?2:1);
const STARW=['','ここを直そう','もう一息','あと少し','いい感じ','とても良い'];
function RESFMT(r,learn){
 if(!r.length){$('#res').innerHTML='<div class="card"><b>この区間はこのSTEPの判定がありません</b><small>強さ（p・mf・f）は、章のいちばん最初と盛り上がりの区間で決めます。ほかの区間でも自由に選んで聴けます。NEXT で進みましょう。</small></div>';return}
 const ok=r.every(x=>x.grade==='o'),want=ok?learn:r.filter(x=>x.grade!=='o').sort((a,b)=>STAR(a)-STAR(b)).map(x=>x.tag).slice(0,3);openHints(want);
 const no=t=>HINT_TAGS.indexOf(t)+1,pt=Math.round(r.reduce((a,x)=>a+STAR(x),0)/r.length*20),where=V.all?'この章全体':`いま開いている${V.b-V.a}小節`;
 const star=n=>'<span class="stars">'+'★'.repeat(n)+'<span style="opacity:.3">'+'★'.repeat(5-n)+'</span></span>';
 const worst=r.filter(x=>x.grade!=='o').sort((a,b)=>STAR(a)-STAR(b))[0];
 const head=ok?`<div class="win">${where}は完成！<small>${pt}点。すべての項目が ★5 です。つぎは別の区間を選ぶか、NEXT で進みましょう</small></div>`
  :`<div class="score"><b>${pt}</b><span>点（${where}）</span><small>${pt>=80?'いい感じです。あと少し！':pt>=60?'半分以上できています。':'まずは1か所だけ直してみましょう。'}いちばん伸びるのは「${worst.title}」</small></div>`;
 $('#res').innerHTML=head+'<div style="font-size:12px;color:var(--sub);margin:4px 0">正解は1つではありません。お手本と違っても、★5なら正解です。お手本が★5とは限りません。</div>'+r.map((x,k)=>{const n=STAR(x);return `<div class="card ${x.grade==='o'?'':x.grade}"><b>${k+1} ${x.title}　${star(n)} <em style="font-style:normal;font-weight:400;font-size:12px">${STARW[n]}</em></b><small>${x.text}</small>${x.grade==='o'?'':`<span class="to">→ ヒント ${no(x.tag)}</span>`}</div>`}).join('');
 $('#res').scrollIntoView({block:'nearest'});
}
/*COMMON*/
bindCommon();
setStep(0);
