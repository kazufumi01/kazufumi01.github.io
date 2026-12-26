// Study Note — channel-strip panel: EQ → Saturation → Compressor per track. Display on top, controls below
// (EQ like Pro-Q / EQ Eight, Comp like Pro-C: level history + gain reduction, transfer curve inset). Uses EQCore + SNEQ engine.
(function(){
const FMIN=20,FMAX=20000;
const ZONES=[[20,60,'超低域（ゴロつき）','sub (rumble)'],[60,150,'低域（土台）','lows (body)'],[150,350,'ローミッド（濁り・膨らみ）','low mids (mud)'],
  [350,800,'中低域（こもり・箱鳴り）','lower mids (boxy)'],[800,2000,'中域（芯・鼻声）','mids (core, nasal)'],[2000,6000,'中高域（刺さり・明瞭さ）','upper mids (harsh, clear)'],
  [6000,12000,'高域（歯擦音・きらめき）','highs (sibilance, sparkle)'],[12000,20000,'超高域（空気感）','air']];
const TYPE={bell:['ベル','Bell'],lc:['ローカット','Low cut'],hc:['ハイカット','High cut'],ls:['ローシェルフ','Low shelf'],hs:['ハイシェルフ','High shelf']};
const TRACK={lead:['リード（歌の代わり）','Lead (vocal stand-in)'],keys:['キーボード','Keys'],bass:['ベース','Bass'],drums:['ドラム（キック・スネア）','Drums (kick, snare)'],hats:['ハイハット・シンバル','Hats & cymbals'],master:['マスター（2MIX）','Master (2-mix)'],drbus:['ドラムバス（ドラム＋ハット）','Drum bus (drums + hats)'],inbus:['楽器バス（ベース＋キー）','Inst bus (bass + keys)']};
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const fdB=g=>{const r=Math.round(g*10)/10;return (r>0?'+':r<0?'−':'±')+Math.abs(r).toFixed(1).replace(/\.0$/,'')+' dB';};
const cut=t=>t==='lc'||t==='hc';
const DEVN={eq:['EQ','EQ'],sat:['サチュレーション','Saturation'],comp:['コンプ','Compressor'],mod:['モジュレーション','Modulation'],img:['ステレオ','Stereo'],lim:['リミッター','Limiter']};
const MODT={chorus:['コーラス','Chorus'],flanger:['フランジャー','Flanger']};
const SATT={tape:['テープ','Tape'],tube:['真空管','Tube']};
// streaming playback models: target LUFS, raises quiet tracks (up to the peak headroom)?, name. Only Spotify publishes its figures.
const SVC={spotify:[-14,true,['Spotify（−14）','Spotify (−14)']],apple:[-16,true,['Apple Music（約 −16）','Apple Music (about −16)']],youtube:[-14,false,['YouTube（約 −14・下げのみ）','YouTube (about −14, down only)']]};
const DEFSTRIP=()=>({sat:{on:false,drive:0,type:'tape',mix:1},comp:{on:false,thr:0,ratio:3,att:10,rel:150,knee:6,makeup:0},mod:{on:false,type:'chorus',rate:0.8,depth:3,delay:12,fb:0,mix:0.5},img:{on:false,width:1,haas:0,pol:false},lim:{on:false,gain:0,ceil:-1,rel:80,la:0,clip:'off',clthr:-3,tpm:false}});
function mount(root,C,L){
  // Flat Instrument palette (same tokens as the MSN plugins): the SVG code below is written with the paper colours, remapped here when C.flat.
  const FM={'#2b2722':'#8be9ff','#a5472a':'#ff6b5e','#a5472b':'#ffb84d','#aea493':'#a3b1c2','#efe7d6':'#1c242e','#ebe2cf':'#1c242e','#c4ad82':'#2b3542','#776d60':'#a3b1c2','#ffffff':'#151a21','#d2c6af':'#2b3542','#e5dbc8':'#2b3542','#2c4a6e':'#8be9ff'};
  const FX=C.flat?h=>h.replace(/#[0-9a-fA-F]{6}\b/g,m=>FM[m.toLowerCase()]||m).replace(/fill="#fff"/g,'fill="#0e1115"').replace(/opacity="\.35"/g,'opacity=".14"'):h=>h;
  const T=(ja,en)=>L==='en'?en:ja,tn=t=>TYPE[t][L==='en'?1:0],zone=f=>{const z=ZONES.find(z=>f<z[1])||ZONES[ZONES.length-1];return z[L==='en'?3:2];};
  const E=SNEQ.create({target:C.target||'lead'});
  const DEVS=C.devices||['eq'];
  {const its=(SN_COURSE[C.course||'basic']||{items:[]}).items,ix=its.findIndex(x=>x.slug===C.slug);E.setMix(C.mix||SN_CHAIN.mix(ix<0?0:ix));}
  const S={tracks:{},strips:{},dev:DEVS[0],sel:0,hot:[],zones:C.zones||[],target:E.target};
  const strip=()=>S.strips[S.target]||(S.strips[S.target]=DEFSTRIP());
  const hist=[];let lvNow=[-90,-90,0];
  const defBands=()=>JSON.parse(JSON.stringify(C.defaultBands||[{type:'lc',f:20,slope:12},{type:'bell',f:1000,g:0,q:1}]));
  Object.defineProperty(S,'bands',{get(){return S.tracks[S.target]||(S.tracks[S.target]=defBands());},set(v){S.tracks[S.target]=v;}});
  let step=null,dragging=null,raf=0,amt=null;
  root.innerHTML=`
  <div class="sn-bar"><h2 id="q-dev">EQ</h2>
    <button class="sn-btn pri" id="q-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="q-byp" type="button" aria-pressed="false" title="${T('EQを一時的に外して聴き比べる','Hear the track without EQ')}">Bypass</button>
    <button class="sn-btn sn-tog solo" id="q-solo" type="button" aria-pressed="false" title="${T('このトラックだけを聴く','Hear this track alone')}">Solo</button>
    ${C.match?`<button class="sn-btn sn-tog solo" id="q-match" type="button" aria-pressed="false" title="${T('Bypass と比べるとき、音量を自動でそろえる','Auto-match the level when you compare with Bypass')}">${T('音量そろえ','Match level')}</button>`:''}
    ${C.norm?`<button class="sn-btn sn-tog solo" id="q-norm" type="button" aria-pressed="false" title="${T('配信サービスが −14 LUFS にそろえて再生する様子を再現','Hear it the way a streaming service plays it, normalised to −14 LUFS')}">${T('配信で再生（−14 LUFS）','Play as streamed (−14 LUFS)')}</button>`:''}
    ${C.services?`<select id="q-svc" aria-label="${T('配信サービス','Streaming service')}">${Object.keys(SVC).map(k=>`<option value="${k}">${SVC[k][2][L==='en'?1:0]}</option>`).join('')}</select>`:''}
    ${DEVS.some(d=>d==='img'||d==='lim')?`<button class="sn-btn sn-tog solo" id="q-mono" type="button" aria-pressed="false" title="${T('全体をモノラルで聴く','Hear the whole mix in mono')}">Mono</button>`:''}
    <select id="q-trk" aria-label="${T('EQをかけるトラック','Track to EQ')}">${(C.targets||SNEQ.NAMES).map(k=>`<option value="${k}">${TRACK[k][L==='en'?1:0]}</option>`).join('')}</select>
    ${DEVS.length>1?`<span class="sn-slots" id="q-slots">${DEVS.map((d,i)=>`${i?'<i>→</i>':''}<button type="button" class="sn-btn" data-dev="${d}">${DEVN[d][L==='en'?1:0]}</button>`).join('')}</span>`:''}
    <span class="sn-sp"></span>
    <button class="sn-btn" id="q-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-hint" id="q-hint">${T('▶ 再生（スペースキー）で、音の動きがグラフに出ます。','Press ▶ Play (space) to see the sound move on the graph.')}</div>
  <div class="sn-disp"><svg id="q-g" aria-label="EQ curve"></svg>
    <div class="sn-meter" title="${T('このトラックの EQ 前 / 後','This track before / after EQ')}"><div><i id="q-min"></i><span>IN</span></div><div class="gr" id="q-grw"><i id="q-gr"></i><span>GR</span></div><div><i id="q-mout"></i><span>OUT</span></div></div></div>
  <div class="sn-strip">
    <div class="sn-grp q-eq"><small>Band</small><div class="sn-bands" id="q-bands"></div></div>
    <div class="sn-grp q-eq"><small>Controls</small><div class="sn-knobs" id="q-knobs"></div></div>
    <div class="sn-grp q-nq"><small id="q-onl">Power</small><label class="sn-dyn"><input type="checkbox" id="q-on"> ON</label><div class="sn-bands" id="q-types"></div></div>
    <div class="sn-grp q-nq"><small>Controls</small><div class="sn-knobs" id="q-dknobs2"></div></div>
    <div class="sn-grp q-eq" id="q-dynwrap"><small>Dynamic</small><label class="sn-dyn"><input type="checkbox" id="q-dyn"> ON</label><div class="sn-knobs" id="q-dknobs"></div></div>
    <div class="sn-now" id="q-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#q-g');
  // ---------- Flat Instrument side column (comp pages): VU, READOUT, JUDGE — same parts as MSN040 ----------
  const FLATC=!!C.flat&&DEVS.includes('comp');
  let vuDb=-30,jres=null;
  if(FLATC){
    const tk=[[-20,'20'],[-10,'10'],[-5,'5'],[0,'0'],[3,'+3']],ang=v=>(-50+100*(v+20)/23)*Math.PI/180,pt=(a,r)=>[(120+r*Math.sin(a)).toFixed(1),(118-r*Math.cos(a)).toFixed(1)];
    const vuStatic=tk.map(([v,l])=>{const a=ang(v),p1=pt(a,92),p2=pt(a,100),p3=pt(a,112);return `<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="${v>=0?'#ff6b5e':'#a3b1c2'}" stroke-width="2"/><text x="${p3[0]}" y="${p3[1]}" font-size="11" fill="${v>=0?'#ff6b5e':'#a3b1c2'}" text-anchor="middle" font-family="IBM Plex Mono,monospace">${l}</text>`;}).join('');
    const arc=(v0,v1)=>{const a=pt(ang(v0),96),b=pt(ang(v1),96);return `M${a[0]} ${a[1]} A96 96 0 0 1 ${b[0]} ${b[1]}`;};
    const RD=[['grp','GR peak',T('強い音でどれだけ下がったか（最大）。初級の目安は 3〜6 dB。','How far the loud notes were pushed down (maximum). Aim for 3–6 dB at this level.')],
      ['act','Active time',T('コンプが働いていた時間の割合。ずっと働きっぱなしだと、音が潰れた感じになります。','Share of time the compressor was working. If it never lets go, the sound feels squashed.')],
      ['rng','Range shrink',T('大きい音と小さい音の差が、何 dB 縮んだか。このステップの狙いの数字です。','How many dB the gap between loud and quiet parts shrank. This is the number this step aims for.')],
      ['dif','Level diff',T('出力の平均が入力より何 dB 下がったか。Makeup で戻すと 0 dB に近づきます。','How much lower the output sits than the input on average. Makeup brings it back toward 0 dB.')]];
    const side=document.createElement('aside');side.className='sn-side';
    side.innerHTML=`<div class="sn-box"><h3>VU <small>${T('OUT ／ 0 VU = −18 dBFS','OUT / 0 VU = −18 dBFS')}</small></h3>
      <svg id="q-vu" viewBox="0 0 240 134" role="img" aria-label="VU meter (output)"><path d="${arc(-20,0)}" fill="none" stroke="#2b3542" stroke-width="3"/><path d="${arc(0,3)}" fill="none" stroke="#ff6b5e" stroke-width="3"/>${vuStatic}<line id="q-vun" x1="120" y1="118" x2="120" y2="30" stroke="#e8eaed" stroke-width="2.5"/><circle cx="120" cy="118" r="4" fill="#e8eaed"/><text id="q-vut" x="226" y="130" font-size="11" fill="#a3b1c2" text-anchor="end" font-family="IBM Plex Mono,monospace">—</text></svg></div>
      <div class="sn-box"><h3>READOUT <small>${T('項目にポインターを合わせると解説','Hover a label for help')}</small></h3><div class="sn-rd">${RD.map(r=>`<div title="${r[2]}"><span>${r[1]}</span><b id="q-rd-${r[0]}">—</b></div>`).join('')}</div></div>
      <div class="sn-box sn-judge"><h3>JUDGE</h3><div class="sn-jb"><button type="button" class="sn-btn" id="q-judge">JUDGE</button><button type="button" class="sn-btn line" id="q-ans">ANSWER</button></div><div id="q-jres" class="sn-jres">${T('設定できたら JUDGE を押します。合否と点数が出ます。ANSWER で目標が分かります。','Set the tools, then press JUDGE for a pass/fail and a score. ANSWER shows the target.')}</div></div>`;
    root.appendChild(side);
    $('#q-judge').onclick=()=>judge(false);$('#q-ans').onclick=()=>judge(true);
  }
  const pct=(a,q)=>{if(!a.length)return 0;const b=a.slice().sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.floor(q*b.length))];};
  function judge(ans){const J=step&&step.judge,o=strip().comp;if(!J){$('#q-jres').textContent=T('このステップは判定がありません。','No judging for this step.');return;}
    const NM={thr:['Threshold',v=>KD.cthr.fmt(v)],ratio:['Ratio',v=>v+':1'],att:['Attack',v=>v+' ms'],rel:['Release',v=>v+' ms'],makeup:['Makeup',v=>'+'+v+' dB'],knee:['Knee',v=>v+' dB']};
    const ks=Object.keys(J),rows=ks.map(k=>{const [t,tol]=J[k],v=o[k],e=Math.abs(v-t)/tol;return {k,t,tol,v,e,ok:e<=1,sc:e<=1?100-20*e:Math.max(0,80-60*(e-1))};});
    if(ans){S.ans={thr:J.thr?J.thr[0]:null};draw();}
    const sc=Math.round(rows.reduce((a,r)=>a+r.sc,0)/rows.length),pass=o.on&&rows.every(r=>r.ok);
    const tab=`<table>${'<tr><th></th><th>'+T('目標','Target')+'</th><th>'+T('あなた','You')+'</th><th>'+T('許容','Tol.')+'</th></tr>'}${rows.map(r=>`<tr class="${r.ok?'ok':'ng'}"><th>${NM[r.k][0]}</th><td>${NM[r.k][1](r.t)}</td><td>${NM[r.k][1](r.v)}</td><td>±${r.tol}</td></tr>`).join('')}</table>`;
    if(!o.on){$('#q-jres').innerHTML=T('コンプが OFF です。ON にしてから判定します。','The compressor is OFF. Turn it ON first.');return;}
    $('#q-jres').innerHTML=(ans?'':`<div class="sn-score ${pass?'pass':'miss'}">${pass?'✓ PASS':'✗ TRY AGAIN'} <b>${sc}</b> / 100</div>`)+tab+(ans?'':`<p>${pass?T('目標の範囲に入りました。耳でも確かめましょう。','Within range. Now confirm it by ear.'):T('赤い行がずれています。値を動かして、もう一度 JUDGE。','Rows in red are off. Adjust and press JUDGE again.')}</p>`);}
  function updateSide(){if(!FLATC)return;
    const N=560,h=hist.slice(-N).filter(v=>v[0]>-50),on=E.playing&&h.length>40;
    const set=(k,t)=>{$('#q-rd-'+k).textContent=t;};
    if(on){const gr=h.map(v=>v[2]),ci=h.map(v=>v[0]),co=h.map(v=>v[1]),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
      set('grp',(-Math.min(...gr)).toFixed(1)+' dB');set('act',Math.round(100*gr.filter(v=>v<-0.5).length/gr.length)+' %');
      set('rng',Math.max(0,(pct(ci,.95)-pct(ci,.5))-(pct(co,.95)-pct(co,.5))).toFixed(1)+' dB');set('dif',(mean(co)-mean(ci)).toFixed(1)+' dB');}
    else for(const k of ['grp','act','rng','dif'])set(k,'—');
    const tgt=on&&!E.byp.comp?lvNow[1]-3+18:E.playing?lvNow[1]-3+18:-30;vuDb+=(Math.max(-30,tgt)-vuDb)*(1-Math.exp(-(1000/60)/300));
    const a=(-50+100*(Math.max(-22,Math.min(4,vuDb))+20)/23)*Math.PI/180;const n=$('#q-vun');n.setAttribute('x2',(120+90*Math.sin(a)).toFixed(1));n.setAttribute('y2',(118-90*Math.cos(a)).toFixed(1));
    $('#q-vut').textContent=E.playing?(vuDb>=0?'+':'−')+Math.abs(vuDb).toFixed(1)+' VU':'—';}
  // ---------- knobs ----------
  const KD={
    freq:{lab:'Freq',min:20,max:20000,log:1,get:b=>b.f,set:(b,v)=>b.f=v,fmt:fHz},
    gain:{lab:'Gain',min:-12,max:12,get:b=>b.g,set:(b,v)=>b.g=Math.round(v*10)/10,fmt:fdB},
    q:{lab:'Q',min:0.3,max:16,log:1,get:b=>b.q,set:(b,v)=>b.q=Math.round(v*100)/100,fmt:v=>v.toFixed(v<10?1:0)},
    slope:{lab:'Slope',min:6,max:48,steps:[6,12,18,24,36,48],get:b=>b.slope||12,set:(b,v)=>b.slope=v,fmt:v=>v+' dB/oct'},
    thr:{lab:'Threshold',min:-60,max:-10,get:b=>b.thr==null?-25:b.thr,set:(b,v)=>b.thr=Math.round(v),fmt:v=>(v<0?'−':'')+Math.abs(Math.round(v))+' dB'},
    cthr:{dev:'comp',lab:'Threshold',min:-40,max:0,get:o=>o.thr,set:(o,v)=>o.thr=Math.round(v*2)/2,fmt:v=>(v<0?'−':'')+Math.abs(v)+' dB'},
    ratio:{dev:'comp',lab:'Ratio',min:1,max:20,steps:[1,1.5,2,3,4,6,8,10,20],get:o=>o.ratio,set:(o,v)=>o.ratio=v,fmt:v=>v+':1'},
    att:{dev:'comp',lab:'Attack',min:0.1,max:100,log:1,get:o=>o.att,set:(o,v)=>o.att=v<1?Math.round(v*10)/10:Math.round(v),fmt:v=>v+' ms'},
    rel:{dev:'comp',lab:'Release',min:10,max:1000,log:1,get:o=>o.rel,set:(o,v)=>o.rel=Math.round(v/5)*5||10,fmt:v=>v+' ms'},
    knee:{dev:'comp',lab:'Knee',min:0,max:12,get:o=>o.knee,set:(o,v)=>o.knee=Math.round(v),fmt:v=>v+' dB'},
    makeup:{dev:'comp',lab:'Makeup',min:0,max:18,get:o=>o.makeup,set:(o,v)=>o.makeup=Math.round(v*2)/2,fmt:v=>'+'+v+' dB'},
    drive:{dev:'sat',lab:'Drive',min:0,max:24,get:o=>o.drive,set:(o,v)=>o.drive=Math.round(v*2)/2,fmt:v=>'+'+v+' dB'},
    mix:{dev:'sat',lab:'Mix',min:0,max:1,get:o=>o.mix,set:(o,v)=>o.mix=Math.round(v*20)/20,fmt:v=>Math.round(v*100)+'%'},
    mrate:{dev:'mod',lab:'Rate',min:0.05,max:5,log:1,get:o=>o.rate,set:(o,v)=>o.rate=Math.round(v*100)/100,fmt:v=>v.toFixed(2)+' Hz'},
    mdepth:{dev:'mod',lab:'Depth',min:0.2,max:10,log:1,get:o=>o.depth,set:(o,v)=>o.depth=Math.round(v*10)/10,fmt:v=>v+' ms'},
    mdelay:{dev:'mod',lab:'Delay',min:2,max:30,log:1,get:o=>o.delay,set:(o,v)=>o.delay=Math.round(v*2)/2,fmt:v=>v+' ms'},
    mfb:{dev:'mod',lab:'Feedback',min:0,max:0.9,get:o=>o.fb,set:(o,v)=>o.fb=Math.round(v*100)/100,fmt:v=>Math.round(v*100)+'%'},
    mmix:{dev:'mod',lab:'Mix',min:0,max:1,get:o=>o.mix,set:(o,v)=>o.mix=Math.round(v*20)/20,fmt:v=>Math.round(v*100)+'%'},
    width:{dev:'img',lab:'Width',min:0,max:2,get:o=>o.width,set:(o,v)=>o.width=Math.round(v*20)/20,fmt:v=>Math.round(v*100)+'%'},
    haas:{dev:'img',lab:'Haas',min:0,max:30,get:o=>o.haas,set:(o,v)=>o.haas=Math.round(v*2)/2,fmt:v=>v+' ms'},
    lgain:{dev:'lim',lab:'Gain',min:0,max:12,get:o=>o.gain,set:(o,v)=>o.gain=Math.round(v*2)/2,fmt:v=>'+'+v+' dB'},
    ceil:{dev:'lim',lab:'Ceiling',min:-3,max:0,get:o=>o.ceil,set:(o,v)=>o.ceil=Math.round(v*10)/10,fmt:v=>(v<0?'−':'')+Math.abs(v).toFixed(1)+' dB'},
    la:{dev:'lim',lab:'Lookahead',min:0,max:5,get:o=>o.la,set:(o,v)=>o.la=Math.round(v*10)/10,fmt:v=>v+' ms'},
    clthr:{dev:'lim',lab:'Clip',min:-12,max:0,get:o=>o.clthr,set:(o,v)=>o.clthr=Math.round(v*2)/2,fmt:v=>(v<0?'−':'')+Math.abs(v)+' dB'},
    lrel:{dev:'lim',lab:'Release',min:10,max:500,log:1,get:o=>o.rel,set:(o,v)=>o.rel=Math.round(v),fmt:v=>v+' ms'}};
  const IDSBY={sat:['drive','mix'],mod:C.modKnobs||['mrate','mdepth','mdelay','mfb','mmix'],img:['width','haas'],lim:C.limKnobs||['lgain','ceil','lrel']};
  const CLIPT={off:['クリップなし','No clip'],hard:['ハード','Hard'],soft:['ソフト','Soft']};
  const tgt=id=>{const d=KD[id];return d.dev?strip()[d.dev]:S.bands[S.sel];};
  const norm=(d,v)=>d.steps?d.steps.indexOf(v)/(d.steps.length-1):d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.steps?d.steps[Math.round(r*(d.steps.length-1))]:d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    if(C.flat){const e=Math.PI*0.75,P=t=>`${(26+R*Math.cos(t)).toFixed(2)} ${(26+R*Math.sin(t)).toFixed(2)}`;
      return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${P(a0)} A${R} ${R} 0 1 1 ${P(e)}" fill="none" stroke="#2b3542" stroke-width="4"/><path class="face" d="M${P(a0)} A${R} ${R} 0 ${l} 1 ${P(a)}" fill="none" stroke="#e8eaed" stroke-width="4"/><line x1="${26+6*Math.cos(a)}" y1="${26+6*Math.sin(a)}" x2="${26+15*Math.cos(a)}" y2="${26+15*Math.sin(a)}" stroke="#e8eaed" stroke-width="2.4"/></svg>`;}
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  function knobs(){
    root.querySelectorAll('.q-eq').forEach(e=>e.style.display=S.dev==='eq'?'':'none');root.querySelectorAll('.q-nq').forEach(e=>e.style.display=S.dev==='eq'?'none':'');
    $('#q-grw').style.display=S.dev==='comp'||S.dev==='lim'?'':'none';$('#q-dev').textContent=DEVN[S.dev][L==='en'?1:0];
    root.querySelectorAll('[data-dev]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.dev===S.dev));
    if(S.dev!=='eq'){const o=strip()[S.dev];$('#q-on').checked=!!o.on;
      const ids=S.dev==='comp'?['cthr','ratio','att','rel'].concat(C.compKnee?['knee']:[],['makeup']):IDSBY[S.dev];
      const TY=S.dev==='sat'?SATT:S.dev==='mod'?MODT:null;
      $('#q-types').innerHTML=TY?Object.keys(TY).map(k=>`<button type="button" class="sn-btn" data-st="${k}" aria-pressed="${o.type===k}">${TY[k][L==='en'?1:0]}</button>`).join(''):S.dev==='lim'&&(C.clip||C.tp)?(C.clip?Object.keys(CLIPT).map(k=>`<button type="button" class="sn-btn ${S.hot.includes('clip')?'hot':''}" data-clip="${k}" aria-pressed="${(o.clip||'off')===k}">${CLIPT[k][L==='en'?1:0]}</button>`).join(''):'')+`<button type="button" class="sn-btn ${S.hot.includes('tpm')?'hot':''}" data-tpm="1" aria-pressed="${!!o.tpm}">True Peak</button>`:S.dev==='img'?`<button type="button" class="sn-btn ${S.hot.includes('pol')?'hot':''}" data-pol="1" aria-pressed="${!!o.pol}">${T('R の極性 反転','Flip R polarity')} Ø</button>`:'';
      $('#q-dknobs2').innerHTML=ids.map(id=>{const d=KD[id],v=d.get(o);return `<div class="sn-knob ${S.hot.includes(id)?'hot':''} ${o.on?'':'dim'}" data-k="${id}">${knobSVG(norm(d,v))}<label>${d.lab}</label><span class="val">${d.fmt(v)}</span></div>`;}).join('');
      root.querySelectorAll('.sn-knob svg').forEach(el=>{const k=el.parentNode.dataset.k;el.setAttribute('aria-label',KD[k].lab);el.setAttribute('aria-valuetext',el.parentNode.querySelector('.val').textContent);});
      return;}
    const b=S.bands[S.sel];if(!b)return;
    const ids=cut(b.type)?['freq','slope']:['freq','gain','q'];
    $('#q-knobs').innerHTML=ids.map(id=>{const d=KD[id],v=d.get(b);return `<div class="sn-knob ${S.hot.includes(id)?'hot':''}" data-k="${id}">${knobSVG(norm(d,v))}<label>${d.lab}</label><span class="val">${d.fmt(v)}</span></div>`;}).join('');
    const dynOK=b.type==='bell';$('#q-dynwrap').style.display=C.dynamic===false?'none':'';
    $('#q-dyn').checked=!!b.dyn;$('#q-dyn').disabled=!dynOK;
    const d=KD.thr;$('#q-dknobs').innerHTML=`<div class="sn-knob ${S.hot.includes('thr')?'hot':''} ${b.dyn?'':'dim'}" data-k="thr">${knobSVG(norm(d,d.get(b)))}<label>${d.lab}</label><span class="val">${d.fmt(d.get(b))}</span></div>`;
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const k=el.parentNode.dataset.k;el.setAttribute('aria-label',KD[k].lab);el.setAttribute('aria-valuetext',el.parentNode.querySelector('.val').textContent);});
  }
  function bandsUI(){$('#q-bands').innerHTML=S.bands.map((b,i)=>`<button type="button" class="sn-btn" data-b="${i}" aria-pressed="${i===S.sel}">${i+1} ${b.label?b.label[L==='en'?1:0]:tn(b.type)}${b.on===false?' (off)':''}</button>`).join('');}
  let kd=null;
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k,b=tgt(id);
    kd={id,y:e.clientY,r:norm(KD[id],KD[id].get(b))};k.setPointerCapture(e.pointerId);e.preventDefault();});
  root.addEventListener('pointermove',e=>{if(!kd)return;const d=KD[kd.id],b=tgt(kd.id);d.set(b,denorm(d,kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180)));changed(true);});
  root.addEventListener('pointerup',()=>{if(kd){kd=null;changed();}});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id],b=tgt(id);d.set(b,denorm(d,norm(d,d.get(b))-Math.sign(e.deltaY)*(d.steps?1/(d.steps.length-1):0.01)));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id],b=tgt(id);d.set(b,denorm(d,norm(d,d.get(b))+s*(d.steps?1/(d.steps.length-1):0.01)));changed();k.parentNode.parentNode.querySelector(`[data-k="${id}"] svg`).focus();});
  root.addEventListener('dblclick',e=>{const k=e.target.closest('.sn-knob svg');if(!k||!step)return;const id=k.parentNode.dataset.k;
    if(KD[id].dev){const st=(step.state.strips||{})[S.target],src={...DEFSTRIP()[KD[id].dev],...(st&&st[KD[id].dev]||{})};KD[id].set(tgt(id),KD[id].get(src));changed();return;}
    const src=(step.state.tracks?(step.state.tracks[S.target]||[]):(step.state.bands||[]))[S.sel];if(src){KD[id].set(S.bands[S.sel],KD[id].get({...{thr:-25,slope:12},...src}));changed();}});
  $('#q-bands').addEventListener('click',e=>{const b=e.target.closest('[data-b]');if(!b)return;S.sel=+b.dataset.b;bandsUI();knobs();draw();now();});
  $('#q-dyn').addEventListener('change',e=>{S.bands[S.sel].dyn=e.target.checked;changed();});
  $('#q-on').addEventListener('change',e=>{strip()[S.dev].on=e.target.checked;changed();});
  $('#q-types').addEventListener('click',e=>{const tq=e.target.closest('[data-tpm]');if(tq){strip().lim.tpm=!strip().lim.tpm;changed();return;}const cl=e.target.closest('[data-clip]');if(cl){strip().lim.clip=cl.dataset.clip;changed();return;}const p=e.target.closest('[data-pol]');if(p){strip().img.pol=!strip().img.pol;changed();return;}const b=e.target.closest('[data-st]');if(!b)return;strip()[S.dev].type=b.dataset.st;changed();});
  const tog=(id,key)=>{const b=$(id);if(!b)return;b.addEventListener('click',()=>{LM[key]=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',LM[key]);if(key==='norm'&&LM.norm&&$('#q-match')){LM.match=false;$('#q-match').setAttribute('aria-pressed','false');}if(key==='match'&&LM.match&&$('#q-norm')){LM.norm=false;$('#q-norm').setAttribute('aria-pressed','false');}if(!LM.norm&&!LM.match)E.setOutTrim(0);now();});};
  tog('#q-match','match');tog('#q-norm','norm');
  if($('#q-svc'))$('#q-svc').addEventListener('change',e=>{LM.svc=e.target.value;now();});
  if($('#q-mono'))$('#q-mono').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);E.setMono(v);now();});
  root.addEventListener('click',e=>{const b=e.target.closest('[data-dev]');if(!b)return;setDev(b.dataset.dev);});
  function setDev(d){if(!C.bypAll&&E.byp[S.dev]){E.setBypass(false,S.dev);$('#q-byp').setAttribute('aria-pressed','false');}S.dev=d;knobs();draw();now();meters(!E.playing);}
  let lastD={},xyBuf=[],scope=null,tpH=-90,tpT=0;const lh=[];
  // running loudness for the readouts (Integrated / LRA / PLR), the level-matched A/B and the streaming demo
  const LM={mom:[],st:[],tpMax:-90,t0:0,ew:{f:null,t:null},match:false,norm:false,svc:'spotify'};
  const loudC={n:-1,I:null,R:null};
  const pw=v=>Math.pow(10,v/10),lg=p=>10*Math.log10(p);
  function loudCalc(){if(loudC.n===LM.mom.length+LM.st.length)return loudC;loudC.n=LM.mom.length+LM.st.length;
    const gate=a=>{const x=a.filter(v=>v>-70);if(x.length<4)return null;return {x,m:lg(x.reduce((q,v)=>q+pw(v),0)/x.length)};};
    let a=gate(LM.mom);loudC.I=null;if(a){const y=a.x.filter(v=>v>a.m-10);if(y.length)loudC.I=lg(y.reduce((q,v)=>q+pw(v),0)/y.length);}
    a=gate(LM.st);loudC.R=null;if(a){const y=a.x.filter(v=>v>a.m-20).sort((p,q)=>p-q);if(y.length>=20)loudC.R=y[Math.floor(.95*(y.length-1))]-y[Math.floor(.1*(y.length-1))];}
    return loudC;}
  function loudReset(){LM.mom.length=0;LM.st.length=0;LM.tpMax=-90;LM.t0=performance.now();LM.ew={f:null,t:null};loudC.n=-1;}
  function outGain(){let g=0;
    if(LM.norm){const c=loudCalc();if(c.I!=null&&LM.mom.length>60){const sv=SVC[LM.svc]||SVC.spotify;g=sv[0]-c.I;if(g>0)g=sv[1]?Math.min(g,-1-LM.tpMax):0;g=Math.max(-24,Math.min(6,g));}}
    else if(LM.match&&E.byp.all&&LM.ew.f&&LM.ew.t)g=Math.max(-12,Math.min(12,lg(LM.ew.f.p/LM.ew.t.p)));
    if(Math.abs(g-E.outTrim)>0.05)E.setOutTrim(Math.round(g*10)/10);}
  E.onLv=(v,d)=>{lvNow=v;hist.push(v);if(hist.length>1200)hist.splice(0,hist.length-1200);lastD=d||{};if(d&&d.xy){xyBuf.push(...d.xy);if(xyBuf.length>1600)xyBuf.splice(0,xyBuf.length-1600);}
    const m=E.mStat;if(m&&m.scope){const t=performance.now(),pk=Math.max(...m.scope.a.map(Math.abs));if(!scope||pk>=scope.pk||t-scope.t>1500)scope={...m.scope,pk,t};}if(m&&m.tp!=null){const t=performance.now();if(m.tp>tpH||t-tpT>2000){tpH=m.tp;tpT=t;}}if(m&&m.tp!=null)LM.tpMax=Math.max(LM.tpMax,m.tp);
    if(m&&m.lufs){const now=performance.now();if(now-LM.t0>400)LM.mom.push(m.lufs[0]);if(now-LM.t0>3000)LM.st.push(m.lufs[1]);if(LM.mom.length>7000)LM.mom.splice(0,2000);if(LM.st.length>7000)LM.st.splice(0,2000);
      if(m.lufs[0]>-70){const k=E.byp.all?'t':'f',e=LM.ew[k],q=pw(m.lufs[0]);if(!e)LM.ew[k]={p:q,t:now};else{const a=1-Math.exp(-(now-e.t)/2500);e.p+=(q-e.p)*a;e.t=now;}}}
    if(m&&m.lufs){lh.push([m.lufs[0],m.lufs[1],m.lv[1],m.lim||0]);if(lh.length>1200)lh.splice(0,lh.length-1200);}};
  // ---------- transport ----------
  E.onState=p=>{if(p)loudReset();$('#q-play').textContent=p?T('■ 停止','■ Stop'):T('▶ 再生','▶ Play');$('#q-hint').style.visibility=p?'hidden':'';cancelAnimationFrame(raf);if(p)loop();else{amt=null;draw();meters(true);}};
  $('#q-play').addEventListener('click',()=>E.toggle());
  $('#q-byp').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);E.setBypass(v,C.bypAll?'all':S.dev);now();});
  $('#q-solo').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);E.setSolo(v);now();});
  $('#q-trk').addEventListener('change',e=>{S.target=e.target.value;E.setTarget(S.target);hist.length=0;S.sel=Math.min(S.sel,S.bands.length-1);E.setBands(S.bands);amt=null;bandsUI();knobs();draw();now();});
  $('#q-reset').addEventListener('click',()=>step&&apply(step));
  E.onDyn=a=>{amt=a;};
  // ---------- display ----------
  let W=800,H=320;const X0=34,PADB=20;let LOC={};
  const fx=f=>X0+Math.log(f/FMIN)/Math.log(FMAX/FMIN)*(W-X0-8),xf=x=>FMIN*Math.pow(FMAX/FMIN,(x-X0)/(W-X0-8));
  const RANGE=15,dy=d=>(H-PADB)/2-d*((H-PADB)/2-8)/RANGE,yd=y=>((H-PADB)/2-y)*RANGE/((H-PADB)/2-8);
  const FR=[];for(let i=0;i<=360;i++)FR.push(FMIN*Math.pow(FMAX/FMIN,i/360));
  function model(useAmt){const bands=S.bands.map((b,i)=>({on:b.on!==false,type:b.type,f:b.f,g:(b.dyn&&useAmt&&amt&&amt[i]!=null?b.g*amt[i]:b.g)||0,q:b.q||0.707,slope:b.slope||12}));
    return EQCore.curves(EQCore.build({bands,qMode:'const'},48000),FR,'iir').mag;}
  const pathOf=m=>Array.from(m).map((v,i)=>(i?'L':'M')+fx(FR[i]).toFixed(1)+' '+Math.max(2,Math.min(H-PADB,dy(v))).toFixed(1)).join(' ');
  let specS=null;
  function spectrum(){const sp=E.spectrum('out');if(!sp)return '';const {d,sr,n}=sp;if(!specS)specS=new Float32Array(160);
    let p=`M${X0} ${H-PADB}`;for(let i=0;i<160;i++){const f0=FMIN*Math.pow(FMAX/FMIN,i/160),f1=FMIN*Math.pow(FMAX/FMIN,(i+1)/160);
      const fa=f0/1.12,fb=f1*1.12;let a=Math.max(1,Math.floor(fa*n/sr)),b=Math.max(a+1,Math.ceil(fb*n/sr)),pw=0,c=0;for(let k=a;k<b&&k<d.length;k++){pw+=Math.pow(10,d[k]/10);c++;}const m=10*Math.log10(pw/Math.max(1,c)+1e-14)+6;
      const tilt=4.5*Math.log2(f0/1000); // pink-ish tilt so a balanced track looks flat
      specS[i]=specS[i]*0.6+(m+tilt)*0.4;const y=H-PADB-Math.max(0,(specS[i]+90)/70)*(H-PADB-10);p+=` L${fx(Math.sqrt(f0*f1)).toFixed(1)} ${Math.max(4,y).toFixed(1)}`;}
    return `<path d="${p} L${W-8} ${H-PADB} Z" fill="#2c4a6e" opacity=".14"/>`;}
  // ---------- comp / sat displays ----------
  const LMIN=-48,ly=db=>8+(Math.min(0,Math.max(LMIN,db))/LMIN)*(H-PADB-8);
  function drawComp(){const o=strip().comp;let h='';const X1=W-8,n=Math.max(2,Math.floor((X1-X0)/2)),hs=hist.slice(-n),x0=X1-hs.length*2;
    for(const d of [0,-6,-12,-18,-24,-30,-36,-42])h+=`<line x1="${X0}" x2="${X1}" y1="${ly(d)}" y2="${ly(d)}" stroke="${d?'#efe7d6':'#c4ad82'}"/><text x="3" y="${ly(d)+3}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${d}</text>`;
    if(hs.length){let pi=`M${x0} ${H-PADB}`,po='';hs.forEach((v,i)=>{const x=x0+i*2;pi+=` L${x} ${ly(v[0]).toFixed(1)}`;po+=(i?' L':'M')+x+' '+ly(v[1]).toFixed(1);});
      h+=`<path d="${pi} L${x0+(hs.length-1)*2} ${H-PADB} Z" fill="#aea493" opacity=".35"/><path d="${po}" fill="none" stroke="#2b2722" stroke-width="1.4"/>`;
      let pg='';hs.forEach((v,i)=>{pg+=(i?' L':'M')+(x0+i*2)+' '+(8+(-v[2])/24*(H-PADB-8)*0.5).toFixed(1);});h+=`<path d="${pg}" fill="none" stroke="#a5472a" stroke-width="2"/>`;}
    LOC.io=[X0,8,X1-X0,H-PADB-8];LOC.gr=[X0,8,X1-X0,(H-PADB-8)*0.25];if(o.on)LOC.thr=[X0,ly(o.thr)-16,X1-X0,22];
    const CT=C.flat?'#a5472b':'#a5472a';
    if(o.on)h+=`<line x1="${X0}" x2="${X1}" y1="${ly(o.thr)}" y2="${ly(o.thr)}" stroke="${CT}" stroke-dasharray="5 4"/><text x="${X0+4}" y="${ly(o.thr)-4}" font-size="10.5" fill="${CT}">Threshold ${KD.cthr.fmt(o.thr)}</text>`;
    if(C.flat&&S.ans&&S.ans.thr!=null)h+=`<line x1="${X0}" x2="${X1}" y1="${ly(S.ans.thr)}" y2="${ly(S.ans.thr)}" stroke="#ffb84d" stroke-width="2"/><text x="${X1-4}" y="${ly(S.ans.thr)-5}" font-size="10.5" fill="#ffb84d" text-anchor="end">TARGET ${KD.cthr.fmt(S.ans.thr)}</text>`;
    h+=`<text x="${X1-4}" y="${H-6}" font-size="10" fill="#776d60" text-anchor="end">${C.flat?T('灰＝入力　シアン＝出力　赤＝ゲインリダクション（上から下へ）','grey = input, cyan = output, red = gain reduction (from the top)'):T('灰＝入力　黒＝出力　赤＝ゲインリダクション（上から下へ）','grey = input, black = output, red = gain reduction (from the top)')}</text>`;
    h+=transfer(W-Math.min(130,W*0.3)-20,14,Math.min(130,W*0.3),(x)=>{if(!o.on)return x;const ov=x-o.thr,K=o.knee;let g=0;if(2*ov<-K)g=0;else if(2*Math.abs(ov)<=K)g=(1/o.ratio-1)*Math.pow(ov+K/2,2)/(2*Math.max(K,1e-6));else g=(1/o.ratio-1)*ov;return x+g+o.makeup;},lvNow[0],T('入出力カーブ','In → out'));
    return h;}
  function transfer(x,y,sz,fn,cur,lab){LOC.curve=[x,y,sz,sz];const m=v=>(v-LMIN)/(-LMIN)*sz;let h=`<rect x="${x}" y="${y}" width="${sz}" height="${sz}" fill="#ffffff" stroke="#d2c6af"/><line x1="${x}" y1="${y+sz}" x2="${x+sz}" y2="${y}" stroke="#e5dbc8"/>`;
    let p='';for(let i=0;i<=48;i++){const xi=LMIN+i*(-LMIN)/48,yo=Math.max(LMIN,Math.min(0,fn(xi)));p+=(i?' L':'M')+(x+m(xi)).toFixed(1)+' '+(y+sz-m(yo)).toFixed(1);}
    h+=`<path d="${p}" fill="none" stroke="#2b2722" stroke-width="1.8"/>`;
    if(E.playing&&cur>LMIN){const yo=Math.max(LMIN,Math.min(0,fn(cur)));h+=`<circle cx="${x+m(cur)}" cy="${y+sz-m(yo)}" r="4" fill="#a5472a"/>`;}
    return h+`<text x="${x+4}" y="${y+12}" font-size="10" fill="#776d60">${lab}</text>`;}
  function drawSat(){const o=strip().sat;let h='';
    for(const f of [50,100,200,500,1000,2000,5000,10000])h+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="0" y2="${H-PADB}" stroke="#ebe2cf"/><text x="${fx(f)+3}" y="${H-6}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${f>=1000?f/1000+'k':f}</text>`;
    if(E.playing)h+=spectrum();
    const G=Math.pow(10,o.drive/20),k=o.type==='tube'?1/(1-Math.pow(Math.tanh(0.35),2)):1,sh=v=>o.type==='tube'?Math.tanh(v+0.35)-Math.tanh(0.35):Math.tanh(v);
    const sz=Math.min(170,H-60,W*0.32),x=W-sz-20,y=14;let p='',q='';LOC.spec=[X0,0,W-8-X0,H-PADB];LOC.curve=[x,y,sz,sz];
    h+=`<rect x="${x}" y="${y}" width="${sz}" height="${sz}" fill="#ffffff" stroke="#d2c6af"/><line x1="${x}" y1="${y+sz}" x2="${x+sz}" y2="${y}" stroke="#e5dbc8"/>`;
    for(let i=0;i<=60;i++){const xi=-1+2*i/60;let yo=o.on?xi+(sh(xi*G)*k/G-xi)*o.mix:xi;yo=Math.max(-1,Math.min(1,yo));p+=(i?' L':'M')+(x+(xi+1)/2*sz).toFixed(1)+' '+(y+sz-(yo+1)/2*sz).toFixed(1);}
    h+=`<path d="${p}" fill="none" stroke="#2b2722" stroke-width="1.8"/><text x="${x+4}" y="${y+12}" font-size="10" fill="#776d60">${T('波形の入出力','Wave in → out')}</text>`;
    h+=`<text x="${X0}" y="14" font-size="10.5" fill="#776d60">${T('スペクトル（Drive を上げると、元の音の上に倍音が増える）','Spectrum (more Drive adds harmonics above the notes)')}</text>`;
    return h;}
  function drawMod(){const o=strip().mod,fl=o.type==='flanger';let h='';const top=20,bot=H-PADB,X1=W-8,span=4;
    const base=fl?Math.max(0.3,o.delay*0.15):o.delay,dep=fl?o.depth*0.5:o.depth,mx=Math.max(4,base+dep)*1.15,yy=ms=>bot-(ms/mx)*(bot-top),tx=t=>X0+t/span*(X1-X0);
    for(let t=0;t<=span;t++)h+=`<line x1="${tx(t)}" x2="${tx(t)}" y1="${top}" y2="${bot}" stroke="#ebe2cf"/><text x="${tx(t)+3}" y="${H-6}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${t} s</text>`;
    for(const ms of [0,Math.round(mx/2),Math.round(mx)])h+=`<text x="4" y="${yy(ms)+3}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${ms}</text>`;
    const path=off=>{let p='';for(let i=0;i<=200;i++){const t=i/200*span,d=base+dep*(1+Math.sin(2*Math.PI*o.rate*t+off))*0.5;p+=(i?' L':'M')+tx(t).toFixed(1)+' '+yy(d).toFixed(1);}return p;};
    const dim=o.on&&!E.byp.mod?1:.3;LOC.mod=[X0,top+26,X1-X0,bot-top-26];LOC.comb=[X1-330,top,330,20];
    h+=`<path d="${path(0)}" fill="none" stroke="#a5472a" stroke-width="2" opacity="${dim}"/><path d="${path(Math.PI/2)}" fill="none" stroke="#2c4a6e" stroke-width="2" opacity="${dim}" stroke-dasharray="5 3"/>`;
    h+=`<text x="${X0}" y="14" font-size="10.5" fill="#776d60">${T('遅れ時間（ms）の揺れ：赤＝L、青＝R（90° ずらし）。Rate＝速さ、Depth＝揺れ幅、Delay＝中心','Delay time (ms) over time: red = L, blue = R (90° apart). Rate = speed, Depth = swing, Delay = centre')}</text>`;
    if(fl&&o.on){const f0=1000/base;h+=`<text x="${X1-4}" y="${top+14}" font-size="10.5" fill="#a5472a" text-anchor="end">${T('くし形の谷','comb notches')}：${Math.round(f0/2)} Hz, ${Math.round(f0*1.5)} Hz, ${Math.round(f0*2.5)} Hz …</text>`;}
    return h;}
  function drawImg(){const o=strip().img;let h='';const sz=Math.min(H-PADB-30,W*0.45),cx=X0+20+sz/2,cy=14+sz/2+10;
    h+=`<rect x="${cx-sz/2}" y="${cy-sz/2}" width="${sz}" height="${sz}" fill="#ffffff" stroke="#d2c6af"/><line x1="${cx}" y1="${cy-sz/2}" x2="${cx}" y2="${cy+sz/2}" stroke="#e5dbc8"/><line x1="${cx-sz/2}" y1="${cy}" x2="${cx+sz/2}" y2="${cy}" stroke="#e5dbc8"/>`;
    h+=`<text x="${cx}" y="${cy-sz/2-3}" font-size="10" text-anchor="middle" fill="#776d60">M（${T('中央','centre')}）</text><text x="${cx-sz/2+3}" y="${cy-3}" font-size="10" fill="#776d60">L</text><text x="${cx+sz/2-10}" y="${cy-3}" font-size="10" fill="#776d60">R</text>`;
    if(E.playing&&xyBuf.length){let pk=1e-6;for(const v of xyBuf)pk=Math.max(pk,Math.abs(v));const k=sz*0.45/Math.max(pk,0.05);let p='';
      for(let i=0;i+1<xyBuf.length;i+=2){const l=xyBuf[i],r=xyBuf[i+1],x=cx+(r-l)*0.7071*k,y=cy-(l+r)*0.7071*k;p+=`M${x.toFixed(1)} ${y.toFixed(1)}h1`;}
      h+=`<path d="${p}" stroke="#2c4a6e" stroke-width="1.6" opacity=".55"/>`;}
    LOC.scope=[cx-sz/2,cy-sz/2,sz,sz];const c=E.playing&&lastD.corr!=null?lastD.corr:null;cs=c==null?cs:cs*0.85+c*0.15;const bx=cx+sz/2+40,bw=Math.max(120,W-bx-30),by=cy;
    LOC.corr=[bx,by-46,bw,100];h+=`<text x="${bx}" y="${by-34}" font-size="11" font-weight="700">${T('相関メーター','Correlation')}</text><rect x="${bx}" y="${by-12}" width="${bw}" height="24" fill="#ece4d3"/><line x1="${bx+bw/2}" x2="${bx+bw/2}" y1="${by-16}" y2="${by+16}" stroke="#776d60"/>`;
    h+=`<text x="${bx}" y="${by+30}" font-size="10" fill="#a5472a">−1</text><text x="${bx+bw/2}" y="${by+30}" font-size="10" fill="#776d60" text-anchor="middle">0</text><text x="${bx+bw}" y="${by+30}" font-size="10" fill="#2c4a6e" text-anchor="end">+1</text>`;
    if(c!=null){const x=bx+(cs+1)/2*bw;h+=`<rect x="${Math.min(x,bx+bw/2)}" y="${by-12}" width="${Math.abs(x-bx-bw/2)}" height="24" fill="${cs<0?'#a5472a':'#2c4a6e'}" opacity=".75"/><text x="${bx+bw/2}" y="${by+48}" font-size="12" text-anchor="middle" font-family="IBM Plex Mono,monospace" fill="${cs<0?'#a5472a':'#2b2722'}">${cs.toFixed(2)}</text>`;}
    h+=`<text x="${bx}" y="${by+74}" font-size="10.5" fill="#776d60">${T('+1＝モノラルと同じ、0＝左右が無関係、マイナス＝モノラルで消える音がある','+1 = same as mono, 0 = unrelated L/R, below 0 = parts cancel in mono')}</text>`;
    h+=`<text x="${X0}" y="12" font-size="10.5" fill="#776d60">${T('ベクトルスコープ：縦に細い＝中央、横に広がる＝左右に広い','Vectorscope: tall and thin = centre, wide = spread')}</text>`;
    return h;}
  let cs=1;
  function drawLim(){const o=strip().lim;let h='';const top=16,bot=H-PADB,X1=W-(C.loud?280:140),ly=d=>top+(-Math.max(-30,Math.min(0,d)))/30*(bot-top);
    for(const d of [0,-6,-10,-14,-18,-24,-30])h+=`<line x1="${X0}" x2="${X1}" y1="${ly(d)}" y2="${ly(d)}" stroke="${d===-14?'#5d7a4a':'#efe7d6'}" ${d===-14?'stroke-dasharray="5 4"':''}/><text x="3" y="${ly(d)+3}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${d}</text>`;
    LOC.plot=[X0,top,X1-X0,bot-top];LOC.target=[X0,ly(-14)-16,X1-X0,22];LOC.gr=[X0,top,X1-X0,(bot-top)*0.2];if(o.on)LOC.ceil=[X0,ly(o.ceil)-6,X1-X0,20];
    h+=`<text x="${X0+4}" y="${ly(-14)-4}" font-size="10.5" fill="#5d7a4a">${T('配信の目安 −14 LUFS','streaming target −14 LUFS')}</text>`;
    if(o.on)h+=`<line x1="${X0}" x2="${X1}" y1="${ly(o.ceil)}" y2="${ly(o.ceil)}" stroke="#a5472a" stroke-dasharray="5 4"/><text x="${X1-4}" y="${ly(o.ceil)+12}" font-size="10.5" fill="#a5472a" text-anchor="end">Ceiling ${KD.ceil.fmt(o.ceil)}</text>`;
    const n=Math.max(2,Math.floor((X1-X0)/2)),hs=lh.slice(-n),x0=X1-hs.length*2;
    if(hs.length){const P=j=>hs.map((v,i)=>(i?' L':'M')+(x0+i*2)+' '+ly(v[j]).toFixed(1)).join('');
      h+=`<path d="${P(2)}" fill="none" stroke="#aea493" stroke-width="1"/><path d="${P(0)}" fill="none" stroke="#2c4a6e" stroke-width="1.2" opacity=".6"/><path d="${P(1)}" fill="none" stroke="#2b2722" stroke-width="2.2"/>`;
      h+=`<path d="${hs.map((v,i)=>(i?' L':'M')+(x0+i*2)+' '+(top+(-v[3])/12*(bot-top)*0.4).toFixed(1)).join('')}" fill="none" stroke="#a5472a" stroke-width="2"/>`;}
    const m=E.mStat||{},st=m.lufs?m.lufs[1]:null,pk=m.lv?m.lv[1]:null;
    if(hs.length){const v=hs[hs.length-1][1],x=Math.max(X0,X1-160);LOC.loud=[x,ly(v)-14,X1-x,28];const p=hs[hs.length-1][2];LOC.pkline=[x,ly(p)-12,X1-x,24];const mo=hs[hs.length-1][0];LOC.mom=[x,ly(mo)-14,X1-x,28];}
    LOC.st=[W-134,top+6,116,60];LOC.peak=[W-134,top+80,116,54];LOC.tp=[W-134,top+138,116,52];LOC.limgr=[W-134,top+202,116,38];
    h+=`<text x="${W-130}" y="${top+20}" font-size="11" fill="#776d60">Short-term</text><text x="${W-130}" y="${top+46}" font-size="24" font-family="IBM Plex Mono,monospace" fill="#2b2722">${E.playing&&st!=null&&st>-70?st.toFixed(1):'—'}</text><text x="${W-130}" y="${top+62}" font-size="10" fill="#776d60">LUFS（3 s）</text>`;
    h+=`<text x="${W-130}" y="${top+92}" font-size="11" fill="#776d60">Peak</text><text x="${W-130}" y="${top+114}" font-size="18" font-family="IBM Plex Mono,monospace" fill="${pk!=null&&pk>-0.05?'#a5472a':'#2b2722'}">${E.playing&&pk!=null?pk.toFixed(1):'—'}</text><text x="${W-130}" y="${top+130}" font-size="10" fill="#776d60">dBFS</text>`;
    h+=`<text x="${W-130}" y="${top+150}" font-size="11" fill="#776d60">True peak</text><text x="${W-130}" y="${top+170}" font-size="16" font-family="IBM Plex Mono,monospace" fill="${tpH>-1?'#a5472a':'#2b2722'}">${E.playing&&tpH>-80?(tpH>0?'+':'')+tpH.toFixed(1):'—'}</text><text x="${W-130}" y="${top+184}" font-size="10" fill="#776d60">dBTP</text>`;
    if(C.scope&&scope){const sx=X0+10,sw=Math.min(420,(X1-X0)*0.5),sh=150,sy=bot-sh-22,sk=1/Math.max(1.05,...scope.a.map(Math.abs),...scope.b.map(Math.abs)),yy=v=>sy+sh/2-v*sk*(sh/2-14),P=a=>a.map((v,i)=>(i?' L':'M')+(sx+i/(a.length-1)*sw).toFixed(1)+' '+yy(v).toFixed(1)).join('');
      LOC.scope=[sx,sy,sw,sh];h+=`<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" fill="#ffffff" stroke="#d2c6af"/><line x1="${sx}" x2="${sx+sw}" y1="${yy(Math.pow(10,o.ceil/20))}" y2="${yy(Math.pow(10,o.ceil/20))}" stroke="#a5472a" stroke-dasharray="3 3"/><line x1="${sx}" x2="${sx+sw}" y1="${yy(1)}" y2="${yy(1)}" stroke="#776d60" stroke-dasharray="1 3"/>`;
      h+=`<path d="${P(scope.a)}" fill="none" stroke="#b9ad98" stroke-width="3"/><path d="${P(scope.b)}" fill="none" stroke="#2b2722" stroke-width="1.3"/><text x="${sx+4}" y="${sy+12}" font-size="10" fill="#776d60">${T('一番大きいピークの拡大（約 4 ms）：灰＝処理前　黒＝処理後','Loudest peak, zoomed (about 4 ms): grey = before, black = after')}</text>`;}
    if(C.loud){LOC.int=[W-274,top+6,124,60];LOC.lra=[W-274,top+80,124,54];LOC.plr=[W-274,top+138,124,52];LOC.sgain=[W-274,top+202,124,38];const c=loudCalc(),cx=W-270,I=E.playing?c.I:null,tpm=LM.tpMax>-80?LM.tpMax:null,mono='font-family="IBM Plex Mono,monospace"';
      h+=`<text x="${cx}" y="${top+20}" font-size="11" fill="#776d60">Integrated</text><text x="${cx}" y="${top+46}" font-size="24" ${mono} fill="#2b2722">${I!=null?I.toFixed(1):'—'}</text><text x="${cx}" y="${top+62}" font-size="10" fill="#776d60">LUFS（${T('再生開始から','since play')}）</text>`;
      h+=`<text x="${cx}" y="${top+92}" font-size="11" fill="#776d60">LRA</text><text x="${cx}" y="${top+114}" font-size="18" ${mono} fill="#2b2722">${E.playing&&c.R!=null?c.R.toFixed(1):'—'}</text><text x="${cx}" y="${top+130}" font-size="10" fill="#776d60">LU（${T('変動幅','range')}）</text>`;
      h+=`<text x="${cx}" y="${top+150}" font-size="11" fill="#776d60">PLR</text><text x="${cx}" y="${top+170}" font-size="16" ${mono} fill="#2b2722">${E.playing&&I!=null&&tpm!=null?(tpm-I).toFixed(1):'—'}</text><text x="${cx}" y="${top+184}" font-size="10" fill="#776d60">dB（${T('ピーク − 大きさ','peak − loudness')}）</text>`;
      if(LM.norm||LM.match){const g=E.outTrim;h+=`<text x="${cx}" y="${top+214}" font-size="11" fill="#5d7a4a">${LM.norm?T('配信の再生ゲイン','Streaming gain')+(C.services?'（'+SVC[LM.svc][2][L==='en'?1:0].replace(/（.*$| \(.*$/,'')+'）':''):T('そろえ用ゲイン','Match gain')}</text><text x="${cx}" y="${top+234}" font-size="16" ${mono} fill="#5d7a4a">${(g>0?'+':'')+g.toFixed(1)} dB</text>`;}}
    h+=`<text x="${W-130}" y="${top+214}" font-size="11" fill="#776d60">${T('リミッター GR','Limiter GR')}</text><text x="${W-130}" y="${top+234}" font-size="16" font-family="IBM Plex Mono,monospace" fill="#a5472a">${E.playing&&m.lim<-0.05?m.lim.toFixed(1):'0.0'}</text>`;
    h+=`<text x="${X1-4}" y="${H-6}" font-size="10" fill="#776d60" text-anchor="end">${T('黒＝ラウドネス（3秒）　青＝瞬間（0.4秒）　灰＝ピーク　赤＝リミッターGR','black = loudness (3 s), blue = momentary (0.4 s), grey = peak, red = limiter GR')}</text>`;
    return h;}
  function draw(){
    W=Math.max(300,svg.clientWidth||800);H=Math.max(180,svg.clientHeight||320);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);LOC={dev:S.dev};
    if(S.dev!=='eq'){svg.innerHTML=FX(S.dev==='comp'?drawComp():S.dev==='mod'?drawMod():S.dev==='img'?drawImg():S.dev==='lim'?drawLim():drawSat());return;}
    let h='';LOC.plot=LOC.spec=[X0,0,W-8-X0,H-PADB];
    S.zones.forEach((z,i)=>LOC['zone'+i]=[fx(z[0]),0,fx(z[1])-fx(z[0]),H-PADB]);{const b=S.bands[S.sel];if(b&&b.on!==false){const lo=fx(Math.max(FMIN,b.f/2.2)),hi=fx(Math.min(FMAX,b.f*2.2));LOC.selband=[lo,0,hi-lo,H-PADB];}}
    for(const z of S.zones)h+=`<rect x="${fx(z[0])}" y="0" width="${fx(z[1])-fx(z[0])}" height="${H-PADB}" fill="#a5472a" opacity=".06"/><text x="${fx(z[0])+4}" y="13" font-size="10.5" fill="#a5472a">${z[L==='en'?3:2]}</text>`;
    for(const f of [50,100,200,500,1000,2000,5000,10000])h+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="0" y2="${H-PADB}" stroke="#ebe2cf"/><text x="${fx(f)+3}" y="${H-6}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${f>=1000?f/1000+'k':f}</text>`;
    for(const d of [12,6,0,-6,-12])h+=`<line x1="${X0}" x2="${W-8}" y1="${dy(d)}" y2="${dy(d)}" stroke="${d?'#efe7d6':'#c4ad82'}"/><text x="3" y="${dy(d)+3}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${d>0?'+'+d:d}</text>`;
    if(E.playing)h+=spectrum();
    const hasDyn=S.bands.some(b=>b.dyn&&b.type==='bell');
    if(hasDyn)h+=`<path d="${pathOf(model(false))}" fill="none" stroke="#a5472a" stroke-dasharray="4 3" opacity=".6"/>`;
    const live=model(true);
    h+=`<path d="${pathOf(live)}" fill="none" stroke="${E.byp.eq?'#aea493':'#2b2722'}" stroke-width="2.2"/>`;
    S.bands.forEach((b,i)=>{if(b.on===false)return;const y=cut(b.type)?dy(live[Math.round(Math.log(b.f/FMIN)/Math.log(FMAX/FMIN)*360)]):dy(b.dyn&&amt&&amt[i]!=null?b.g*amt[i]:b.g);
      LOC['b'+(i+1)]=[fx(b.f)-10,Math.max(8,Math.min(H-PADB-4,y))-10,20,20];
      h+=`<g data-n="${i}" style=""cursor:${cut(b.type)?'ew-resize':'move'}"><circle cx="${fx(b.f)}" cy="${Math.max(8,Math.min(H-PADB-4,y))}" r="${i===S.sel?9:7}" fill="${i===S.sel?'#a5472a':'#2c4a6e'}" stroke="#ffffff" stroke-width="2"/><text x="${fx(b.f)}" y="${Math.max(8,Math.min(H-PADB-4,y))+3.5}" font-size="10" fill="#fff" text-anchor="middle" pointer-events="none">${i+1}</text></g>`;});
    svg.innerHTML=FX(h);
  }
  svg.addEventListener('pointerdown',e=>{const g=e.target.closest('[data-n]');if(!g)return;S.sel=+g.dataset.n;dragging=S.sel;svg.setPointerCapture(e.pointerId);bandsUI();knobs();e.preventDefault();});
  svg.addEventListener('pointermove',e=>{if(dragging==null)return;const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height,b=S.bands[dragging];
    b.f=Math.round(Math.max(20,Math.min(20000,xf(x))));if(!cut(b.type))b.g=Math.round(Math.max(-12,Math.min(12,yd(y)))*10)/10;changed(true);});
  svg.addEventListener('pointerup',()=>{if(dragging!=null){dragging=null;changed();}});
  addEventListener('resize',()=>draw());
  // ---------- readouts ----------
  function meters(zero){const m=(id,db)=>{$(id).style.height=(zero?0:Math.max(0,Math.min(100,(db+60)/60*100)))+'%';};
    if(S.dev==='eq'){m('#q-min',E.rms('in'));m('#q-mout',E.rms('out'));return;}
    m('#q-min',lvNow[0]);m('#q-mout',lvNow[1]);$('#q-gr').style.height=(zero?0:Math.min(100,-(S.dev==='lim'?(lastD.lim||0):lvNow[2])/24*100))+'%';}
  function now(){let t='';
    if(S.dev!=='eq'){const o=strip()[S.dev];
      if(!o.on)t=T(`${DEVN[S.dev][0]}は OFF です。ON にすると効き始めます。`,`The ${DEVN[S.dev][1].toLowerCase()} is OFF. Turn it ON to hear it.`);
      else if(S.dev==='comp'){const gr=E.playing?lvNow[2]:0;t=`${T('コンプ','Comp')} <b>${KD.cthr.fmt(o.thr)} / ${o.ratio}:1 / ${o.att} ms / ${o.rel} ms</b>：${T(`Threshold を超えた分を 1/${o.ratio} に縮めています。`,`anything above the threshold is shrunk to 1/${o.ratio}.`)}<br>${T('今のゲインリダクション','Gain reduction now')} <b>${gr<-0.05?fdB(gr):'0 dB'}</b>${o.makeup?` ／ Makeup <b>+${o.makeup} dB</b>`:''}`;}
      else if(S.dev==='mod')t=`${MODT[o.type][L==='en'?1:0]} <b>Rate ${o.rate.toFixed(2)} Hz / Depth ${o.depth} ms / Delay ${o.delay} ms${o.type==='flanger'?' / Feedback '+Math.round(o.fb*100)+'%':''} / Mix ${Math.round(o.mix*100)}%</b>：${o.type==='flanger'?T('ごく短い遅れを揺らし、くし形の谷が上下に動いて「シュワー」と鳴ります。','a very short swept delay moves comb notches up and down — the “whoosh”.'):T('少し遅れた音を揺らして重ね、何人かで鳴らしたような広がりを作ります。','a slightly delayed, wobbling copy is layered in, like several players at once.')}`;
      else if(S.dev==='img')t=`${T('ステレオ','Stereo')} <b>Width ${Math.round(o.width*100)}% / Haas ${o.haas} ms${o.pol?' / Ø R':''}</b>：${o.pol?T('R の極性が逆です。モノラルにすると、左右に共通の音が消えます。','R is polarity-flipped: in mono, anything common to L and R cancels.'):o.haas>0?T(`R を ${o.haas} ms 遅らせて広げています。モノラルではくし形に音色が変わります。`,`R is delayed ${o.haas} ms to widen; in mono the tone turns comb-filtered.`):o.width>1?T('サイド（左右の差）を強めて広げています。','the side (L–R difference) is boosted to widen.'):o.width<1?T('サイドを弱めて中央に寄せています。','the side is reduced, pulling the sound to the centre.'):T('元の広さのままです。','original width.')}${E.mono?T('<br><b>Mono 中</b>：全体をモノラルで聴いています。','<br><b>Mono</b>: the whole mix in mono.'):''}`;
      else if(S.dev==='lim'){const m=E.mStat||{};t=`${o.on?T('リミッター','Limiter'):T('リミッター OFF','Limiter OFF')} <b>Gain +${o.gain} dB / Ceiling ${KD.ceil.fmt(o.ceil)}${o.la?' / Lookahead '+o.la+' ms':''}${o.tpm?' / True Peak':''}${o.clip&&o.clip!=='off'?' / '+T('クリップ','Clip')+' '+CLIPT[o.clip][L==='en'?1:0]+' '+KD.clthr.fmt(o.clthr):''}</b>：${T('Gain で全体を持ち上げ、Ceiling を超える所だけ瞬時に抑えます。','Gain lifts everything; only what would pass the ceiling is held down instantly.')}<br>${T('いまのラウドネス','Loudness now')} <b>${E.playing&&m.lufs&&m.lufs[1]>-70?m.lufs[1].toFixed(1)+' LUFS':'—'}</b>　GR <b>${E.playing&&m.lim<-0.05?m.lim.toFixed(1)+' dB':'0 dB'}</b>${E.mono?T('<br><b>Mono 中</b>','<br><b>Mono</b>'):''}`;}
      else t=`${T('サチュ','Sat')} ${SATT[o.type][L==='en'?1:0]} <b>Drive +${o.drive} dB / Mix ${Math.round(o.mix*100)}%</b>：${o.drive<3?T('ほとんど歪んでいません。','almost clean.'):T(`強い所の角が丸まり、${o.type==='tube'?'偶数次と奇数次':'奇数次'}の倍音が増えています。`,`peaks are rounded off and ${o.type==='tube'?'even and odd':'odd'} harmonics are added.`)}`;
      if(E.byp.all)t+=`<br>${T('<b>Bypass 中</b>：マスターの処理をすべて外した、元の2MIXです。','<b>Bypassed</b>: the original 2-mix, with every master process off.')}`;
      if(E.byp[S.dev])t+=`<br>${T(`<b>Bypass 中</b>：${DEVN[S.dev][0]}なしの音です。`,`<b>Bypassed</b>: you hear the track without the ${DEVN[S.dev][1].toLowerCase()}.`)}`;
      if(E.solo)t+=`<br>${T('<b>Solo 中</b>：このトラックだけを聴いています。','<b>Solo</b>: this track alone.')}`;
      $('#q-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;return;}
    const b=S.bands[S.sel];if(!b)return;
    if(cut(b.type))t=`${tn(b.type)} <b>${fHz(b.f)} / ${b.slope||12} dB/oct</b>：${T(`${fHz(b.f)} より${b.type==='lc'?'下':'上'}の${zone(b.type==='lc'?Math.max(20,b.f*0.6):Math.min(19000,b.f*1.4))}を切っています。`,`cutting the ${zone(b.type==='lc'?Math.max(20,b.f*0.6):Math.min(19000,b.f*1.4))} ${b.type==='lc'?'below':'above'} ${fHz(b.f)}.`)}`;
    else{const g=b.dyn&&amt&&amt[S.sel]!=null?b.g*amt[S.sel]:b.g;t=`${tn(b.type)} <b>${fHz(b.f)} / ${fdB(b.g)}${b.type==='bell'?' / Q'+(+b.q).toFixed(1):''}</b>：${T(`${zone(b.f)}を${b.g<0?'下げて':b.g>0?'上げて':'そのままにして'}います。`,`${b.g<0?'lowering':b.g>0?'raising':'leaving'} the ${zone(b.f)}.`)}`;
      if(b.dyn)t+=`<br>${T('ダイナミック：今の効き','Dynamic: now')} <b>${amt&&amt[S.sel]!=null&&E.playing?fdB(g)+'（'+Math.round(amt[S.sel]*100)+'%）':'—'}</b>`;}
    if(E.byp.all)t+=`<br>${T('<b>Bypass 中</b>：マスターの処理をすべて外した、元の2MIXです。','<b>Bypassed</b>: the original 2-mix, with every master process off.')}`;
    if(C.loud){const m=E.mStat||{},c=loudCalc(),f=v=>v!=null&&v>-70?v.toFixed(1):'—';t+=`<br>Momentary <b>${E.playing&&m.lufs?f(m.lufs[0]):'—'}</b>　Short-term <b>${E.playing&&m.lufs?f(m.lufs[1]):'—'}</b>　Integrated <b>${f(c.I)} LUFS</b>`;}
    if(E.byp.eq)t+=`<br>${T('<b>Bypass 中</b>：EQ なしの音です。','<b>Bypassed</b>: you hear the track without EQ.')}`;
    if(E.solo)t+=`<br>${T('<b>Solo 中</b>：このトラックだけを聴いています。','<b>Solo</b>: this track alone.')}`;
    $('#q-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  function changed(fast){if(S.dev==='eq')E.setBands(S.bands);else E.setStrip(strip());knobs();if(!E.playing)draw();now();}
  let fr=0;function loop(){fr++;draw();meters();updateSide();if(fr%6===0){outGain();now();}raf=requestAnimationFrame(loop);}
  // ---------- step ----------
  function apply(st){step=st;const s=st.state||{};const tg=s.target||S.target;
    S.tracks=JSON.parse(JSON.stringify(s.tracks||{[tg]:s.bands||[]}));S.sel=s.sel||0;S.hot=st.hot||[];S.zones=st.zones||C.zones||[];
    S.strips=JSON.parse(JSON.stringify(s.strips||{}));for(const k in S.strips){const D=DEFSTRIP(),o=S.strips[k];for(const d in D)D[d]={...D[d],...(o[d]||{})};S.strips[k]=D;}
    if(tg!==S.target){S.target=tg;$('#q-trk').value=tg;E.setTarget(tg);hist.length=0;}amt=null;E.setAll(S.tracks);E.setAllStrip(S.strips);
    for(const d of ['eq','sat','comp','mod','img','lim','all'])if(E.byp[d])E.setBypass(false,d);
    LM.match=!!s.match;LM.norm=!!s.norm;LM.svc=s.svc||'spotify';if($('#q-svc'))$('#q-svc').value=LM.svc;for(const [id,k] of [['#q-match','match'],['#q-norm','norm']])if($(id))$(id).setAttribute('aria-pressed',LM[k]);E.setOutTrim(0);loudReset();xyBuf.length=0;$('#q-byp').setAttribute('aria-pressed','false');S.dev=s.dev||DEVS[0];
    if(s.mix)E.setMix(s.mix);
    if($('#q-mono')){const mv=!!s.mono;$('#q-mono').setAttribute('aria-pressed',mv);E.setMono(mv);}
    if(s.solo!=null){$('#q-solo').setAttribute('aria-pressed',!!s.solo);E.setSolo(!!s.solo);}
    S.ans=null;if(FLATC)$('#q-jres').innerHTML=T('設定できたら JUDGE を押します。合否と点数が出ます。ANSWER で目標が分かります。','Set the tools, then press JUDGE for a pass/fail and a score. ANSWER shows the target.');
    E.setBands(S.bands);bandsUI();knobs();draw();now();}
  $('#q-trk').value=S.target;
  self.__eng={E,S,changed,LM,loudCalc};
  // look marks: {k:'gr'|'curve'|'thr'|'plot'|'spec'|'b2'|'loud'|'target'|'peak'|…, f:Hz|[lo,hi], dev:'comp'} → rect in svg units
  function locate(m){if(m.dev&&m.dev!==LOC.dev)return null;let r=LOC[m.k||(m.f?'plot':'')];if(!r)return null;
    if(m.f!=null&&(m.k==null||m.k==='plot'||m.k==='spec')){const f=Array.isArray(m.f)?m.f:[m.f/1.18,m.f*1.18],x0=fx(Math.max(FMIN,f[0])),x1=fx(Math.min(FMAX,f[1]));r=[x0,r[1],x1-x0,r[3]];}
    if(m.y)r=[r[0],r[1]+r[3]*m.y[0],r[2],r[3]*(m.y[1]-m.y[0])];
    return {svg,W,x:r[0],y:r[1],w:r[2],h:r[3]};}
  return {apply,toggle:()=>E.toggle(),engine:E,locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.eq=self.SN_PANELS.strip={mount};
})();
