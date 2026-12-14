// Study Note — channel-strip panel: EQ → Saturation → Compressor per track. Display on top, controls below
// (EQ like Pro-Q / EQ Eight, Comp like Pro-C: level history + gain reduction, transfer curve inset). Uses EQCore + SNEQ engine.
(function(){
const FMIN=20,FMAX=20000;
const ZONES=[[20,60,'超低域（ゴロつき）','sub (rumble)'],[60,150,'低域（土台）','lows (body)'],[150,350,'ローミッド（濁り・膨らみ）','low mids (mud)'],
  [350,800,'中低域（こもり・箱鳴り）','lower mids (boxy)'],[800,2000,'中域（芯・鼻声）','mids (core, nasal)'],[2000,6000,'中高域（刺さり・明瞭さ）','upper mids (harsh, clear)'],
  [6000,12000,'高域（歯擦音・きらめき）','highs (sibilance, sparkle)'],[12000,20000,'超高域（空気感）','air']];
const TYPE={bell:['ベル','Bell'],lc:['ローカット','Low cut'],hc:['ハイカット','High cut'],ls:['ローシェルフ','Low shelf'],hs:['ハイシェルフ','High shelf']};
const TRACK={lead:['リード（歌の代わり）','Lead (vocal stand-in)'],keys:['キーボード','Keys'],bass:['ベース','Bass'],drums:['ドラム（キック・スネア）','Drums (kick, snare)'],hats:['ハイハット・シンバル','Hats & cymbals'],drbus:['ドラムバス（ドラム＋ハット）','Drum bus (drums + hats)'],inbus:['楽器バス（ベース＋キー）','Inst bus (bass + keys)']};
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const fdB=g=>{const r=Math.round(g*10)/10;return (r>0?'+':r<0?'−':'±')+Math.abs(r).toFixed(1).replace(/\.0$/,'')+' dB';};
const cut=t=>t==='lc'||t==='hc';
const DEVN={eq:['EQ','EQ'],sat:['サチュレーション','Saturation'],comp:['コンプ','Compressor']};
const SATT={tape:['テープ','Tape'],tube:['真空管','Tube']};
const DEFSTRIP=()=>({sat:{on:false,drive:0,type:'tape',mix:1},comp:{on:false,thr:0,ratio:3,att:10,rel:150,knee:6,makeup:0}});
function mount(root,C,L){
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
    <select id="q-trk" aria-label="${T('EQをかけるトラック','Track to EQ')}">${(C.targets||SNEQ.NAMES).map(k=>`<option value="${k}">${TRACK[k][L==='en'?1:0]}</option>`).join('')}</select>
    ${DEVS.length>1?`<span class="sn-slots" id="q-slots">${DEVS.map((d,i)=>`${i?'<i>→</i>':''}<button type="button" class="sn-btn" data-dev="${d}">${DEVN[d][L==='en'?1:0]}</button>`).join('')}</span>`:''}
    <span class="sn-sp"></span>
    <button class="sn-btn" id="q-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp"><svg id="q-g" aria-label="EQ curve"></svg><div class="sn-hint" id="q-hint">${T('▶ 再生（スペースキー）で、音の動きがグラフに出ます。','Press ▶ Play (space) to see the sound move on the graph.')}</div>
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
    mix:{dev:'sat',lab:'Mix',min:0,max:1,get:o=>o.mix,set:(o,v)=>o.mix=Math.round(v*20)/20,fmt:v=>Math.round(v*100)+'%'}};
  const tgt=id=>{const d=KD[id];return d.dev?strip()[d.dev]:S.bands[S.sel];};
  const norm=(d,v)=>d.steps?d.steps.indexOf(v)/(d.steps.length-1):d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.steps?d.steps[Math.round(r*(d.steps.length-1))]:d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  function knobs(){
    root.querySelectorAll('.q-eq').forEach(e=>e.style.display=S.dev==='eq'?'':'none');root.querySelectorAll('.q-nq').forEach(e=>e.style.display=S.dev==='eq'?'none':'');
    $('#q-grw').style.display=S.dev==='comp'?'':'none';$('#q-dev').textContent=DEVN[S.dev][L==='en'?1:0];
    root.querySelectorAll('[data-dev]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.dev===S.dev));
    if(S.dev!=='eq'){const o=strip()[S.dev];$('#q-on').checked=!!o.on;
      const ids=S.dev==='comp'?['cthr','ratio','att','rel'].concat(C.compKnee?['knee']:[],['makeup']):['drive','mix'];
      $('#q-types').innerHTML=S.dev==='sat'?Object.keys(SATT).map(k=>`<button type="button" class="sn-btn" data-st="${k}" aria-pressed="${o.type===k}">${SATT[k][L==='en'?1:0]}</button>`).join(''):'';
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
  $('#q-types').addEventListener('click',e=>{const b=e.target.closest('[data-st]');if(!b)return;strip().sat.type=b.dataset.st;changed();});
  root.addEventListener('click',e=>{const b=e.target.closest('[data-dev]');if(!b)return;setDev(b.dataset.dev);});
  function setDev(d){if(E.byp[S.dev]){E.setBypass(false,S.dev);$('#q-byp').setAttribute('aria-pressed','false');}S.dev=d;knobs();draw();now();meters(!E.playing);}
  E.onLv=v=>{lvNow=v;hist.push(v);if(hist.length>1200)hist.splice(0,hist.length-1200);};
  // ---------- transport ----------
  E.onState=p=>{$('#q-play').textContent=p?T('■ 停止','■ Stop'):T('▶ 再生','▶ Play');$('#q-hint').style.display=p?'none':'';cancelAnimationFrame(raf);if(p)loop();else{amt=null;draw();meters(true);}};
  $('#q-play').addEventListener('click',()=>E.toggle());
  $('#q-byp').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);E.setBypass(v,S.dev);now();});
  $('#q-solo').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);E.setSolo(v);now();});
  $('#q-trk').addEventListener('change',e=>{S.target=e.target.value;E.setTarget(S.target);hist.length=0;S.sel=Math.min(S.sel,S.bands.length-1);E.setBands(S.bands);amt=null;bandsUI();knobs();draw();now();});
  $('#q-reset').addEventListener('click',()=>step&&apply(step));
  E.onDyn=a=>{amt=a;};
  // ---------- display ----------
  let W=800,H=320;const X0=34,PADB=20;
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
    if(o.on)h+=`<line x1="${X0}" x2="${X1}" y1="${ly(o.thr)}" y2="${ly(o.thr)}" stroke="#a5472a" stroke-dasharray="5 4"/><text x="${X0+4}" y="${ly(o.thr)-4}" font-size="10.5" fill="#a5472a">Threshold ${KD.cthr.fmt(o.thr)}</text>`;
    h+=`<text x="${X1-4}" y="${H-6}" font-size="10" fill="#776d60" text-anchor="end">${T('灰＝入力　黒＝出力　赤＝ゲインリダクション（上から下へ）','grey = input, black = output, red = gain reduction (from the top)')}</text>`;
    h+=transfer(W-Math.min(130,W*0.3)-20,14,Math.min(130,W*0.3),(x)=>{if(!o.on)return x;const ov=x-o.thr,K=o.knee;let g=0;if(2*ov<-K)g=0;else if(2*Math.abs(ov)<=K)g=(1/o.ratio-1)*Math.pow(ov+K/2,2)/(2*Math.max(K,1e-6));else g=(1/o.ratio-1)*ov;return x+g+o.makeup;},lvNow[0],T('入出力カーブ','In → out'));
    return h;}
  function transfer(x,y,sz,fn,cur,lab){const m=v=>(v-LMIN)/(-LMIN)*sz;let h=`<rect x="${x}" y="${y}" width="${sz}" height="${sz}" fill="#fbf8f0" stroke="#d2c6af"/><line x1="${x}" y1="${y+sz}" x2="${x+sz}" y2="${y}" stroke="#e5dbc8"/>`;
    let p='';for(let i=0;i<=48;i++){const xi=LMIN+i*(-LMIN)/48,yo=Math.max(LMIN,Math.min(0,fn(xi)));p+=(i?' L':'M')+(x+m(xi)).toFixed(1)+' '+(y+sz-m(yo)).toFixed(1);}
    h+=`<path d="${p}" fill="none" stroke="#2b2722" stroke-width="1.8"/>`;
    if(E.playing&&cur>LMIN){const yo=Math.max(LMIN,Math.min(0,fn(cur)));h+=`<circle cx="${x+m(cur)}" cy="${y+sz-m(yo)}" r="4" fill="#a5472a"/>`;}
    return h+`<text x="${x+4}" y="${y+12}" font-size="10" fill="#776d60">${lab}</text>`;}
  function drawSat(){const o=strip().sat;let h='';
    for(const f of [50,100,200,500,1000,2000,5000,10000])h+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="0" y2="${H-PADB}" stroke="#ebe2cf"/><text x="${fx(f)+3}" y="${H-6}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${f>=1000?f/1000+'k':f}</text>`;
    if(E.playing)h+=spectrum();
    const G=Math.pow(10,o.drive/20),k=o.type==='tube'?1/(1-Math.pow(Math.tanh(0.35),2)):1,sh=v=>o.type==='tube'?Math.tanh(v+0.35)-Math.tanh(0.35):Math.tanh(v);
    const sz=Math.min(170,H-60,W*0.32),x=W-sz-20,y=14;let p='',q='';
    h+=`<rect x="${x}" y="${y}" width="${sz}" height="${sz}" fill="#fbf8f0" stroke="#d2c6af"/><line x1="${x}" y1="${y+sz}" x2="${x+sz}" y2="${y}" stroke="#e5dbc8"/>`;
    for(let i=0;i<=60;i++){const xi=-1+2*i/60;let yo=o.on?xi+(sh(xi*G)*k/G-xi)*o.mix:xi;yo=Math.max(-1,Math.min(1,yo));p+=(i?' L':'M')+(x+(xi+1)/2*sz).toFixed(1)+' '+(y+sz-(yo+1)/2*sz).toFixed(1);}
    h+=`<path d="${p}" fill="none" stroke="#2b2722" stroke-width="1.8"/><text x="${x+4}" y="${y+12}" font-size="10" fill="#776d60">${T('波形の入出力','Wave in → out')}</text>`;
    h+=`<text x="${X0}" y="14" font-size="10.5" fill="#776d60">${T('スペクトル（Drive を上げると、元の音の上に倍音が増える）','Spectrum (more Drive adds harmonics above the notes)')}</text>`;
    return h;}
  function draw(){
    W=Math.max(300,svg.clientWidth||800);H=Math.max(180,svg.clientHeight||320);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    if(S.dev!=='eq'){svg.innerHTML=S.dev==='comp'?drawComp():drawSat();return;}
    let h='';
    for(const z of S.zones)h+=`<rect x="${fx(z[0])}" y="0" width="${fx(z[1])-fx(z[0])}" height="${H-PADB}" fill="#a5472a" opacity=".06"/><text x="${fx(z[0])+4}" y="13" font-size="10.5" fill="#a5472a">${z[L==='en'?3:2]}</text>`;
    for(const f of [50,100,200,500,1000,2000,5000,10000])h+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="0" y2="${H-PADB}" stroke="#ebe2cf"/><text x="${fx(f)+3}" y="${H-6}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${f>=1000?f/1000+'k':f}</text>`;
    for(const d of [12,6,0,-6,-12])h+=`<line x1="${X0}" x2="${W-8}" y1="${dy(d)}" y2="${dy(d)}" stroke="${d?'#efe7d6':'#c4ad82'}"/><text x="3" y="${dy(d)+3}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${d>0?'+'+d:d}</text>`;
    if(E.playing)h+=spectrum();
    const hasDyn=S.bands.some(b=>b.dyn&&b.type==='bell');
    if(hasDyn)h+=`<path d="${pathOf(model(false))}" fill="none" stroke="#a5472a" stroke-dasharray="4 3" opacity=".6"/>`;
    const live=model(true);
    h+=`<path d="${pathOf(live)}" fill="none" stroke="${E.byp.eq?'#aea493':'#2b2722'}" stroke-width="2.2"/>`;
    S.bands.forEach((b,i)=>{if(b.on===false)return;const y=cut(b.type)?dy(live[Math.round(Math.log(b.f/FMIN)/Math.log(FMAX/FMIN)*360)]):dy(b.dyn&&amt&&amt[i]!=null?b.g*amt[i]:b.g);
      h+=`<g data-n="${i}" style="cursor:${cut(b.type)?'ew-resize':'move'}"><circle cx="${fx(b.f)}" cy="${Math.max(8,Math.min(H-PADB-4,y))}" r="${i===S.sel?9:7}" fill="${i===S.sel?'#a5472a':'#2c4a6e'}" stroke="#fbf8f0" stroke-width="2"/><text x="${fx(b.f)}" y="${Math.max(8,Math.min(H-PADB-4,y))+3.5}" font-size="10" fill="#fff" text-anchor="middle" pointer-events="none">${i+1}</text></g>`;});
    svg.innerHTML=h;
  }
  svg.addEventListener('pointerdown',e=>{const g=e.target.closest('[data-n]');if(!g)return;S.sel=+g.dataset.n;dragging=S.sel;svg.setPointerCapture(e.pointerId);bandsUI();knobs();e.preventDefault();});
  svg.addEventListener('pointermove',e=>{if(dragging==null)return;const r=svg.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height,b=S.bands[dragging];
    b.f=Math.round(Math.max(20,Math.min(20000,xf(x))));if(!cut(b.type))b.g=Math.round(Math.max(-12,Math.min(12,yd(y)))*10)/10;changed(true);});
  svg.addEventListener('pointerup',()=>{if(dragging!=null){dragging=null;changed();}});
  addEventListener('resize',()=>draw());
  // ---------- readouts ----------
  function meters(zero){const m=(id,db)=>{$(id).style.height=(zero?0:Math.max(0,Math.min(100,(db+60)/60*100)))+'%';};
    if(S.dev==='eq'){m('#q-min',E.rms('in'));m('#q-mout',E.rms('out'));return;}
    m('#q-min',lvNow[0]);m('#q-mout',lvNow[1]);$('#q-gr').style.height=(zero?0:Math.min(100,-lvNow[2]/24*100))+'%';}
  function now(){let t='';
    if(S.dev!=='eq'){const o=strip()[S.dev];
      if(!o.on)t=T(`${DEVN[S.dev][0]}は OFF です。ON にすると効き始めます。`,`The ${DEVN[S.dev][1].toLowerCase()} is OFF. Turn it ON to hear it.`);
      else if(S.dev==='comp'){const gr=E.playing?lvNow[2]:0;t=`${T('コンプ','Comp')} <b>${KD.cthr.fmt(o.thr)} / ${o.ratio}:1 / ${o.att} ms / ${o.rel} ms</b>：${T(`Threshold を超えた分を 1/${o.ratio} に縮めています。`,`anything above the threshold is shrunk to 1/${o.ratio}.`)}<br>${T('今のゲインリダクション','Gain reduction now')} <b>${gr<-0.05?fdB(gr):'0 dB'}</b>${o.makeup?` ／ Makeup <b>+${o.makeup} dB</b>`:''}`;}
      else t=`${T('サチュ','Sat')} ${SATT[o.type][L==='en'?1:0]} <b>Drive +${o.drive} dB / Mix ${Math.round(o.mix*100)}%</b>：${o.drive<3?T('ほとんど歪んでいません。','almost clean.'):T(`強い所の角が丸まり、${o.type==='tube'?'偶数次と奇数次':'奇数次'}の倍音が増えています。`,`peaks are rounded off and ${o.type==='tube'?'even and odd':'odd'} harmonics are added.`)}`;
      if(E.byp[S.dev])t+=`<br>${T(`<b>Bypass 中</b>：${DEVN[S.dev][0]}なしの音です。`,`<b>Bypassed</b>: you hear the track without the ${DEVN[S.dev][1].toLowerCase()}.`)}`;
      if(E.solo)t+=`<br>${T('<b>Solo 中</b>：このトラックだけを聴いています。','<b>Solo</b>: this track alone.')}`;
      $('#q-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;return;}
    const b=S.bands[S.sel];if(!b)return;
    if(cut(b.type))t=`${tn(b.type)} <b>${fHz(b.f)} / ${b.slope||12} dB/oct</b>：${T(`${fHz(b.f)} より${b.type==='lc'?'下':'上'}の${zone(b.type==='lc'?Math.max(20,b.f*0.6):Math.min(19000,b.f*1.4))}を切っています。`,`cutting the ${zone(b.type==='lc'?Math.max(20,b.f*0.6):Math.min(19000,b.f*1.4))} ${b.type==='lc'?'below':'above'} ${fHz(b.f)}.`)}`;
    else{const g=b.dyn&&amt&&amt[S.sel]!=null?b.g*amt[S.sel]:b.g;t=`${tn(b.type)} <b>${fHz(b.f)} / ${fdB(b.g)}${b.type==='bell'?' / Q'+(+b.q).toFixed(1):''}</b>：${T(`${zone(b.f)}を${b.g<0?'下げて':b.g>0?'上げて':'そのままにして'}います。`,`${b.g<0?'lowering':b.g>0?'raising':'leaving'} the ${zone(b.f)}.`)}`;
      if(b.dyn)t+=`<br>${T('ダイナミック：今の効き','Dynamic: now')} <b>${amt&&amt[S.sel]!=null&&E.playing?fdB(g)+'（'+Math.round(amt[S.sel]*100)+'%）':'—'}</b>`;}
    if(E.byp.eq)t+=`<br>${T('<b>Bypass 中</b>：EQ なしの音です。','<b>Bypassed</b>: you hear the track without EQ.')}`;
    if(E.solo)t+=`<br>${T('<b>Solo 中</b>：このトラックだけを聴いています。','<b>Solo</b>: this track alone.')}`;
    $('#q-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  function changed(fast){if(S.dev==='eq')E.setBands(S.bands);else E.setStrip(strip());knobs();if(!E.playing)draw();now();}
  let fr=0;function loop(){fr++;draw();meters();if(fr%6===0)now();raf=requestAnimationFrame(loop);}
  // ---------- step ----------
  function apply(st){step=st;const s=st.state||{};const tg=s.target||S.target;
    S.tracks=JSON.parse(JSON.stringify(s.tracks||{[tg]:s.bands||[]}));S.sel=s.sel||0;S.hot=st.hot||[];S.zones=st.zones||C.zones||[];
    S.strips=JSON.parse(JSON.stringify(s.strips||{}));for(const k in S.strips)S.strips[k]={...DEFSTRIP(),...S.strips[k],sat:{...DEFSTRIP().sat,...(S.strips[k].sat||{})},comp:{...DEFSTRIP().comp,...(S.strips[k].comp||{})}};
    if(tg!==S.target){S.target=tg;$('#q-trk').value=tg;E.setTarget(tg);hist.length=0;}amt=null;E.setAll(S.tracks);E.setAllStrip(S.strips);
    for(const d of ['eq','sat','comp'])if(E.byp[d])E.setBypass(false,d);$('#q-byp').setAttribute('aria-pressed','false');S.dev=s.dev||DEVS[0];
    if(s.mix)E.setMix(s.mix);
    if(s.solo!=null){$('#q-solo').setAttribute('aria-pressed',!!s.solo);E.setSolo(!!s.solo);}
    E.setBands(S.bands);bandsUI();knobs();draw();now();}
  $('#q-trk').value=S.target;
  self.__eng={E,S,changed};
  return {apply,toggle:()=>E.toggle(),engine:E};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.eq=self.SN_PANELS.strip={mount};
})();
