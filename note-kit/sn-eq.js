// Study Note — EQ panel (display on top, band controls below, like Pro-Q / EQ Eight). Uses EQCore + SNEQ engine.
(function(){
const FMIN=20,FMAX=20000;
const ZONES=[[20,60,'超低域（ゴロつき）','sub (rumble)'],[60,150,'低域（土台）','lows (body)'],[150,350,'ローミッド（濁り・膨らみ）','low mids (mud)'],
  [350,800,'中低域（こもり・箱鳴り）','lower mids (boxy)'],[800,2000,'中域（芯・鼻声）','mids (core, nasal)'],[2000,6000,'中高域（刺さり・明瞭さ）','upper mids (harsh, clear)'],
  [6000,12000,'高域（歯擦音・きらめき）','highs (sibilance, sparkle)'],[12000,20000,'超高域（空気感）','air']];
const TYPE={bell:['ベル','Bell'],lc:['ローカット','Low cut'],hc:['ハイカット','High cut'],ls:['ローシェルフ','Low shelf'],hs:['ハイシェルフ','High shelf']};
const TRACK={lead:['リード（歌の代わり）','Lead (vocal stand-in)'],keys:['キーボード','Keys'],bass:['ベース','Bass'],drums:['ドラム（キック・スネア）','Drums (kick, snare)'],hats:['ハイハット・シンバル','Hats & cymbals']};
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const fdB=g=>{const r=Math.round(g*10)/10;return (r>0?'+':r<0?'−':'±')+Math.abs(r).toFixed(1).replace(/\.0$/,'')+' dB';};
const cut=t=>t==='lc'||t==='hc';
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja,tn=t=>TYPE[t][L==='en'?1:0],zone=f=>{const z=ZONES.find(z=>f<z[1])||ZONES[ZONES.length-1];return z[L==='en'?3:2];};
  const E=SNEQ.create({target:C.target||'lead'});
  const S={tracks:{},sel:0,hot:[],zones:C.zones||[],target:E.target};
  const defBands=()=>JSON.parse(JSON.stringify(C.defaultBands||[{type:'lc',f:20,slope:12},{type:'bell',f:1000,g:0,q:1}]));
  Object.defineProperty(S,'bands',{get(){return S.tracks[S.target]||(S.tracks[S.target]=defBands());},set(v){S.tracks[S.target]=v;}});
  let step=null,dragging=null,raf=0,amt=null;
  root.innerHTML=`
  <div class="sn-bar"><h2>EQ</h2>
    <button class="sn-btn pri" id="q-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="q-byp" type="button" aria-pressed="false" title="${T('EQを一時的に外して聴き比べる','Hear the track without EQ')}">Bypass</button>
    <button class="sn-btn sn-tog solo" id="q-solo" type="button" aria-pressed="false" title="${T('このトラックだけを聴く','Hear this track alone')}">Solo</button>
    <select id="q-trk" aria-label="${T('EQをかけるトラック','Track to EQ')}">${Object.keys(TRACK).map(k=>`<option value="${k}">${TRACK[k][L==='en'?1:0]}</option>`).join('')}</select>
    <span class="sn-sp"></span>
    <button class="sn-btn" id="q-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp"><svg id="q-g" aria-label="EQ curve"></svg><div class="sn-hint" id="q-hint">${T('▶ 再生（スペースキー）でトラックのスペクトルが出ます。点はドラッグで動かせます。','Press ▶ Play (space) to see the track spectrum. Drag the dots to move bands.')}</div>
    <div class="sn-meter" title="${T('このトラックの EQ 前 / 後','This track before / after EQ')}"><div><i id="q-min"></i><span>IN</span></div><div><i id="q-mout"></i><span>OUT</span></div></div></div>
  <div class="sn-strip">
    <div class="sn-grp"><small>Band</small><div class="sn-bands" id="q-bands"></div></div>
    <div class="sn-grp"><small>Controls</small><div class="sn-knobs" id="q-knobs"></div></div>
    <div class="sn-grp" id="q-dynwrap"><small>Dynamic</small><label class="sn-dyn"><input type="checkbox" id="q-dyn"> ON</label><div class="sn-knobs" id="q-dknobs"></div></div>
    <div class="sn-now" id="q-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#q-g');
  // ---------- knobs ----------
  const KD={
    freq:{lab:'Freq',min:20,max:20000,log:1,get:b=>b.f,set:(b,v)=>b.f=v,fmt:fHz},
    gain:{lab:'Gain',min:-12,max:12,get:b=>b.g,set:(b,v)=>b.g=Math.round(v*10)/10,fmt:fdB},
    q:{lab:'Q',min:0.3,max:16,log:1,get:b=>b.q,set:(b,v)=>b.q=Math.round(v*100)/100,fmt:v=>v.toFixed(v<10?1:0)},
    slope:{lab:'Slope',min:6,max:48,steps:[6,12,18,24,36,48],get:b=>b.slope||12,set:(b,v)=>b.slope=v,fmt:v=>v+' dB/oct'},
    thr:{lab:'Threshold',min:-60,max:-10,get:b=>b.thr==null?-25:b.thr,set:(b,v)=>b.thr=Math.round(v),fmt:v=>(v<0?'−':'')+Math.abs(Math.round(v))+' dB'}};
  const norm=(d,v)=>d.steps?d.steps.indexOf(v)/(d.steps.length-1):d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.steps?d.steps[Math.round(r*(d.steps.length-1))]:d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  function knobs(){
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
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k,b=S.bands[S.sel];
    kd={id,y:e.clientY,r:norm(KD[id],KD[id].get(b))};k.setPointerCapture(e.pointerId);e.preventDefault();});
  root.addEventListener('pointermove',e=>{if(!kd)return;const d=KD[kd.id],b=S.bands[S.sel];d.set(b,denorm(d,kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180)));changed(true);});
  root.addEventListener('pointerup',()=>{if(kd){kd=null;changed();}});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id],b=S.bands[S.sel];d.set(b,denorm(d,norm(d,d.get(b))-Math.sign(e.deltaY)*(d.steps?1/(d.steps.length-1):0.01)));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id],b=S.bands[S.sel];d.set(b,denorm(d,norm(d,d.get(b))+s*(d.steps?1/(d.steps.length-1):0.01)));changed();k.parentNode.parentNode.querySelector(`[data-k="${id}"] svg`).focus();});
  root.addEventListener('dblclick',e=>{const k=e.target.closest('.sn-knob svg');if(!k||!step)return;const id=k.parentNode.dataset.k,src=step.state.bands[S.sel];if(src){KD[id].set(S.bands[S.sel],KD[id].get({...{thr:-25,slope:12},...src}));changed();}});
  $('#q-bands').addEventListener('click',e=>{const b=e.target.closest('[data-b]');if(!b)return;S.sel=+b.dataset.b;bandsUI();knobs();draw();now();});
  $('#q-dyn').addEventListener('change',e=>{S.bands[S.sel].dyn=e.target.checked;changed();});
  // ---------- transport ----------
  E.onState=p=>{$('#q-play').textContent=p?T('■ 停止','■ Stop'):T('▶ 再生','▶ Play');$('#q-hint').style.display=p?'none':'';cancelAnimationFrame(raf);if(p)loop();else{amt=null;draw();meters(true);}};
  $('#q-play').addEventListener('click',()=>E.toggle());
  $('#q-byp').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);E.setBypass(v);now();});
  $('#q-solo').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);E.setSolo(v);now();});
  $('#q-trk').addEventListener('change',e=>{S.target=e.target.value;E.setTarget(S.target);S.sel=Math.min(S.sel,S.bands.length-1);E.setBands(S.bands);amt=null;bandsUI();knobs();draw();now();});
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
  function draw(){
    W=Math.max(300,svg.clientWidth||800);H=Math.max(180,svg.clientHeight||320);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    let h='';
    for(const z of S.zones)h+=`<rect x="${fx(z[0])}" y="0" width="${fx(z[1])-fx(z[0])}" height="${H-PADB}" fill="#a5472a" opacity=".06"/><text x="${fx(z[0])+4}" y="13" font-size="10.5" fill="#a5472a">${z[L==='en'?3:2]}</text>`;
    for(const f of [50,100,200,500,1000,2000,5000,10000])h+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="0" y2="${H-PADB}" stroke="#ebe2cf"/><text x="${fx(f)+3}" y="${H-6}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${f>=1000?f/1000+'k':f}</text>`;
    for(const d of [12,6,0,-6,-12])h+=`<line x1="${X0}" x2="${W-8}" y1="${dy(d)}" y2="${dy(d)}" stroke="${d?'#efe7d6':'#c4ad82'}"/><text x="3" y="${dy(d)+3}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${d>0?'+'+d:d}</text>`;
    if(E.playing)h+=spectrum();
    const hasDyn=S.bands.some(b=>b.dyn&&b.type==='bell');
    if(hasDyn)h+=`<path d="${pathOf(model(false))}" fill="none" stroke="#a5472a" stroke-dasharray="4 3" opacity=".6"/>`;
    const live=model(true);
    h+=`<path d="${pathOf(live)}" fill="none" stroke="${E.bypass?'#aea493':'#2b2722'}" stroke-width="2.2"/>`;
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
  function meters(zero){const m=(id,db)=>{$(id).style.height=(zero?0:Math.max(0,Math.min(100,(db+60)/60*100)))+'%';};m('#q-min',E.rms('in'));m('#q-mout',E.rms('out'));}
  function now(){const b=S.bands[S.sel];if(!b)return;let t='';
    if(cut(b.type))t=`${tn(b.type)} <b>${fHz(b.f)} / ${b.slope||12} dB/oct</b>：${T(`${fHz(b.f)} より${b.type==='lc'?'下':'上'}の${zone(b.type==='lc'?Math.max(20,b.f*0.6):Math.min(19000,b.f*1.4))}を切っています。`,`cutting the ${zone(b.type==='lc'?Math.max(20,b.f*0.6):Math.min(19000,b.f*1.4))} ${b.type==='lc'?'below':'above'} ${fHz(b.f)}.`)}`;
    else{const g=b.dyn&&amt&&amt[S.sel]!=null?b.g*amt[S.sel]:b.g;t=`${tn(b.type)} <b>${fHz(b.f)} / ${fdB(b.g)}${b.type==='bell'?' / Q'+(+b.q).toFixed(1):''}</b>：${T(`${zone(b.f)}を${b.g<0?'下げて':b.g>0?'上げて':'そのままにして'}います。`,`${b.g<0?'lowering':b.g>0?'raising':'leaving'} the ${zone(b.f)}.`)}`;
      if(b.dyn)t+=`<br>${T('ダイナミック：今の効き','Dynamic: now')} <b>${amt&&amt[S.sel]!=null&&E.playing?fdB(g)+'（'+Math.round(amt[S.sel]*100)+'%）':'—'}</b>`;}
    if(E.bypass)t+=`<br>${T('<b>Bypass 中</b>：EQ なしの音です。','<b>Bypassed</b>: you hear the track without EQ.')}`;
    if(E.solo)t+=`<br>${T('<b>Solo 中</b>：このトラックだけを聴いています。','<b>Solo</b>: this track alone.')}`;
    $('#q-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  function changed(fast){E.setBands(S.bands);knobs();if(!E.playing)draw();now();}
  let fr=0;function loop(){fr++;draw();meters();if(fr%6===0)now();raf=requestAnimationFrame(loop);}
  // ---------- step ----------
  function apply(st){step=st;const s=st.state||{};const tg=s.target||S.target;
    S.tracks=JSON.parse(JSON.stringify(s.tracks||{[tg]:s.bands||[]}));S.sel=s.sel||0;S.hot=st.hot||[];S.zones=st.zones||C.zones||[];
    if(tg!==S.target){S.target=tg;$('#q-trk').value=tg;E.setTarget(tg);}amt=null;E.setAll(S.tracks);
    if(E.bypass){E.setBypass(false);$('#q-byp').setAttribute('aria-pressed','false');}
    if(s.solo!=null){$('#q-solo').setAttribute('aria-pressed',!!s.solo);E.setSolo(!!s.solo);}
    E.setBands(S.bands);bandsUI();knobs();draw();now();}
  $('#q-trk').value=S.target;
  self.__eng={E,S,changed};
  return {apply,toggle:()=>E.toggle(),engine:E};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.eq={mount};
})();
