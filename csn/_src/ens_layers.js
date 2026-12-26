// CSN080 Orchestra／CSN090 Big Band：曲の区間（セクション）ごとに、役割（メロディー・ハーモニー・ベース…）へ楽器を割り当てる。
// build_ens.py が前に置く：APP, MODE（'orc'｜'bb'）, SONG
const SRC=SONG,BB=MODE==='bb';
const SHIFT=SRC.id==='ode'?(BB?-2:2):(SRC.shift||0),KEYN=SRC.id==='ode'?(BB?'Bb':'D'):(SRC.keyName||'C');
const USE={bouquet:['Verse1','Pre1','Chorus1']}[SRC.id]||null;
const SEC=[],BR=[];let SF=0,SP=0;
SRC.sections.forEach((s,k)=>{if(USE&&!USE.includes(s.n))return;if(k===SRC.first)SF=SEC.length;if(k===SRC.peak)SP=SEC.length;SEC.push({n:s.n,a:BR.length,b:BR.length+s.b-s.a,intro:s.intro,skip:s.intro});for(let i=s.a;i<s.b;i++)BR.push(SRC.bars[i])});
if(USE){SF=0;SP=SEC.length-1}
const NB=BR.length,NS=SEC.length,START=USE?SP:SF;
const NOBARS=true;
window.HCOL=BB?{X:'rgba(255,184,77,.85)',Y:'rgba(255,128,96,.9)',P:'rgba(176,139,255,.85)',B:'rgba(120,220,160,.85)',D:'rgba(150,160,175,.7)'}:{P:'rgba(255,184,77,.85)',B:'rgba(120,220,160,.85)',R:'rgba(176,139,255,.85)'};
const RT={C:0,'C#':1,Db:1,D:2,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,Ab:8,A:9,Bb:10,B:11};
const QV={'':[0,4,7],m:[0,3,7],'7':[0,4,7,10],m7:[0,3,7,10],add9:[0,4,7],M7:[0,4,7,11],sus4:[0,5,7],dim:[0,3,6]};
// ---- 楽器の表。rng＝実音の音域、pw＝音の強さ（バランスの判定に使う）、fam＝仲間（弦・木管・金管…）
// gen: pad（コードを重ねる）／soli（メロディーに和音を付ける）／bass／fig（細かい動き）／comp／drums
const O=(n,ins,rng,pw,fam,gen,x={})=>({n,ins,rng,pw,fam,gen,...x});
const NONE=O('None','',[0,0],0,'','none');
const ROLES=BB?[
 {k:'M',label:'Lead（メロディー）',hand:'M',opts:[O('Trumpet','tpt',[52,84],3.2,'br','mel'),O('Alto Sax','asax',[49,80],2.4,'sx','mel'),O('Tenor Sax','tsax',[44,76],2.3,'sx','mel'),O('Trombone','tbn',[40,74],2.5,'br','mel')]},
 {k:'X',label:'Saxes（サックス4本）',hand:'X',opts:[NONE,O('Pad（のばし）','sax',[44,80],1.8,'sx','pad',{nv:4,sty:'whole'}),O('Soli（メロディーに和音）','sax',[44,80],2.2,'sx','soli',{nv:4})]},
 {k:'Y',label:'Brass（トランペット・トロンボーン）',hand:'Y',opts:[NONE,O('Pad（のばし）','tbn',[48,82],2.6,'br','pad',{nv:4,sty:'whole'}),O('Punches（裏で短く）','tpt',[48,82],2.4,'br','pad',{nv:4,sty:'punch'}),O('Shout（全員で歌う）','tpt',[48,82],3.4,'br','soli',{nv:4,short:1})]},
 {k:'P',label:'Piano',hand:'P',opts:[NONE,O('Comping（コンピング）','pno',[50,72],.7,'rh','comp')]},
 {k:'B',label:'Bass',hand:'B',opts:[NONE,O('Two-feel（2拍ごと）','ubass',[28,52],1.2,'rh','bass',{sty:'two'}),O('Walking（1拍ずつ歩く）','ubass',[28,52],1.5,'rh','bass',{sty:'walk'})]},
 {k:'D',label:'Drums',hand:'D',opts:[NONE,O('Ride','ride',[36,60],.6,'rh','drums',{sty:'ride'}),O('Ride + Kick','ride',[36,60],.9,'rh','drums',{sty:'kick'})]}
]:[
 {k:'M',label:'Melody（メロディー）',hand:'M',opts:[O('Violin 1','vn',[55,96],2.4,'str','mel'),O('Flute','fl',[60,96],1.6,'ww','mel'),O('Oboe','ob',[58,91],2.2,'ww','mel'),O('Clarinet','cl',[50,94],1.9,'ww','mel'),O('Horn','hn',[41,77],2.6,'br','mel'),O('Trumpet','tpt',[55,82],3.2,'br','mel'),O('Cello','vc',[36,76],2.2,'str','mel')]},
 {k:'P',label:'Harmony（和音）',hand:'P',opts:[NONE,O('Strings','vns',[48,76],1.8,'str','pad',{nv:4,sty:'whole'}),O('Woodwinds','cl',[52,84],1.4,'ww','pad',{nv:4,sty:'whole'}),O('Horns','hn',[41,77],2.2,'br','pad',{nv:4,sty:'whole'}),O('Brass','tbn',[48,77],3.0,'br','pad',{nv:4,sty:'whole'})]},
 {k:'B',label:'Bass（低音）',hand:'B',opts:[NONE,O('Cello & Bass','vc',[28,55],1.8,'str','bass',{sty:'two'}),O('Bassoon','fg',[34,60],1.2,'ww','bass',{sty:'two'}),O('Tuba','tuba',[28,53],2.5,'br','bass',{sty:'whole'}),O('Timpani','timp',[38,53],2.0,'pc','bass',{sty:'timp'})]},
 {k:'R',label:'Motion（細かい動き）',hand:'R',opts:[NONE,O('Pizzicato','pizz',[48,72],.6,'str','fig',{sty:'pizz'}),O('Harp','harp',[43,84],.8,'pc','fig',{sty:'arp'})]}
];
const RK=ROLES.map(r=>r.k),ROLE=Object.fromEntries(ROLES.map(r=>[r.k,r]));
const fresh=()=>({tr:0,oct:Array(NS).fill(0),swing:BB?1:0,dyn:Array(NS).fill(1),sel:Object.fromEntries(ROLES.map(r=>[r.k,Array(NS).fill(0)]))});
let st=fresh();
const KEY='csn:'+APP;
try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&s.song===SRC.id&&s.st&&s.st.dyn.length===NS&&s.st.oct&&s.st.oct.length===NS&&ROLES.every(r=>s.st.sel[r.k]&&s.st.sel[r.k].length===NS&&s.st.sel[r.k].every(v=>r.opts[v])))st=s.st}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({song:SRC.id,st}))}catch(e){}};
const secOf_=i=>SEC.findIndex(s=>i>=s.a&&i<s.b);
const opt=(k,sec)=>{if(SEC[sec].intro)sec=k==='M'?sec:SF; return ROLE[k].opts[st.sel[k][sec]]}; // 前奏は、最初の区間と同じ伴奏
// ---- コード
const cinfo=cn=>{const [a,sl]=cn.split('/'),m=a.match(/^([A-G][b#]?)(.*)$/),iv=QV[m[2]]||QV[''],r=(RT[m[1]]+st.tr+120)%12;return {r,tones:iv.map(x=>(r+x)%12),bass:sl?(RT[sl]+st.tr+120)%12:r,sev:iv.length>3,iv}};
const stack=(pcs,top,n)=>{const out=[];for(let m=top;m>top-40&&out.length<n;m--)if(pcs.includes(((m%12)+12)%12))out.push(m);return out.reverse()}; // top 以下で、コードの音を n 個、近い形で重ねる
const placed=(pc,lo,hi)=>{let m=lo+(((pc-lo)%12)+12)%12;while(m+12<=hi&&false)m+=12;return m};
const melOf=i=>BR[i].m.map(([m,s,d])=>[m+st.tr+MOFF[secOf_(i)],s,d]);
// メロディーの高さ：区間ごとに、選んだ楽器の音域に一番収まる1オクターブ単位の高さにする
const MOFF=Array(NS).fill(0);
function setOff(){SEC.forEach((sc,k)=>{MOFF[k]=12*st.oct[k]})}
// ---- 音符
const NOTEMIN=i=>{const m=melOf(i);return m.length?Math.min(...m.map(n=>n[0])):999};
function gen(i,role,o,k){
 const out=[],h=ROLE[role].hand,add=(midi,start,dur,extra)=>out.push({midi,start,dur,hand:h,ins:o.ins,...extra});
 if(o.gen==='none')return out;
 if(o.gen==='mel'){melOf(i).forEach(([m,s,d])=>add(m,s,d));return out}
 const chords=BR[i].c.map(([cn,t0,L])=>({ci:cinfo(cn),t0,L})),next=BR[(i+1)%NB].c[0];
 chords.forEach(({ci,t0,L},q)=>{
  if(o.gen==='pad'){const top=BR[i].m.length?Math.min(o.rng[1],NOTEMIN(i)-2):Math.round((o.rng[0]+o.rng[1])/2)+4;const v=stack(ci.tones,top,o.nv);
   if(o.sty==='whole')v.forEach(m=>add(m,t0,L));
   else{[1.5,3.5].filter(b=>b>=0&&b<L).forEach(b=>v.forEach(m=>add(m,t0+b,.5)))}}
  if(o.gen==='soli'){melOf(i).filter(([,s])=>s>=t0&&s<t0+L).forEach(([m,s,d])=>{const v=[m,...stack(ci.tones,m-1,o.nv-1)];v.forEach(x=>add(x,s,o.short?Math.min(d,Math.max(.5,d*.75)):d,{top:x===m}))})}
  if(o.gen==='bass'){const lo=o.rng[0],hi=o.rng[1],pl=pc=>{let m=hi-(((hi-pc)%12)+12)%12;while(m<lo)m+=12;return m},r=pl(ci.bass),fifth=pl((ci.bass+7)%12);
   if(o.sty==='whole')add(r,t0,L);
   if(o.sty==='two'){if(L>=4){add(r,t0,2);add(fifth>r?fifth-12<lo?fifth:fifth-12:fifth,t0+2,2)}else add(r,t0,L)}
   if(o.sty==='timp'){for(let b=0;b<L;b+=2)add(r,t0+b,1.4)}
   if(o.sty==='walk'){const nx=q<chords.length-1?chords[q+1].ci:cinfo(next[0]),nr=pl(nx.bass),appr=nr+(nr>r?-1:1);const t3=pl(ci.tones[1]),t5=pl(ci.tones[2]);
    const seq=L>=4?[r,t3<r?t3+12:t3,t5<r?t5+12:t5,appr]:[r,appr];seq.forEach((m,b)=>add(Math.max(lo,Math.min(hi,m)),t0+b*(L/seq.length),L/seq.length*.96))}}
  if(o.gen==='fig'){const lo=o.rng[0],pcs=ci.tones,up=[];for(let m=lo;m<=o.rng[1]&&up.length<8;m++)if(pcs.includes(m%12))up.push(m);
   if(o.sty==='pizz')for(let b=0;b<L;b++)add(up[[1,2,3,2][b%4]%up.length],t0+b,.5);
   if(o.sty==='arp'){const seq=[up[0],up[1],up[2],up[3],up[4]||up[1],up[3],up[2],up[1]];for(let q8=0;q8<L*2;q8++)add(seq[q8%8],t0+q8*.5,.5)}}
  if(o.gen==='comp'){const th=ci.tones[1],sv=ci.sev?ci.tones[3]:ci.tones[2],vs_=[];for(let m=o.rng[0];m<=o.rng[1];m++)if(m%12===th||m%12===sv)vs_.push(m);const v=vs_.slice(0,2);[[0,1.4],[1.5,.5]].forEach(([b,d])=>{if(b<L)v.forEach(m=>add(m,t0+b,d))})}
  if(o.gen==='drums'){const hits=[0,1,1.5,2,3,3.5];hits.forEach(b=>{if(b<L)add(51,t0+b,.2,{drum:1})});if(o.sty==='kick')for(let b=0;b<L;b++)add(36,t0+b,.2,{drum:1,k:1})}
 });
 return out;
}
function barNotes(i){const k=secOf_(i),out=[];ROLES.forEach(r=>{const o=opt(r.k,k);out.push(...gen(i,r.k,o,k))});return out}
const allNotes=()=>{setOff();return [...Array(NB).keys()].flatMap(i=>barNotes(i))};
// ---- 判定
const inV=i=>typeof V==='undefined'||!V||V.all||(i>=V.a&&i<V.b); // 判定の範囲：いま開いている区間だけ（ALLのときは曲全体）
const bars_=f=>[...Array(NB).keys()].filter(i=>inV(i)&&f(i)).map(i=>i+1);
const activeSecs=()=>SEC.map((s,k)=>k).filter(k=>!SEC[k].intro&&(typeof V==='undefined'||!V||V.all||(SEC[k].a<V.b&&SEC[k].b>V.a)));
const secBars=k=>[...Array(SEC[k].b-SEC[k].a).keys()].map(j=>SEC[k].a+j);
function mud(ns){return ns.some(a=>ns.some(b=>a.start<b.start+b.dur&&b.start<a.start+a.dur&&a.midi<48&&b.midi<48&&b.midi>a.midi&&b.midi-a.midi<5&&!a.drum&&!b.drum))}
const melBusy=i=>BR[i].m.length>=5;
const power=k=>{let t=0;ROLES.forEach(r=>{if(r.k!=='M'||true)t+=opt(r.k,k).pw});return t+1.5*st.dyn[k]};
const melPw=k=>{const o=opt('M',k),ms=melOf(SEC[k].a===undefined?0:SEC[k].a).length?secBars(k).flatMap(melOf).map(n=>n[0]):[],med=ms.length?ms.slice().sort((a,b)=>a-b)[ms.length>>1]:70;let p=o.pw;if(o.ins==='fl'&&med<72)p*=.55;if(o.ins==='ob'&&med<62)p*=.7;if(o.ins==='cl'&&med<58)p*=.8;return p};
const TOLB=Math.floor(NB*.05);
function judge(){
 setOff();const out=[],add=(tag,title,grade,text,n=0)=>out.push({tag,title,grade,text,n}),all=[...Array(NB).keys()].map(i=>barNotes(i));
 // RANGE
 const ro=(i,x)=>opt(RK.find(k=>ROLE[k].hand===x.hand),secOf_(i)),oor=bars_(i=>all[i].some(x=>!x.drum&&(o=>o.gen!=='none'&&(x.midi<o.rng[0]||x.midi>o.rng[1]))(ro(i,x)))),edge=bars_(i=>all[i].some(x=>!x.drum&&(o=>o.gen!=='none'&&(x.midi<o.rng[0]+2||x.midi>o.rng[1]-2))(ro(i,x))));
 add('range','RANGE',oor.length?'m':edge.length>TOLB?'d':'o',oor.length?`${oor.join('・')}小節：楽器の音域の外の音があります（出せない、または極端に弱い音）`:edge.length>TOLB?`${edge.slice(0,8).join('・')}小節…：音域のはしぎわです。出しにくく、音も不安定です`:'すべて楽器の出せる音域に入っています',oor.length+edge.length*.1);
 // BALANCE：メロディーより伴奏が大きくならない
 const bad=[];SEC.forEach((s,k)=>{if(s.intro)return;const o=opt('M',k);let acc=0;ROLES.forEach(r=>{if(r.k==='M')return;const q=opt(r.k,k);if(['pad','soli','fig','comp'].includes(q.gen))acc+=q.pw*(q.gen==='fig'||q.gen==='comp'?.5:1)});
  if(acc>melPw(k)*(BB?1.45:1)+.6||(!BB&&opt('P',k).gen==='pad'&&opt('P',k).fam===o.fam&&opt('P',k).fam==='br'))bad.push(s.n)});
 add('balance','BALANCE',bad.length?'m':'o',bad.length?`${bad.join('・')}：伴奏が大きすぎて、メロディーが埋もれます（メロディーの楽器を強いものにするか、伴奏を弱く）`:'メロディーが伴奏の上に聞こえます',bad.length);
 // COLOR
 const used=new Set(activeSecs().map(k=>opt('M',k).n));
 if(V.all)add('color','COLOR',used.size>=2?'o':'d',used.size>=2?`メロディーに ${used.size} 種類の楽器を使っています`:'メロディーが同じ楽器のままです。区間で楽器を変えると色が変わります');
 // LOW END
 const nob=activeSecs().filter(k=>opt('B',k).gen==='none').map(k=>SEC[k].n),mu=bars_(i=>mud(all[i]));
 add('low','LOW END',nob.length||mu.length?'m':'o',nob.length?`${nob.join('・')}：低音の楽器がありません`:mu.length?`${mu.join('・')}小節：低い音が近すぎて濁ります`:'低音が支えていて、濁りもありません',nob.length+mu.length);
 // FILL：和音を鳴らす楽器がない区間
 const nof=activeSecs().filter(k=>ROLES.every(r=>!['pad','soli','comp'].includes(opt(r.k,k).gen))).map(k=>SEC[k].n);
 add('fill','HARMONY',nof.length?'m':'o',nof.length?`${nof.join('・')}：和音を鳴らす楽器がありません。メロディーだけでは、コードの響きが聞こえません`:'すべての区間でコードの響きが聞こえます',nof.length);
 // DENSITY
 const bz=bars_(i=>{const k=secOf_(i);return melBusy(i)&&ROLES.some(r=>{const q=opt(r.k,k);return (q.gen==='fig'&&q.sty==='arp')||(BB&&q.gen==='soli'&&q.short&&false)})});
 add('dense','DENSITY',bz.length>TOLB?'d':'o',bz.length?`${bz.join('・')}小節：メロディーが細かいのに、伴奏も細かく動いています`:'メロディーと伴奏の動きの量が合っています',bz.length);
 // CONTRAST
 if(V.all){const d=power(SP)-power(SF);
 add('contrast','CONTRAST',d>=3?'o':d>0?'d':'m',d>=3?`盛り上がり（${SEC[SP].n}）が最初（${SEC[SF].n}）より厚く、強くなっています`:`盛り上がり（${SEC[SP].n}）に楽器や強さを足して、最初（${SEC[SF].n}）より厚くしましょう`,Math.max(0,3-d));
 const dd=st.dyn[SP]-st.dyn[SF];
 add('dyn','DYNAMICS',dd>0?'o':dd===0?'d':'m',dd>0?`${SEC[SF].n} は ${DYNL[st.dyn[SF]]}、${SEC[SP].n} は ${DYNL[st.dyn[SP]]}`:dd===0?`${SEC[SF].n} と ${SEC[SP].n} が同じ強さです`:`${SEC[SF].n} より ${SEC[SP].n} が弱くなっています`);
 // ENDING
 const L=NS-1,ok=opt('M',L).gen!=='none'&&opt('B',L).gen!=='none';
 add('ending','ENDING',ok?'o':'d',ok?'最後の区間にメロディーと低音がそろっています':'最後の区間に低音がないと、終わった感じが出ません')}
 if(BB){
  const sw=ROLES.some(r=>activeSecs().some(k=>['walk','ride','kick'].includes(opt(r.k,k).sty)));
  add('feel','SWING',!sw||st.swing?'o':'d',!sw||st.swing?(st.swing?'スイング（3連の跳ねる8分音符）で演奏します':'ストレートの8分音符です'):'ウォーキング・ライドは、スイングの跳ねで演奏すると本来の感じが出ます（Swing を ON に）');
  const rh=activeSecs().filter(k=>opt('B',k).gen==='none'||opt('D',k).gen==='none').map(k=>SEC[k].n);
  add('rhythm','RHYTHM SECTION',rh.length?'d':'o',rh.length?`${rh.join('・')}：ベースかドラムがいません。ビッグバンドの土台はリズム隊です`:'リズム隊（ベース・ドラム）が全区間にそろっています',rh.length);
 }
 if(SHIFT&&V.all){const ok2=st.tr===SHIFT;add('key','KEY',ok2?'o':'d',ok2?`${BB?'ビッグバンドで定番の':'原曲に近い'}キー（${KEYN}）で仕上がっています`:`ここまでは C で作りました。最後に ${KEYN} へ移して仕上げます（楽器の音域が変わります）`)}
 return out;
}
// ---- STEP
const ST_MEL={name:'1 メロディー',ctl:[],bar:['M'],tags:['range','color'],
 task:BB?'区間ごとに、メロディーを吹く楽器（Lead）を選びます。楽器にはそれぞれ出せる高さ（音域）と、得意な声があります。':'区間ごとに、メロディーを演奏する楽器を選びます。楽器にはそれぞれ出せる高さ（音域）と音色があります。',
 terms:BB?[['音域','その楽器が出せる低い音から高い音まで。外れると音が出ない、または極端に弱くなります'],['Lead','メロディーを吹く人。トランペットが一番よく通る音です']]:[['音域','その楽器が出せる低い音から高い音まで。外れると音が出ない、または極端に弱くなります'],['音色','同じ音でも楽器で変わる響き（フルートは柔らかく、トランペットは明るく強い）']],
 how:'楽器ごとに出せる高さが違います。音域の外に出たら、Octave で1オクターブ上げ下げします。楽器を変えて聴き比べ、2種類以上使うと変化がつきます。',
 demo:BB?[['Trumpet',(s,v)=>setAll(s,v,'M',0)],['Alto Sax',(s,v)=>setAll(s,v,'M',1)]]:[['Violin 1',(s,v)=>setAll(s,v,'M',0)],['Flute',(s,v)=>setAll(s,v,'M',1)]]};
const STEPS=BB?[ST_MEL,
 {name:'2 バックグラウンド',bar:['X','Y'],tags:['fill','range','balance','dense'],
  task:'サックスとブラスの伴奏（バックグラウンド）を選びます。Pad はのばし、Punches は裏で短く、Soli と Shout はメロディーに和音を付けて一緒に歌います。メロディーより大きくしないこと。',
  terms:[['Soli（ソリ）','同じ楽器群が、同じリズムで和音を付けて歌うこと'],['Punches','裏拍で短く入れる合いの手'],['Shout','盛り上がりで、ブラス全員が大きく歌う部分']],
  how:'伴奏の合計がメロディーより大きいと、メロディーが埋もれます。最初は Pad を弱く、盛り上がりでは Shout を使います。',
  demo:[['なし',(s,v)=>{setAll(s,v,'X',0);setAll(s,v,'Y',0)}],['Pad',(s,v)=>{setAll(s,v,'X',1);setAll(s,v,'Y',0)}]]},
 {name:'3 リズム隊',bar:['P','B','D'],ctl:['swing'],tags:['low','rhythm','feel','balance','range'],
  task:'リズム隊（ピアノ・ベース・ドラム）を選びます。ベースとドラムは全区間に入れます。Swing を ON にすると、8分音符が3連の跳ねになります。',
  terms:[['Walking','ベースが4分音符で1拍ずつ歩くように弾く形。ジャズの基本'],['Swing','8分音符を「タッ・タッ」でなく「ターッタ」と跳ねさせるノリ'],['Comping','ピアノが和音（3度と7度）をリズムよく入れる伴奏']],
  how:'ベースとドラムが入ると曲が動き出します。Swing を切ると、同じ音でもまっすぐな感じになります。',
  demo:[['ストレート',(s,v)=>{s.swing=0}],['Swing',(s,v)=>{s.swing=1}]]},
 {name:'4 盛り上げる',bar:['M','X','Y','P','B','D'],ctl:['dyn'],tags:['contrast','dyn','balance','range','low','rhythm','fill'],
  task:'曲の最初は少ない楽器で、盛り上がりは楽器と強さを増やします。区間ごとの強さ（p・mf・f）も決めます。',
  terms:[['p / mf / f','小さく／中くらい／大きく']],
  how:'最初の区間と盛り上がりの区間で、人数と強さに差をつけます。最後の区間はメロディーと低音をそろえて終わります。',
  demo:[['最初のまま',(s,v)=>{}],['盛り上がり（Shout）',(s,v)=>{setAll(s,v,'Y',3);s.dyn=s.dyn.map(()=>2)}]]},
 {name:'5 完成',bar:['M','X','Y','P','B','D'],ctl:['dyn','swing','tr'],tags:['range','color','balance','fill','low','dense','contrast','dyn','ending','feel','rhythm','key'],
  task:'ここまでをまとめて判定します。キーを Bb に移して、ビッグバンドらしい響きに仕上げます。全項目が ○ になれば完成です。',
  terms:[['Bb','ビッグバンドで定番のキー。トランペットやサックスが吹きやすい高さです']],
  how:'直したいところは、前のSTEPに戻らなくてもこの画面で変えられます。仕上げは ALL で通して聴き、MIDI書出で保存します。',
  demo:[['C',(s,v)=>{s.tr=0}],['Bb',(s,v)=>{s.tr=SHIFT}]]}
]:[ST_MEL,
 {name:'2 ハーモニー',bar:['P'],ctl:['oct'],tags:['fill','range','balance','dense'],
  task:'区間ごとに、メロディーの下で和音を鳴らすグループ（弦・木管・ホルン・金管）を選びます。メロディーより大きく聞こえてはいけません。',
  terms:[['ハーモニー','メロディーの下で、コードの音を重ねて支える役'],['バランス','メロディーを一番よく聞こえさせること。強い楽器（金管）の和音は、メロディーを隠します']],
  how:'メロディーが弱い楽器（フルートの低い音など）のときは、和音を木管か弦の弱いものにします。金管の和音は、盛り上がりのためにとっておきます。',
  demo:[['なし',(s,v)=>setAll(s,v,'P',0)],['Strings',(s,v)=>setAll(s,v,'P',1)]]},
 {name:'3 低音と動き',bar:['B','R'],ctl:['oct'],tags:['low','range','balance','dense'],
  task:'低音の楽器（ベース）と、細かく動く伴奏（モーション）を選びます。低い音どうしが近すぎると濁ります。メロディーが細かい所では、動きを足しすぎません。',
  terms:[['Pizzicato','弦を指ではじく奏法。短く軽い'],['Harp','ハープ。和音の音を順に弾く（アルペジオ）'],['Timpani','ティンパニ。ドンと低い音で拍を刻む']],
  how:'低音は和音の一番下の音（ルート）を弾きます。メロディーがのびている所に動きを足すと、音楽が流れます。',
  demo:[['低音なし',(s,v)=>setAll(s,v,'B',0)],['Cello & Bass',(s,v)=>setAll(s,v,'B',1)]]},
 {name:'4 盛り上げる',bar:['M','P','B','R'],ctl:['dyn'],tags:['contrast','dyn','balance','range','low','fill'],
  task:'曲の最初は少ない楽器で、盛り上がりは楽器と強さを増やします。区間ごとの強さ（p・mf・f）も決めます。',
  terms:[['p / mf / f','小さく／中くらい／大きく'],['Tutti（トゥッティ）','全員で演奏すること。盛り上がりに使います']],
  how:'最初の区間と盛り上がりの区間で、人数と強さに差をつけます。いつも全員で演奏すると、効果が薄れます。',
  demo:[['最初のまま',(s,v)=>{}],['盛り上がり（Tutti）',(s,v)=>{setAll(s,v,'P',4);setAll(s,v,'B',3);s.dyn=s.dyn.map(()=>2)}]]},
 {name:'5 完成',bar:['M','P','B','R'],ctl:['dyn','tr'],tags:['range','color','balance','fill','low','dense','contrast','dyn','ending','key'],
  task:'ここまでをまとめて判定します。キーを原曲のニ長調へ移して仕上げます。全項目が ○ になれば完成です。',
  terms:[['移調','曲全体の高さをずらすこと。楽器の音域が変わるので、もう一度 RANGE を確かめます']],
  how:'直したいところは、前のSTEPに戻らなくてもこの画面で変えられます。仕上げは ALL で通して聴き、MIDI書出で保存します。',
  demo:[['C',(s,v)=>{s.tr=0}],[KEYN,(s,v)=>{s.tr=SHIFT}]]}
];
const HINTS={
 range:'楽器にはそれぞれ出せる高さがあります。外れる所は、楽器を替えるか（高い楽器・低い楽器）、キーを変えます。',
 balance:'メロディーより大きい伴奏は NG。メロディーが弱い楽器（低いフルートなど）なら伴奏も弱く。強い金管の和音は、盛り上がり用です。',
 color:'メロディーを2種類以上の楽器で。同じ旋律を繰り返すときに楽器を変えると、飽きません。',
 fill:'メロディーの下に、コードの音を鳴らす楽器（和音のグループ）を入れます。',
 low:'低音の楽器を全区間に入れます。低い音（C3より下）で近い音を同時に鳴らすと濁ります。',
 dense:'メロディーが細かい所では、伴奏の動きは控えめに（のばす）。',
 contrast:'最初は少ない楽器で小さく。盛り上がりで楽器を足して、大きくします。',
 dyn:'p → mf → f。最初は控えめに、盛り上がりを一番大きくします。',
 ending:'最後の区間は、メロディーと低音をそろえて終わります。',
 feel:'ウォーキングベースやライドシンバルは、スイングの跳ねで演奏します。Swing を ON にします。',
 rhythm:'ビッグバンドは、ベースとドラムがいつも土台になります。全区間に入れます。',
 key:'曲のキーを C から仕上げのキーに替えます。楽器の音域が変わるので、もう一度判定します。'};
// ---- 操作
const label=(k,i)=>ROLE[k].opts[i].n;
function setAll(s,v,role,idx){const keep=st;st=s;SEC.forEach((sc,k)=>{if(sc.a>=v.a&&sc.b<=v.b||(sc.a<v.b&&sc.b>v.a))st.sel[role][k]=idx});st=keep}
function resetStep(S){const f=fresh();for(const k of (S.bar||[])){st.sel[k]=f.sel[k].slice();if(k==='M')st.oct=f.oct.slice()}for(const k of (S.ctl||[])){if(k==='dyn')st.dyn=f.dyn.slice();if(k==='tr')st.tr=0;if(k==='swing')st.swing=f.swing}}
function onClick(d){
 const i=+d.i,v=+d.v;
 if(d.k==='solo'){solo=d.v;return false}
 if(d.k==='tr'||d.k==='swing'){st[d.k]=v;return}
 if(d.k==='dyn'){st.dyn[i]=v;return}
 if(d.k==='oct'){st.oct[i]=v;return}
 if(d.k.startsWith('sel')){st.sel[d.k.slice(3)][i]=v}
}
let solo='all';
const playFilter=x=>solo==='all'||x.hand===solo;
function edHTML(){
 const S=P(),cv=S.ctl||[],bv=S.bar;let h=`<div class="seg"><span class="lbl">聴く役</span>${[['all','All'],...ROLES.map(r=>[r.hand,r.k==='M'?'Melody':r.label.split('（')[0]])].map(([v,t])=>btn('solo',0,v,t,solo===v)).join('')}</div>`;
 if(cv.includes('tr')&&SHIFT)h+=seg('曲のキー','tr',0,[[0,'C（練習用）'],[SHIFT,KEYN+(BB?'':'（原曲）')]],st.tr);
 if(cv.includes('swing'))h+=seg('Swing','swing',0,[[0,'OFF'],[1,'ON']],st.swing);
 if(V.all)return h+'<div class="seg" style="flex-basis:100%;display:block;font-size:12px;line-height:1.8;color:var(--sub)">'+SEC.map((s,k)=>`<div><b style="color:var(--text)">${s.n}</b>　${ROLES.map(r=>`${r.k==='M'?'':r.label.split('（')[0]+' '}${opt(r.k,k).n}`).filter(t=>!/None$/.test(t)).join(' · ')}　<span style="color:var(--target)">${DYNL[st.dyn[k]]}</span></div>`).join('')+'<div style="margin-top:4px">区間を選ぶと、そこの楽器を変えられます</div></div>';
 const k0=secOf_(V.a);
 if(SEC[k0].intro)h+=`<div class="seg" style="font-size:12px;color:var(--sub)">${SEC[k0].n}（前奏）はメロディーがありません。ここでは伴奏だけが鳴ります</div>`;
 if(bv.includes('M')||cv.includes('oct'))h+=`<div class="seg" style="flex-basis:100%"><span class="lbl" style="min-width:110px">Octave（メロディーの高さ）</span>${[[-1,'1オクターブ下'],[0,'そのまま'],[1,'1オクターブ上']].map(([v,t])=>btn('oct',k0,v,t,st.oct[k0]===v)).join('')}</div>`;
 ROLES.forEach(r=>{if(!bv.includes(r.k))return;if(r.k==='M'&&SEC[k0].intro)return;if(r.k==='M'&&0)h+=`<div class="seg" style="flex-basis:100%"><span class="lbl" style="min-width:110px">Octave（高さ）</span>${[[-1,'1オクターブ下'],[0,'そのまま'],[1,'1オクターブ上']].map(([v,t])=>btn('oct',k0,v,t,st.oct[k0]===v)).join('')}</div>`;h+=`<div class="seg" style="flex-basis:100%;flex-wrap:wrap"><span class="lbl" style="min-width:110px">${r.label}</span>${r.opts.map((o,q)=>btn('sel'+r.k,k0,q,o.n,st.sel[r.k][k0]===q)).join('')}</div>`});
 if(cv.includes('dyn'))h+=seg(`強さ（${SEC[k0].n}）`,'dyn',k0,[[0,'p'],[1,'mf'],[2,'f']],st.dyn[k0]);
 return h;
}
const barHTML=i=>'';
function nudgeVars(S){
 const out=[],bv=S.bar,cv=S.ctl||[];
 SEC.forEach((sc,k)=>{if(sc.intro)return;const inv=()=>V.all||secOf_(V.a)===k,nm=sc.n;
  if(bv.includes('M')||cv.includes('oct'))out.push([v=>st.oct[k]=v,[-1,0,1],v=>`${nm}：メロディーの高さを ${['1オクターブ下','そのまま','1オクターブ上'][v+1]} に`,inv]);
  bv.forEach(r=>out.push([v=>st.sel[r][k]=v,ROLE[r].opts.map((_,q)=>q),v=>`${nm}：${ROLE[r].label.split('（')[0]} を ${ROLE[r].opts[v].n} に`,inv]));
  if(cv.includes('dyn'))out.push([v=>st.dyn[k]=v,[0,1,2],v=>`${nm}：強さを ${DYNL[v]} に`,inv])});
 return out;
}
// ---- 解答探し：楽器の割り当てを1つずつ全部試して、いちばん点がよいものを残す
const score=()=>results().reduce((a,x)=>a+(x.grade==='o'?0:(x.grade==='d'?1000:2000)+x.n),0)+activeSecs().reduce((a,k)=>a+(3.5-opt('M',k).pw)*.02,0); // 同点なら、よく通る楽器を
const results=()=>judge().filter(x=>P().tags.includes(x.tag));
const allOk=()=>results().every(x=>x.grade==='o');
function solve(){
 const S=P(),cv=S.ctl||[],bv=S.bar,R=a=>a[Math.floor(Math.random()*a.length)],dsecs=activeSecs();
 if(cv.includes('tr')&&SHIFT)st.tr=SHIFT;
 if(cv.includes('swing'))st.swing=1;
 const mk=(roles,dyn,oct)=>{const vars=[];
  if(oct)dsecs.forEach(k=>{if(!SEC[k].intro)vars.push([v=>st.oct[k]=v,[-1,0,1]])});
  roles.forEach(r=>dsecs.forEach(k=>{if(SEC[k].intro)return;vars.push([v=>st.sel[r][k]=v,ROLE[r].opts.map((_,q)=>q)])}));
  if(dyn)dsecs.forEach(k=>vars.push([v=>st.dyn[k]=v,[0,1,2]]));return vars};
 const copy=()=>JSON.parse(JSON.stringify(st)),keep=copy();
 const attempt=vars=>{
  for(let t=0;t<10;t++){
   if(t>0){st=JSON.parse(JSON.stringify(keep));vars.forEach(([f,vals])=>f(R(vals)))}
   let best=score();
   for(let pass=0;pass<5&&!allOk();pass++){const order=vars.slice().sort(()=>Math.random()-.5);let moved=false;
    for(const [f,vals] of order){if(allOk())break;let bv_=null,bs=best;const kp=copy();
     for(const v of vals){st=JSON.parse(JSON.stringify(kp));f(v);const sc=score();if(sc<bs){bs=sc;bv_=v}}
     st=kp;if(bv_!==null){f(bv_);best=bs;moved=true}}
    if(!moved)break}
   if(allOk())return true}
  return false};
 if(attempt(mk(bv.filter(r=>r!=='M'||true),cv.includes('dyn'),bv.includes('M')||cv.includes('oct'))))return true;
 // 区間ごとに、このSTEPの項目の組み合わせを全部試す（楽器と高さを同時に変えないと直らない場合）
 const sect=(roles,oct,dyn)=>{const lists=[...(oct?[[-1,0,1]]:[]),...roles.map(r=>ROLE[r].opts.map((_,q)=>q))];if(lists.reduce((a,l)=>a*l.length,1)>700)return false;
  for(let pass=0;pass<2;pass++){let moved=false;
   for(const k of dsecs.slice().sort(()=>Math.random()-.5)){if(SEC[k].intro||allOk())continue;let best=score(),bc=null;const kp=copy();
    const walk=(d,acc)=>{if(d===lists.length){st=JSON.parse(JSON.stringify(kp));let q=0;if(oct)st.oct[k]=acc[q++];roles.forEach(r=>st.sel[r][k]=acc[q++]);const sc=score();if(sc<best){best=sc;bc=acc.slice()}return}for(const v of lists[d]){acc[d]=v;walk(d+1,acc)}};
    walk(0,[]);st=kp;if(bc){let q=0;if(oct)st.oct[k]=bc[q++];roles.forEach(r=>st.sel[r][k]=bc[q++]);moved=true}}
   if(allOk())return true;if(!moved)break}
  return allOk()};
 st=JSON.parse(JSON.stringify(keep));
 if(sect(bv,bv.includes('M')||cv.includes('oct'),false))return true;
 st=JSON.parse(JSON.stringify(keep)); // 足りなければ、メロディーの楽器や高さも動かして探す
 if(attempt(mk(RK,cv.includes('dyn'),true)))return true;
 st=keep;return false;
}
const finishText='完成！ ALL で通して聴いて、MIDI書出で保存できます（役割ごとのトラックに分かれます）';
function demoNotes(fn){
 const keep=st;st=JSON.parse(JSON.stringify(st));const v=V.all?{a:SEC[SF].a,b:SEC[SF].b}:V;fn(st,v);setOff();const out=[];
 for(let i=v.a;i<v.b;i++)barNotes(i).forEach(x=>out.push({...x,start:x.start+(i-v.a)*4,d:DYNF[st.dyn[secOf_(i)]]}));st=keep;setOff();return out;
}
// ---- 音色
let NZ=null;const noise=ctx=>{if(NZ&&NZ.sampleRate===ctx.sampleRate)return NZ;const b=ctx.createBuffer(1,ctx.sampleRate*.5,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return NZ=b};
const TIMB={ // type, 倍音, フィルター(周波数=f*a+b)、立ち上がり、伸ばしたときの音量、ビブラート、パン
 vn:{w:'sawtooth',w2:'sawtooth',det:8,a:.09,lp:[6,800],g:.5,vib:6,pan:-.3},vns:{w:'sawtooth',w2:'sawtooth',det:10,a:.1,lp:[5,600],g:.5,vib:5,pan:-.35},vc:{w:'sawtooth',w2:'sawtooth',det:6,a:.09,lp:[4,300],g:.55,vib:5,pan:.25},
 fl:{w:'sine',w2:'triangle',det:0,a:.06,lp:[3,1500],g:1,vib:5,pan:-.1,h2:.25},ob:{w:'sawtooth',a:.05,lp:[4,500],g:.55,vib:5,pan:.15,bp:1},cl:{w:'square',a:.05,lp:[3,600],g:.5,vib:4,pan:.1},fg:{w:'sawtooth',a:.06,lp:[3,300],g:.55,vib:3,pan:.3},
 hn:{w:'sawtooth',a:.12,lp:[2.5,350],g:.55,vib:0,pan:.2},tpt:{w:'sawtooth',a:.04,lp:[6,900],g:.5,vib:3,pan:0},tbn:{w:'sawtooth',a:.06,lp:[3.5,500],g:.55,vib:2,pan:.1},tuba:{w:'sawtooth',a:.07,lp:[3,150],g:.6,vib:0,pan:0},
 sax:{w:'sawtooth',a:.05,lp:[5,700],g:.5,vib:5,pan:-.25,bp:2},asax:{w:'sawtooth',a:.05,lp:[5,700],g:.5,vib:5,pan:-.2,bp:2},tsax:{w:'sawtooth',a:.05,lp:[4.5,500],g:.5,vib:5,pan:-.15,bp:2}};
const AMP={vn:.9,vns:.8,vc:1.1,fl:1.1,ob:.9,cl:1,fg:1.2,hn:1.1,tpt:.7,tbn:.8,tuba:1.6,sax:.85,asax:.85,tsax:.9,pizz:2,harp:1.6,timp:3,pno:1.4,ubass:2,ride:.8};
function playNote(ctx,dest,t,dur,x){
 const ins=x.ins||'vn',SUS=!['timp','pizz','harp','pno','ubass','ride'].includes(ins),eq=SUS&&EQON?Math.pow(10,-Math.max(-6,Math.min(6,(ins==='fl'?.4:.22)*(x.midi-70)))/20):1,base=eq*(x.hand==='M'?.07:.045)*(AMP[ins]||1)*(x.d===undefined?1:x.d)*(BB?2.6:1.9);
 if(ins==='timp'||ins==='pizz'||ins==='harp'||ins==='pno'||ins==='ubass'||ins==='ride'){
  const g=ctx.createGain(),f=mtof(x.midi);g.connect(dest);
  if(ins==='ride'){const n=ctx.createBufferSource();n.buffer=noise(ctx);const hp=ctx.createBiquadFilter();hp.type='highpass';hp.frequency.value=x.k?120:6500;const lp2=ctx.createBiquadFilter();if(x.k){lp2.type='lowpass';lp2.frequency.value=160}else{lp2.type='allpass'}n.connect(hp);hp.connect(lp2);lp2.connect(g);g.gain.setValueAtTime(base*(x.k?.9:.5),t);g.gain.exponentialRampToValueAtTime(.0001,t+(x.k?.12:.3));n.start(t);n.stop(t+.35);return}
  const o=ctx.createOscillator(),o2=ctx.createOscillator();o.type=ins==='timp'||ins==='ubass'?'sine':'triangle';o2.type='sine';o.frequency.value=f;o2.frequency.value=f*2;
  if(ins==='timp'){o.frequency.setValueAtTime(f*1.25,t);o.frequency.exponentialRampToValueAtTime(f,t+.08)}
  const g2=ctx.createGain();g2.gain.value=ins==='pno'?.3:.25;o2.connect(g2);g2.connect(g);o.connect(g);
  const len=ins==='timp'?.9:ins==='harp'?.8:ins==='pno'?Math.min(dur+.1,.8):ins==='ubass'?Math.min(dur+.05,.6):.28;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(base,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.start(t);o2.start(t);o.stop(t+len+.05);o2.stop(t+len+.05);return}
 const T=TIMB[ins]||TIMB.vn,f=mtof(x.midi),g=ctx.createGain(),lp=ctx.createBiquadFilter(),pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
 lp.type='lowpass';lp.frequency.value=Math.min(9000,f*T.lp[0]+T.lp[1]);lp.Q.value=.7;
 const o1=ctx.createOscillator();o1.type=T.w;o1.frequency.value=f;o1.connect(g);const oo=[o1];
 if(T.w2){const o2=ctx.createOscillator();o2.type=T.w2;o2.frequency.value=f*(T.h2?2:1);o2.detune.value=T.det||0;const g2=ctx.createGain();g2.gain.value=T.h2||.8;o2.connect(g2);g2.connect(g);oo.push(o2)}
 if(T.vib){const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=T.vib+.4;lg.gain.value=7;l.connect(lg);oo.forEach(o=>lg.connect(o.detune));oo.push(l)}
 const at=T.a,rel=.12,lev=base*T.g;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(lev,t+at);g.gain.setValueAtTime(lev,Math.max(t+at,t+dur-.02));g.gain.linearRampToValueAtTime(0,t+dur+rel);
 let node=g;if(T.bp){const bp=ctx.createBiquadFilter();bp.type='peaking';bp.frequency.value=T.bp===1?1100:1300;bp.gain.value=6;bp.Q.value=1;g.connect(bp);node=bp}
 node.connect(lp);if(pan){pan.pan.value=T.pan;lp.connect(pan);pan.connect(dest)}else lp.connect(dest);
 oo.forEach(o=>{o.start(t);o.stop(t+dur+rel+.05)});
}
// ---- スイング（再生だけ。8分音符の裏を3連の跳ねにする）
function TMAP(b){if(!st.swing)return b;const n=Math.floor(b+1e-9),f=b-n;return n+(f<.5?f*4/3:2/3+(f-.5)*2/3)}
const UI={get:()=>JSON.parse(JSON.stringify(st)),set:v=>{st=v;clearRes(P().tags.length);render();save()},bars:()=>V.b-V.a,
 notes:i=>{setOff();return barNotes(V.a+i).map(x=>({...x,vel:Math.round([60,80,100][st.dyn[secOf_(V.a+i)]]*(x.hand==='M'?1.1:.9)),d:DYNF[st.dyn[secOf_(V.a+i)]]}))},
 view:i=>{setOff();return barNotes(V.a+i).filter(playFilter)},range:()=>RNG};
// ---- MIDI（役割ごとのトラック・音色つき）
const GM={vn:40,vns:48,vc:42,fl:73,ob:68,cl:71,fg:70,hn:60,tpt:56,tbn:57,tuba:58,sax:65,asax:65,tsax:66,pizz:45,harp:46,timp:47,pno:0,ubass:32,ride:0};
const partInfo=(h,notes)=>{const role=ROLES.find(r=>r.hand===h);return h==='D'?{name:'Drums',drum:true,notes}:{name:role.label.split('（')[0].replace(/[^A-Za-z0-9 ]/g,'').trim()||h,program:GM[notes[0].ins]||0,notes}};
function midiFile(){
 const PPQ=480,by={};
 for(let i=0;i<UI.bars();i++)UI.notes(i).forEach(x=>(by[x.hand]=by[x.hand]||[]).push({...x,start:x.start+i*4}));
 const be=(v,n)=>Array.from({length:n},(_,k)=>(v>>>(8*(n-1-k)))&255),vl=v=>{const a=[v&127];while(v>>=7)a.unshift(v&127|128);return a},chunk=(id,d)=>[...id].map(c=>c.charCodeAt(0)).concat(be(d.length,4),d),name=t=>[0,255,3,t.length,...[...t].map(c=>c.charCodeAt(0))];
 const tracks=[chunk('MTrk',[0,255,81,3,...be(Math.round(6e7/BPM),3),0,255,88,4,4,2,24,8,0,255,47,0])];
 Object.entries(by).forEach(([h,a],q)=>{const role=ROLES.find(r=>r.hand===h),ch=h==='D'?9:(q>=9?q+1:q),ev=[];a.forEach(n=>{const on=Math.round(n.start*PPQ),off=Math.round((n.start+n.dur)*PPQ);ev.push([on,1,0x90|ch,n.midi,n.vel],[off,0,0x80|ch,n.midi,0])});ev.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
  let t=0;const d=name(role.label.split('（')[0]);if(h!=='D')d.push(0,0xC0|ch,GM[a[0].ins]||0);ev.forEach(e=>{d.push(...vl(e[0]-t),e[2],e[3],e[4]);t=e[0]});d.push(0,255,47,0);tracks.push(chunk('MTrk',d))});
 return new Uint8Array(chunk('MThd',[...be(1,2),...be(tracks.length,2),...be(PPQ,2)]).concat(...tracks));
}
setOff();
