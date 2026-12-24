// CSN020 L1 判定ロジック v1.1（決定的。Web/プラグイン共通の正本にする）
const CSN020 = (() => {
  // コードは実音名で持つ（キーを決めないMIX出題でも同じ判定を使う）
  const CHORDS = { C:[0,4,7], Dm:[2,5,9], E:[4,8,11], F:[5,9,0], G:[7,11,2], Am:[9,0,4], Em:[4,7,11],
    Cmaj7:[0,4,7,11], Dm7:[2,5,9,0], Em7:[4,7,11,2], E7:[4,8,11,2], Fmaj7:[5,9,0,4], G7:[7,11,2,5], Am7:[9,0,4,7],
    A7:[9,1,4,7], B7:[11,3,6,9], C7:[0,4,7,10], D7:[2,6,9,0], D:[2,6,9], Fm:[5,8,0], Bb:[10,2,5] };
  // L6：テンション（根音から積む順に並べる）
  Object.assign(CHORDS,{ Cadd9:[0,4,7,2], C6:[0,4,7,9], Cmaj9:[0,4,7,11,2], Dm9:[2,5,9,0,4], Dm6:[2,5,9,11],
    Fadd9:[5,9,0,7], F6:[5,9,0,2], Fmaj9:[5,9,0,4,7], G9:[7,11,2,5,9], G13:[7,11,5,9,4], Gsus4:[7,0,2],
    Am9:[9,0,4,7,11], 'Am(add9)':[9,0,4,11], 'E7(b9)':[4,8,11,2,5], Esus4:[4,9,11] });
  // L7：dim・aug・マイナーのツーファイブの m7(b5)（根音から積む順）
  Object.assign(CHORDS,{ Caug:[0,4,8], Eaug:[4,8,0], Gaug:[7,11,3], Bdim:[11,2,5], 'G#dim':[8,11,2], 'C#dim7':[1,4,7,10], 'G#dim7':[8,11,2,5], 'Bm7(b5)':[11,2,5,9] });
  // 特徴の音。メロディーにこの音がある小節でだけ、そのコードを使える
  const SPECIAL={ Caug:8, Eaug:0, Gaug:3, Bdim:5, 'G#dim':8, 'C#dim7':1, 'G#dim7':8, 'Bm7(b5)':5 };
  const COLOR={ C:['C#dim7','G#dim7','Bdim','Caug','Gaug'], Am:['G#dim','G#dim7','Bdim','Bm7(b5)','Caug','Eaug'] };
  COLOR.Mix=[...new Set([...COLOR.C,...COLOR.Am])];
  const hasSpecial=(bar,c)=>SPECIAL[c]===undefined||bar.some(n=>n.midi%12===SPECIAL[c]);
  // L5：分数コード（先頭がベース音）
  const NOTE={C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,Bb:10,B:11};
  for(const n of ['Am/C','G/D','C/E','Dm/F','C/G','Am/G','F/A','G/B','Dm/A','E/B','F/C','Am/E','E/G#']){
    const [up,b]=n.split('/'); CHORDS[n]=[NOTE[b],...CHORDS[up].filter(x=>x!==NOTE[b])]; }
  // ベース音 → 上に乗せられるコード（先頭が最初に入る候補）
  const BASS={ C:{C:['C','Am/C'],D:['Dm','G/D'],E:['C/E','Em'],F:['F','Dm/F'],G:['G','C/G','Am/G'],A:['Am','F/A'],B:['G/B']},
    Am:{A:['Am','F/A','Dm/A'],B:['E/B'],C:['C','Am/C','F/C'],D:['Dm'],E:['E','Am/E'],F:['F','Dm/F'],G:['G','Am/G'],'G#':['E/G#']} };
  // 根音 → 選べるテンション
  const VAR={ C:{C:['C','Cadd9','C6','Cmaj7','Cmaj9'],Dm:['Dm','Dm7','Dm9'],Em:['Em','Em7'],F:['F','Fadd9','F6','Fmaj7','Fmaj9'],G:['G','G7','G9','G13','Gsus4'],Am:['Am','Am7','Am9']},
    Am:{Am:['Am','Am7','Am9','Am(add9)'],C:['C','Cadd9','Cmaj7'],Dm:['Dm','Dm6','Dm7','Dm9'],E:['E','E7','E7(b9)','Esus4'],F:['F','Fadd9','Fmaj7','Fmaj9'],G:['G','G7','Gsus4']} };
  const merge=T=>{const o={};for(const m of ['C','Am'])for(const k in T[m])o[k]=[...new Set([...(o[k]||[]),...T[m][k]])];return o;};
  BASS.Mix=merge(BASS); VAR.Mix=merge(VAR);
  const suffix = c => (c.match(/(aug|dim7|dim|m7\(b5\))$/)||[])[1]||'';
  const rootPc = c => NOTE[c.match(/^[A-G][#b]?/)[0]];
  const colorTone = c => SPECIAL[c]===undefined?[]:[SPECIAL[c]];
  // 次に進むと自然な根音
  function leads(c,next){ const r=rootPc(c), n=(rootPc(next)-r+12)%12, x=suffix(c);
    if(x==='dim'||x==='dim7') return n===1||(r===11&&n===5);
    if(x==='aug') return n===5||n===9;
    if(x==='m7(b5)') return n===5;
    return true; }
  const bassName = c => c.includes('/') ? c.split('/')[1] : c.match(/^[A-G][#b]?/)[0];
  const SEVENTH = { C:'Cmaj7', Dm:'Dm7', Em:'Em7', E:'E7', F:'Fmaj7', G:'G7', Am:'Am7' };
  const base = c => { const m=c.match(/^([A-G][#b]?)(m(?!aj))?/); return m[1]+(m[2]||''); };
  // L2 で選べる3和音（7th はこれに付ける）
  const L2 = { C:['C','Dm','Em','F','G','Am'], Am:['Am','Dm','E','Em','F','G','C'], Mix:['C','Dm','Em','E','F','G','Am'] };
  const PREV_HOME = { C:['F','Dm','G'], Am:['Dm','E','Em','G'] }; // 終止の直前に置けるコード
  const L1_PAL = { C:['C','F','G','Am'], Am:['Am','Dm','E','F'], Mix:['C','Dm','E','F','G','Am'] };
  // Level 4：セカンダリードミナントとモーダルインターチェンジ。TO は自然に進める次のコード、WHY は判定時の説明
  const SPEC = { C:['A7','C7','D7','E7','Fm','Bb'], Am:['A7','B7','C7','D'], Mix:['A7','B7','C7','D7','E7','D','Fm','Bb'] };
  const TO = { A7:['Dm'], B7:['E','Em'], C7:['F'], D7:['G'], E7:['Am','F'], G7:['C','Am','Em'], Fm:['C','G'], Bb:['C','F'], D:['Am','E','G'] };
  const WHY = { C:{ A7:'Dm へ向かうドミナント（V/ii）', C7:'F へ向かうドミナント（V/IV）', D7:'G へ向かうドミナント（V/V）', E7:'Am へ向かうドミナント（V/vi）', Fm:'モーダルインターチェンジ（Cマイナーの iv）。切ない響きで C へ戻る', Bb:'モーダルインターチェンジ（Cマイナーの bVII）。ロックやポップスの定番' },
    Am:{ A7:'Dm へ向かうドミナント（V/iv）', B7:'E へ向かうドミナント（V/V）', C7:'F へ向かうドミナント（V/VI）', D:'モーダルインターチェンジ（Aドリアンの IV）。明るさが差し込む' } };
  // 度数や終止を数えるときの名前。そのキーのノンダイアトニックコードは、7 を外さず別のコードとして扱う
  const role = (mode,c) => SPEC[mode].includes(c) ? c : base(c);
  const triads = (level,view) => (level>=2?L2:L1_PAL)[view];
  const palette = (level,view) => level===7 ? [...new Set([...L2[view], ...L2[view].map(c=>SEVENTH[c]), ...COLOR[view]])] : level>=5 ? [...new Set(Object.values({5:BASS,6:VAR}[level][view]).flat())] : level>=2 ? [...new Set([...L2[view], ...L2[view].map(c=>SEVENTH[c]), ...(level===4?SPEC[view]:[])])] : L1_PAL[view];
  const MODES = {
    C:  { label:'C メジャー', chords:['C','F','G','Am'], roman:{C:'I',F:'IV',G:'V',Am:'vi',Dm:'ii',E:'III',Em:'iii'}, home:'C', sub:'F', dom:'G' },
    Am: { label:'A マイナー', chords:['Am','Dm','E','F'], roman:{Am:'i',Dm:'iv',E:'V',F:'VI',C:'III',G:'VII',Em:'v'}, home:'Am', sub:'Dm', dom:'E' },
  };
  const ALL = ['C','Dm','E','F','G','Am'];
  const PC = {C:0,'C#':1,D:2,'D#':3,E:4,F:5,'F#':6,G:7,'G#':8,A:9,'A#':10,B:11};
  // "E4:1 r:.5 D4:.5 | ..." → 小節ごとの音符（rは休符）
  function parse(src){
    return src.split('|').map(bar=>{ let t=0; const out=[];
      for(const tok of bar.trim().split(/\s+/)){ const [p,d]=tok.split(':'); const dur=+d;
        if(p!=='r'){ const m=p.match(/^([A-G]#?)(\d)$/); out.push({midi:12*(+m[2]+1)+PC[m[1]],start:t,dur}); }
        t+=dur; }
      out.length4=t; return out; });
  }
  const P=(mode,type,src)=>({mode,type,bars:parse(src)});
  
  // 1拍目か3拍目に鳴っている音（先取りを含む）、または1.5拍を超える音は「強い音」
  const isStrong = n => n.start===0 || (n.start<=2 && n.start+n.dur>2) || n.dur>1.5;
  function judgeBar(bar,chord){
    let miss=hasSpecial(bar,chord)?0:1, clash=0;
    for(const n of bar){
      if(!isStrong(n)) continue;
      if(!CHORDS[chord].includes(n.midi%12)) miss++;
      // maj7 の上で根音を強く鳴らすと、7度の音と半音でぶつかる
      else if(/maj[79]$/.test(chord) && n.midi%12===CHORDS[chord][0]) clash++;
    }
    return {miss:miss+clash, clash};
  }
  // 小節の並びだけで決まる観点（終止と流れ）
  function form(mode, ans, level){
    const {home,sub,dom}=MODES[mode], other=home==='C'?'Am':'C';
    const t=ans.map(c=>role(mode,c)), last=t[t.length-1], pen=t[t.length-2];
    const iss=[]; let c2='o';
    if(last===other){ c2='d'; iss.push(`このメロディーは ${home} を中心に聞こえます（${other} で終わると着地の色が変わる）`); }
    else if(last!==home){ c2='x'; iss.push(`最後が ${home} で終わっていない`); }
    else{
      if(t[0]!==home){ c2='d'; iss.push(`最初が ${home} でない（始まりが不安定）`); }
      const ok=level===4&&mode==='C'?[...PREV_HOME.C,'Fm','Bb']:level>=2?PREV_HOME[mode]:[sub,dom];
      if(!ok.includes(pen)){ c2='d'; iss.push(`終止の直前が ${ans[ans.length-2]}（${ok.join(' か ')} から戻ると終わった感じが出る）`); }
    }
    let c3='o'; const iss3=[];
    const subs=level>=2?(mode==='C'?['F','Dm']:['Dm']):[sub];
    for(let i=1;i<ans.length;i++){
      if(t[i-1]===dom && subs.includes(t[i])){ c3='d'; iss3.push(`${i}→${i+1}小節 ${ans[i-1]}→${ans[i]} は逆戻りに聞こえやすい`); }
      // G7 やノンダイアトニックコードは、行き先があると自然
      else if(/sus4$/.test(ans[i-1]) && ans[i]!==ans[i-1] && ![base(ans[i-1]),home].includes(t[i])){ c3='d'; iss3.push(`${i}→${i+1}小節 ${ans[i-1]} は ${base(ans[i-1])} か ${home} に進むと解決する`); }
      else if(level>=2 && (ans[i-1]==='G7'||ans[i-1]==='E7'||(level===4&&SPEC[mode].includes(ans[i-1]))) && ans[i]!==ans[i-1]){
        const to=TO[ans[i-1]];
        if(!to.includes(t[i])){ c3='d'; iss3.push(`${i}→${i+1}小節 ${ans[i-1]} の次は ${to.join(' か ')} に進むと解決する`); }
      }
    }
    let run=1,mx=1; for(let i=1;i<t.length;i++){ run = t[i]===t[i-1]?run+1:1; mx=Math.max(mx,run); }
    if(mx>=4){ c3='d'; iss3.push('同じコードが4小節以上続き動きが乏しい'); }
    return {c2,c3,iss,iss3};
  }
  // テンション＝3和音にも7度にも含まれない音
  const tension = c => { if(!/(add9|6|9\)?|13|sus4)$/.test(c)) return []; const t=CHORDS[c], r=t[0], tri=CHORDS[base(c)]||[];
    return t.filter(x=>!tri.includes(x) && ![10,11].includes((x-r+12)%12)); };
  const isNew = c => /7$/.test(c) || c==='Em' || c==='Dm';
  function judge(prob, ans, level=1){
    const bars = prob.bars.map((b,i)=>judgeBar(b,ans[i]));
    const miss = bars.reduce((a,b)=>a+b.miss,0);
    const c1 = miss===0?'o':(miss===1?'d':'x');
    const n1 = bars.map((b,i)=>b.clash?`${i+1}小節：${ans[i]} の上の ${base(ans[i])[0]} の音が半音でぶつかる（3和音にする）`:b.miss?`${i+1}小節：強い拍か長い音が ${ans[i]} に入っていない`:null).filter(Boolean);
    const f=form(prob.mode,ans,level), out={bars, c1, c2:f.c2, c3:f.c3, notes:{c1:n1, c2:f.iss, c3:f.iss3}};
    if(level===2){
      // L2 の課題：覚えたコードを実際に使う（Am の Dm は L1 で既出なので数えない）
      const used=ans.filter(c=>isNew(c)&&!(prob.mode==='Am'&&c==='Dm'));
      out.c4=used.length?'o':'x'; out.notes.c4=used.length?[]:['Em・7th のコード（C のキーでは Dm も）をどこかの小節で使いましょう'];
    }
    if(level===4){
      const used=[...new Set(ans.filter(c=>SPEC[prob.mode].includes(c)))];
      out.c4=used.length?'o':'x'; out.notes.c4=used.length?[]:['ノンダイアトニックコード（下段）をどこかの小節で使いましょう'];
      out.why=used.map(c=>`${c}：${WHY[prob.mode][c]}`);
    }
    if(level===5){ // ベースライン：分数コードはベースが隣の音へ動く（か保つ）所で使う。両端は基本形
      const bs=ans.map(c=>NOTE[bassName(c)]), step=(a,b)=>{const d=((b-a)%12+12)%12; return Math.min(d,12-d)<=2;};
      const iss=[]; let c4='o';
      ans.forEach((c,i)=>{ if(!c.includes('/'))return;
        if(i===0||i===ans.length-1){ c4='x'; iss.push(`${i+1}小節：最初と最後は分数コードにしない（${base(c)}）`); }
        else if(!step(bs[i-1],bs[i])&&!step(bs[i],bs[i+1])){ if(c4==='o')c4='d'; iss.push(`${i+1}小節：${c} のベースが前後どちらとも離れている`); } });
      if(!prob.user&&!ans.some(c=>c.includes('/'))){ c4='x'; iss.push('分数コードを1つ以上使い、ベースを隣の音へつなげましょう'); }
      out.c4=c4; out.notes.c4=iss;
    }
    if(level===6&&!prob.user){ // テンション：メロディーにある音を和音に取り込めているか
      const used=ans.map((c,i)=>({c,i,t:tension(c)})).filter(x=>x.t.length);
      const hit=used.some(x=>prob.bars[x.i].some(n=>x.t.includes(n.midi%12)));
      out.c4=hit?'o':used.length?'d':'x';
      out.notes.c4=hit?[]:used.length?['テンションは入っていますが、その音がメロディーにある小節で使うと効果がはっきりします']:['add9・6・9・13・sus4 などを1つ以上使いましょう'];
    }
    if(level===7){ // dim・aug・♭5 は行き先がそろって初めて効く
      const iss=[]; let c4='o';
      ans.forEach((c,i)=>{ if(i<ans.length-1&&suffix(c)&&ans[i+1]!==c&&!leads(c,ans[i+1])){ c4='d'; iss.push(`${i+1}→${i+2}小節：${c} の次が ${ans[i+1]} だと解決しない`); } });
      if([0,ans.length-1].some(i=>suffix(ans[i]))){ c4='d'; iss.push('最初と最後は aug などを使わず、主和音のままにします'); }
      if(!prob.user&&!ans.some(suffix)){ c4='x'; iss.push('下段の dim・aug・m7(b5) を1つ以上使いましょう'); }
      out.c4=c4; out.notes.c4=iss;
    }
    if(prob.user&&(level===2||level===4)){ delete out.c4; delete out.notes.c4; }
    out.ok=out.c1==='o'&&out.c2==='o'&&out.c3==='o'&&(!out.c4||out.c4==='o');
    return out;
  }
  // 解を順に探す（解答例用）。小節に合うコードだけを総当たりし、limit 件で打ち切る
  function allOk(prob, pal, level=1, limit=50){
    const names=pal||MODES[prob.mode].chords, out=[], n=prob.bars.length, home=MODES[prob.mode].home;
    const cand=prob.bars.map((b,i)=>names.filter(c=>judgeBar(b,c).miss===0 && (i!==n-1&&i!==0||base(c)===home)));
    let budget=200000;
    const rec=(i,cur)=>{ if(out.length>=limit||--budget<0) return; if(i===n){ if(judge(prob,cur,level).ok) out.push(cur.slice()); return;} for(const c of cand[i]){ cur.push(c); rec(i+1,cur); cur.pop(); } };
    rec(0,[]); return out;
  }
  // 別解：自分の答えから1小節、次に2小節だけ変えて○になるもの
  function near(prob, ans, pal, level=1, limit=3, lock=[]){
    const out=[], n=ans.length, fit=prob.bars.map((b,i)=>pal.filter(c=>c!==ans[i]&&(!lock.includes(i)||(base(c)===base(ans[i])&&!suffix(c)))&&judgeBar(b,c).miss===0));
    const tryIt=a=>{ if(out.length<limit && judge(prob,a,level).ok) out.push(a); };
    for(let i=0;i<n;i++) for(const c of fit[i]){ const a=ans.slice(); a[i]=c; tryIt(a); }
    for(let i=0;i<n;i++) for(let k=i+1;k<n;k++) for(const c of fit[i]) for(const d of fit[k]){ if(out.length>=limit) return out; const a=ans.slice(); a[i]=c; a[k]=d; tryIt(a); }
    return out;
  }
  const PROBLEMS = [
  // ---- C major / 基本
  P('C','基本','E4:2 C4:1 D4:1 | F4:2 A4:1 G4:1 | G4:2 B4:1 A4:1 | C4:4'),
  P('C','基本','C4:2 E4:2 | A4:2 C4:2 | G4:2 B4:1 G4:1 | C4:4'),
  P('C','基本','G4:2 E4:2 | C4:2 A4:2 | D4:2 G4:2 | E4:4'),
  P('C','基本','C4:1 E4:1 G4:2 | C4:1 D4:1 A4:2 | G4:1 A4:1 B4:2 | C4:4'),
  P('C','基本','E4:1 D4:1 C4:2 | D4:1 B4:1 G4:2 | G4:2 B4:2 | C4:4'),
  P('C','基本','E4:2 G4:1 E4:1 | C4:2 A4:2 | B4:2 G4:2 | C4:4'),
  P('C','基本','G4:2 E4:2 | A4:2 F4:2 | B4:2 G4:2 | E4:4'),
  P('C','基本','E4:1 D4:1 C4:2 | C4:2 E4:2 | G4:1 A4:1 B4:2 | C4:4'),
  // ---- C major / 歌メロ
  P('C','歌メロ','E4:.5 E4:.5 E4:.5 D4:.5 E4:1 G4:1 | A4:1.5 G4:.5 F4:1 r:1 | D4:.5 D4:.5 E4:.5 F4:.5 G4:2 | E4:1 D4:.5 C4:.5 C4:2'),
  P('C','歌メロ','r:.5 G4:.5 G4:.5 A4:.5 G4:1 E4:1 | r:.5 E4:.5 E4:.5 D4:.5 C4:2 | r:.5 F4:.5 F4:.5 G4:.5 A4:1 F4:1 | G4:3 r:1 | r:.5 G4:.5 G4:.5 A4:.5 G4:1 E4:1 | A4:1 G4:.5 F4:.5 A4:2 | B4:1 A4:.5 G4:.5 D4:1 E4:.5 D4:.5 | C4:3 r:1'),
  P('C','歌メロ','G4:1.5 E4:.5 G4:1 C5:1 | C5:1 B4:.5 A4:.5 A4:2 | A4:1 G4:.5 F4:.5 A4:1 C5:1 | B4:2 G4:1 r:1 | E4:1.5 F4:.5 G4:1 E4:1 | F4:1 E4:.5 D4:.5 C4:2 | D4:1 E4:.5 F4:.5 G4:1 B4:1 | C5:3 r:1'),
  P('C','歌メロ','C4:.5 D4:.5 E4:1 E4:.5 D4:.5 C4:1 | E4:.5 F4:.5 G4:1 E4:2 | F4:.5 G4:.5 A4:1 A4:.5 G4:.5 F4:1 | D4:1 E4:.5 D4:.5 G4:2 | E4:.5 F4:.5 G4:1 C5:1 G4:1 | A4:1.5 G4:.5 F4:2 | D4:1 E4:1 B4:1 D4:1 | C4:4'),
  P('C','歌メロ','r:1 E4:.5 F4:.5 G4:1.5 A4:.5 | G4:1 E4:1 C4:2 | r:1 F4:.5 G4:.5 A4:1.5 B4:.5 | G4:3 r:1'+' | r:1 E4:.5 F4:.5 G4:1.5 C5:.5 | C5:1 A4:1 F4:2 | G4:1 F4:.5 E4:.5 D4:1 B3:1 | C4:3 r:1'),
  P('C','歌メロ','E4:1 G4:.5 G4:1 E4:.5 D4:1 | C4:1 D4:.5 E4:.5 E4:2 | F4:1 A4:.5 A4:1 G4:.5 F4:1 | B4:1.5 D4:.5 D4:2 | E4:1 G4:.5 G4:1 A4:.5 C5:1 | C5:1 A4:.5 F4:.5 A4:2 | G4:1 D4:1 B3:1 D4:1 | C4:4'),
  P('C','歌メロ','G4:1 A4:.5 E4:.5 E4:2 | C5:1 B4:.5 A4:.5 A4:2 | F4:.5 F4:.5 A4:1 F4:.5 G4:.5 C4:1 | D4:1 G4:2 r:1 | E4:1 A4:1 C5:1 B4:.5 A4:.5 | A4:2 F4:2 | B4:1 A4:.5 G4:.5 G4:1 D4:1 | E4:3 r:1'),
  // ---- A minor / 基本
  P('Am','基本','A4:2 E4:2 | F4:2 D4:2 | B4:2 G#4:2 | A4:4'),
  P('Am','基本','E4:1 C4:1 A4:2 | D4:1 F4:1 A4:2 | E4:1 B4:1 G#4:2 | A4:4'),
  P('Am','基本','C5:2 A4:2 | A4:2 F4:2 | G#4:2 B4:2 | A4:4'),
  P('Am','基本','A4:1 B4:1 C5:2 | D5:2 F4:2 | E4:1 F4:1 G#4:2 | A4:4'),
  P('Am','基本','E4:2 A4:2 | C4:2 A4:2 | E4:2 B4:2 | C4:4'),
  P('Am','基本','C4:1 D4:1 E4:2 | F4:2 C5:2 | B4:2 E4:2 | A4:4'),
  // ---- A minor / 歌メロ
  P('Am','歌メロ','A4:1 A4:.5 B4:.5 C5:1 B4:.5 A4:.5 | E4:3 r:1 | F4:.5 F4:.5 A4:1 D5:1 C5:.5 A4:.5 | B4:2 G#4:1 r:1 | C5:1 C5:.5 B4:.5 A4:1 E4:1 | F4:1 G4:.5 A4:.5 D4:2 | B4:1 A4:.5 G#4:.5 E4:1 G#4:1 | A4:3 r:1'),
  P('Am','歌メロ','r:.5 E4:.5 A4:.5 B4:.5 C5:1.5 B4:.5 | A4:1 E4:1 C4:2 | r:.5 D4:.5 F4:.5 G4:.5 A4:1.5 F4:.5 | E4:2 B4:1 r:1 | r:.5 E4:.5 A4:.5 B4:.5 C5:1.5 D5:.5 | C5:1 A4:1 F4:2 | E4:1 F4:.5 E4:.5 B4:1 G#4:1 | A4:4'),
  P('Am','歌メロ','E5:1.5 D5:.5 C5:1 A4:1 | D5:1.5 C5:.5 A4:2 | B4:1 C5:.5 B4:.5 G#4:1 E4:1 | A4:3 r:1'),
  P('Am','歌メロ','A4:.5 G4:.5 E4:1 A4:.5 B4:.5 C5:1 | C5:.5 B4:.5 A4:1 F4:2 | D4:.5 E4:.5 F4:1 A4:.5 G4:.5 F4:1 | G#4:1 F4:.5 E4:.5 E4:2 | C5:1 B4:.5 A4:.5 E4:2 | A4:1 G4:.5 F4:.5 C5:2 | B4:1 E4:1 G#4:1 B4:1 | A4:4'),
  ];
  // 無限生成：先にコード進行を作り、それに合う旋律を作る（必ず解がある）。seed が同じなら同じ問題。
  function rng(a){ return ()=>{ a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t^=t+Math.imul(t^t>>>7,61|t); return ((t^t>>>14)>>>0)/4294967296; }; }
  const RHY = { '基本':[[2,2],[2,1,1],[1,1,2],[1,1,1,1]],
    '歌メロ':[[.5,.5,.5,.5,1,1],[1.5,.5,1,-1],[-.5,.5,.5,.5,1,1],[1,.5,.5,2],[1,1,.5,.5,1],[-1,.5,.5,1.5,.5]] };
  const END = { '基本':[[4],[2,2]], '歌メロ':[[3,-1],[2,2]] };
  const TEMPLATES={
    5:{C:{4:['C C/E F C','C F/A G C','C C/G G C','C G/B G C'],8:['C G/B Am Am/G F C/E G C','C C/E F G Am F/A G C','C C/E F C/G G Am G C','C Am F F/A C/G G G C']},
       Am:{4:['Am Am/C Dm Am','Am F/A Dm Am','Am Am/E E Am','Am Am/C E/B Am'],8:['Am E/G# Am/G F Am/E Dm E Am','Am Am/G F Am/E Dm Am/C E Am','Am Am/C Dm Dm/F Am/E E E Am']}},
    6:{C:{4:['Cadd9 Am9 Fmaj9 C','C Dm9 G13 Cadd9','Cadd9 F6 Gsus4 C','C Am7 G9 C6'],8:['Cadd9 Am9 Dm9 Gsus4 C Fmaj9 G9 Cadd9','C Cmaj9 F6 G Am9 Dm9 G13 C','Cadd9 Em7 Fadd9 G13 Am9 Dm9 Gsus4 C']},
       Am:{4:['Am9 Dm9 E7(b9) Am','Am Fmaj9 Esus4 Am','Am(add9) Dm6 E7 Am'],8:['Am9 Fmaj9 Dm9 E7(b9) Am Dm6 Esus4 Am','Am(add9) Cadd9 Fadd9 G7 Am9 Dm9 E7 Am']}},
    7:{C:{4:['C C#dim7 Dm C','C Caug F C','C F Gaug C','C Am Gaug C'],8:['C Am C C#dim7 Dm Dm G C','C Caug Am F G#dim7 Am G C','C C#dim7 Dm G Em F Gaug C','C Bdim C Caug F Dm G C']},
       Am:{4:['Am Bm7(b5) E Am','Am Dm Eaug Am','Am Bdim E Am'],8:['Am G#dim7 Am Dm F Bm7(b5) E Am','Am Caug F Dm Bm7(b5) E Eaug Am','Am Am Dm G#dim Am Bdim E Am']}} };
  function generate(seed, mode, type, level=1){
    const R=rng(seed), pick=a=>a[Math.floor(R()*a.length)];
    const M=MODES[mode], n=type==='歌メロ'?8:4, {home,sub,dom}=M;
    let prog;
    if(level>=5) prog=pick(TEMPLATES[level][mode][n]).split(' ');
    else for(;;){
      if(level>=2){
        const tri=L2[mode], any=()=>{const c=pick(tri); return R()<.3?SEVENTH[c]:c;};
        prog=Array.from({length:n},(_,i)=>i===0||i===n-1?home:i===n-2?pick([...PREV_HOME[mode], dom, SEVENTH[dom]]):any());
      } else prog=Array.from({length:n},(_,i)=>i===0||i===n-1?home:i===n-2?pick([sub,dom,dom]):pick(M.chords));
      if(level===4){ // ノンダイアトニックコードを1つ入れ、次を行き先にする
        const s=pick(SPEC[mode]), i=1+Math.floor(R()*(n-2)), next=pick(TO[s]);
        prog[i]=s; if(i+1<n-1) prog[i+1]=mode==='Am'&&next==='G'?'G':next;
      }
      const f=form(mode,prog,level);
      if(f.c2==='o'&&f.c3==='o'&&(level!==2||prog.some(c=>isNew(c)&&!(mode==='Am'&&c==='Dm')))&&(level!==4||prog.some(c=>SPEC[mode].includes(c)))) break;
    }
    const lo=mode==='C'?60:57, hi=76, white=[0,2,4,5,7,9,11], range=[];
    for(let m=lo;m<=hi;m++) range.push(m);
    let prev=pick(range.filter(m=>CHORDS[home].includes(m%12)&&m>=64&&m<=72));
    let bars=prog.map((c,i)=>{
      // コードに合わせて半音変える音（例：D7 の上では F→F#）
      const alt={...(base(c)==='E'?{7:8}:{}),...({A7:{0:1},B7:{2:3,5:6},C7:{11:10},D7:{5:6},D:{5:6},Fm:{9:8},Bb:{11:10},'C#dim7':{0:1,11:10},'G#dim':{7:8},'G#dim7':{7:8},Caug:{7:8},Gaug:{2:3}}[c]||{})};
      const scale=range.filter(m=>white.includes(m%12)).map(m=>alt[m%12]===undefined?m:m-m%12+alt[m%12]);
      const tones=range.filter(m=>CHORDS[c].includes(m%12)&&!(/maj[79]$/.test(c)&&m%12===CHORDS[c][0]));
      let want=level===6?tension(c):level===7?colorTone(c):[];
      const rhythm=pick((i===n-1?END:RHY)[type]); let t=0; const out=[];
      rhythm.forEach((d,k)=>{
        const dur=Math.abs(d), start=t; t+=dur; if(d<0) return;
        const isFinal=i===n-1 && !rhythm.slice(k+1).some(x=>x>0);
        const strong=start===0||(start<=2&&start+dur>2)||dur>1.5;
        let m;
        if(isFinal){ const tonic=range.filter(x=>x%12===(mode==='C'?0:9)); m=tonic.sort((a,b)=>Math.abs(a-prev)-Math.abs(b-prev))[0]; }
        else if(strong&&want.length){ m=range.filter(x=>want.includes(x%12)).sort((a,b)=>Math.abs(a-prev)-Math.abs(b-prev))[0]; want=[]; }
        else if(strong){ const near=tones.filter(x=>Math.abs(x-prev)<=5); m=near.length?pick(near):tones[0]; }
        else if(type==='歌メロ'&&R()<.25&&scale.includes(prev)) m=prev;
        else{ let at=0; scale.forEach((x,q)=>{ if(Math.abs(x-prev)<Math.abs(scale[at]-prev)) at=q; });
          let dir=R()<.5?-1:1; if(at+dir<0||at+dir>=scale.length) dir=-dir;
          if(Math.abs(scale[at+dir]-prev)>2 && scale[at-dir]!==undefined) dir=-dir; // 増2度の跳躍を避ける
          m=scale[at+dir]; }
        out.push({midi:m,start,dur}); prev=m;
      });
      out.length4=t; return out;
    });
    return {mode,type,bars,seed,level,answer:prog};
  }
  return {CHORDS,MODES,ALL,SEVENTH,SPEC,BASS,VAR,COLOR,suffix,colorTone,hasSpecial,bassName,tension,judgeBar,base,triads,palette,PROBLEMS,judge,allOk,near,parse,generate};
})();
if(typeof module!=='undefined') module.exports=CSN020;
