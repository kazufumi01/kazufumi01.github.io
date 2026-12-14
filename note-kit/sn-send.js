// Study Note — send / return panel (reverb, delay). Display on top: the effect's shape in time (decay envelope or echo taps)
// over a 92 BPM beat grid, and below it a live history (grey = the dry track, red = the effect return). Knobs below.
(function(){
const BPM=92,Q=60000/BPM;
const NOTES=[['1/16',Q/4],['1/8',Q/2],['1/8.',Q*0.75],['1/4',Q],['1/4.',Q*1.5],['1/2',Q*2]];
const TRACK={lead:['リード','Lead'],keys:['キーボード','Keys'],drums:['ドラム','Drums'],hats:['ハット','Hats'],bass:['ベース','Bass']};
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const sdB=v=>v<=-59.9?'−∞':(v>0?'+':v<0?'−':'±')+Math.abs(Math.round(v*10)/10)+' dB';
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja,DEV=C.fx||'rev';
  const E=SNEQ.create({target:C.target||'lead'});
  {const its=SN_COURSE[C.course||'basic'].items,ix=its.findIndex(x=>x.slug===C.slug);E.setMix(SN_CHAIN.mix(ix));}
  let S={target:E.target,fx:JSON.parse(JSON.stringify(E.fx)),sends:{},hot:[]},step=null,raf=0;const hist=[];
  const fx=()=>S.fx[DEV],send=()=>{const s=S.sends[S.target]||(S.sends[S.target]={});return s;};
  root.innerHTML=`
  <div class="sn-bar"><h2>${DEV==='rev'?T('リバーブ（センド）','Reverb (send)'):T('ディレイ（センド）','Delay (send)')}</h2>
    <button class="sn-btn pri" id="f-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="f-byp" type="button" aria-pressed="false" title="${T('リターンを止めて、かける前と比べる','Mute the return to compare')}">Bypass</button>
    <button class="sn-btn sn-tog solo" id="f-solo" type="button" aria-pressed="false" title="${T('このトラック＋エフェクトだけを聴く','This track and its effect alone')}">Solo</button>
    <select id="f-trk" aria-label="${T('センドするトラック','Track to send')}">${(C.targets||Object.keys(TRACK)).map(k=>`<option value="${k}">${TRACK[k][L==='en'?1:0]}</option>`).join('')}</select>
    <span class="sn-sp"></span>
    <button class="sn-btn" id="f-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp mx"><svg id="f-g" aria-label="${T('エフェクトの形','Effect shape')}"></svg><div class="sn-hint" id="f-hint">${T('▶ 再生（スペースキー）で、下の段に元の音（灰）と響き（赤）が流れます。','Press ▶ Play (space): the lower lane shows the dry track (grey) and the effect (red).')}</div></div>
  <div class="sn-strip">
    <div class="sn-grp"><small>Send</small><div class="sn-knobs" id="f-sk"></div></div>
    <div class="sn-grp"><small>${DEV==='rev'?'Reverb':'Delay'}</small><div class="sn-knobs" id="f-k"></div></div>
    <div class="sn-now" id="f-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#f-g');
  const KD={
    send:{lab:'Send',min:-60,max:0,get:()=>send()[DEV]==null?-60:send()[DEV],set:v=>send()[DEV]=v<=-59.5?-60:Math.round(v),fmt:sdB},
    pre:{lab:'Pre-delay',min:0,max:120,get:o=>o.pre,set:(o,v)=>o.pre=Math.round(v),fmt:v=>v+' ms'},
    decay:{lab:'Decay',min:0.3,max:6,log:1,get:o=>o.decay,set:(o,v)=>o.decay=Math.round(v*10)/10,fmt:v=>v.toFixed(1)+' s'},
    time:{lab:'Time',steps:NOTES.map(n=>n[1]),get:o=>o.time,set:(o,v)=>o.time=v,fmt:v=>{const n=NOTES.find(n=>Math.abs(n[1]-v)<1);return (n?n[0]+' · ':'')+Math.round(v)+' ms';}},
    fb:{lab:'Feedback',min:0,max:0.9,get:o=>o.fb,set:(o,v)=>o.fb=Math.round(v*100)/100,fmt:v=>Math.round(v*100)+'%'},
    lc:{lab:'Low cut',min:20,max:1000,log:1,get:o=>o.lc,set:(o,v)=>o.lc=Math.round(v/10)*10||20,fmt:fHz},
    hc:{lab:'High cut',min:1000,max:20000,log:1,get:o=>o.hc,set:(o,v)=>o.hc=Math.round(v/100)*100,fmt:fHz}};
  const IDS=DEV==='rev'?['pre','decay','lc','hc']:['time','fb','lc','hc'];
  const tgt=id=>id==='send'?null:fx();
  const get=id=>id==='send'?KD.send.get():KD[id].get(fx()),set=(id,v)=>id==='send'?KD.send.set(v):KD[id].set(fx(),v);
  const norm=(d,v)=>d.steps?Math.max(0,d.steps.findIndex(s=>Math.abs(s-v)<1))/(d.steps.length-1):d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.steps?d.steps[Math.round(r*(d.steps.length-1))]:d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  const kn=id=>{const d=KD[id],v=get(id);return `<div class="sn-knob ${S.hot.includes(id)?'hot':''}" data-k="${id}">${knobSVG(norm(d,v))}<label>${d.lab}</label><span class="val">${d.fmt(v)}</span></div>`;};
  function knobs(){$('#f-sk').innerHTML=kn('send');$('#f-k').innerHTML=IDS.map(kn).join('');
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const k=el.parentNode.dataset.k;el.setAttribute('aria-label',KD[k].lab);el.setAttribute('aria-valuetext',el.parentNode.querySelector('.val').textContent);});}
  let kd=null;
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k;kd={id,y:e.clientY,r:norm(KD[id],get(id))};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;set(kd.id,denorm(KD[kd.id],kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180)));changed();});
  addEventListener('pointerup',()=>{if(kd){kd=null;changed();}});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];set(id,denorm(d,norm(d,get(id))-Math.sign(e.deltaY)*(d.steps?1/(d.steps.length-1):0.01)));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];
    set(id,denorm(d,norm(d,get(id))+s*(d.steps?1/(d.steps.length-1):0.01)));changed();root.querySelector(`[data-k="${id}"] svg`).focus();});
  root.addEventListener('dblclick',e=>{const k=e.target.closest('.sn-knob svg');if(!k||!step)return;const id=k.parentNode.dataset.k,s=step.state||{};
    if(id==='send'){const v=((s.sends||{})[S.target]||{})[DEV];set(id,v==null?-60:v);}else{const src={...E.fx[DEV],...((s.fx||{})[DEV]||{})};set(id,KD[id].get(src));}changed();});
  // ---------- display ----------
  let W=800,H=320;const X0=40;
  function draw(){W=Math.max(300,svg.clientWidth||800);H=Math.max(200,svg.clientHeight||320);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const o=fx(),top=22,mid=Math.round(H*0.6),X1=W-12;
    const span=DEV==='rev'?Math.max(2.6,(o.pre/1000+o.decay)*1.15):Math.max(2.6,o.time/1000*5.5),tx=t=>X0+t/span*(X1-X0),ly=d=>top+(-Math.max(-60,Math.min(0,d)))/60*(mid-top);
    let h='';
    for(let b=0;b*Q/1000<=span;b++){const x=tx(b*Q/1000);h+=`<line x1="${x}" x2="${x}" y1="${top}" y2="${H-16}" stroke="${b%4?'#efe7d6':'#d2c6af'}"/>`+(b<=16?`<text x="${x+2}" y="${H-4}" font-size="9.5" fill="#776d60" font-family="IBM Plex Mono,monospace">${b%4?'♩'+(b%4+1):'|'+(b/4+1)}</text>`:'');}
    for(const d of [0,-20,-40,-60])h+=`<line x1="${X0}" x2="${X1}" y1="${ly(d)}" y2="${ly(d)}" stroke="#efe7d6"/><text x="4" y="${ly(d)+3}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${d}</text>`;
    const dim=E.byp[DEV]?.35:1;
    if(DEV==='rev'){const p0=o.pre/1000,x0=tx(p0),x1=tx(p0+o.decay);
      h+=`<line x1="${tx(0)}" x2="${tx(0)}" y1="${ly(0)}" y2="${mid}" stroke="#2b2722" stroke-width="3"/><text x="${tx(0)+5}" y="${mid-6}" font-size="10.5">${T('元の音','dry')}</text>`;
      h+=`<path d="M${x0} ${mid} L${x0} ${ly(-6)} L${x1} ${ly(-60)} L${x1} ${mid} Z" fill="#a5472a" opacity="${.18*dim}"/><path d="M${x0} ${ly(-6)} L${x1} ${ly(-60)}" stroke="#a5472a" stroke-width="2" opacity="${dim}"/>`;
      h+=`<path d="M${tx(0)} ${ly(-3)} L${x0} ${ly(-3)}" stroke="#2c4a6e" stroke-width="1.5" marker-end=""/><text x="${x0+6}" y="${ly(-3)+4}" font-size="10.5" fill="#2c4a6e">Pre-delay ${o.pre} ms</text>`;
      h+=`<line x1="${x1}" x2="${x1}" y1="${top}" y2="${mid}" stroke="#a5472a" stroke-dasharray="4 3"/><text x="${x1+4}" y="${top+12}" font-size="10.5" fill="#a5472a">Decay ${o.decay.toFixed(1)} s（−60 dB）</text>`;
      h+=`<text x="${X0+4}" y="14" font-size="10.5" fill="#776d60">${T('響きの形：Pre-delay（青）のあと、Decay の時間で −60 dB まで減る。縦線は 92 BPM の拍','Reverb shape: after the pre-delay (blue) it falls to −60 dB over the Decay time. Vertical lines: beats at 92 BPM')}</text>`;}
    else{const k=Math.max(1,Math.ceil(span/(o.time/1000)));
      h+=`<line x1="${tx(0)}" x2="${tx(0)}" y1="${ly(0)}" y2="${mid}" stroke="#2b2722" stroke-width="4"/><text x="${tx(0)+5}" y="${ly(0)+12}" font-size="10.5">${T('元の音','dry')}</text>`;
      for(let i=1;i<=k;i++){const t=i*o.time/1000;if(t>span)break;const g=20*Math.log10(Math.pow(o.fb,i-1)+1e-9)-6*Math.max(0,Math.log2(8000/o.hc))*(i-1)*0.3;if(g<-60)break;
        h+=`<line x1="${tx(t)}" x2="${tx(t)}" y1="${ly(g)}" y2="${mid}" stroke="#a5472a" stroke-width="4" opacity="${dim*Math.max(.25,1-(i-1)*0.12)}"/>`;}
      h+=`<text x="${X0+4}" y="14" font-size="10.5" fill="#776d60">${T('やまびこの並び：Time の間隔で返り、Feedback で回数が決まる。縦線は 92 BPM の拍（太線＝小節）','Echo taps: spaced by Time; Feedback sets how many. Vertical lines: beats at 92 BPM (bold = bar)')}</text>`;}
    // live lane
    const lt=mid+12,lb=H-20,yy=d=>lt+(-Math.max(-60,Math.min(0,d)))/60*(lb-lt);
    h+=`<rect x="${X0}" y="${lt}" width="${X1-X0}" height="${lb-lt}" fill="#f4eee0"/>`;
    if(hist.length>1){const n=hist.length,dx=(X1-X0)/400;let pd='',pw='';hist.forEach((v,i)=>{const x=(X1-(n-1-i)*dx).toFixed(1);pd+=(i?' L':'M')+x+' '+yy(v[0]).toFixed(1);pw+=(i?' L':'M')+x+' '+yy(v[1]).toFixed(1);});
      h+=`<path d="${pd}" fill="none" stroke="#9c9282" stroke-width="1.4"/><path d="${pw}" fill="none" stroke="#a5472a" stroke-width="1.8"/>`;}
    h+=`<text x="${X0+4}" y="${lt+12}" font-size="10" fill="#776d60">${T('灰＝元の音　赤＝響き（リターン）','grey = dry track, red = return')}</text>`;
    svg.innerHTML=h;}
  // ---------- readout ----------
  function now(){const o=fx(),sv=KD.send.get();let t='';
    t=`${TRACK[S.target][L==='en'?1:0]} → Send <b>${sdB(sv)}</b>　`;
    if(DEV==='rev')t+=`Pre-delay <b>${o.pre} ms</b> / Decay <b>${o.decay.toFixed(1)} s</b> / ${T('響きの帯域','return band')} <b>${fHz(o.lc)}〜${fHz(o.hc)}</b>`;
    else{t+=`Time <b>${KD.time.fmt(o.time)}</b> / Feedback <b>${Math.round(o.fb*100)}%</b>（${T('はっきり聴こえるのは約','about')} ${Math.max(1,Math.round(1+Math.log(0.1)/Math.log(Math.max(0.05,o.fb))))} ${T('回','repeats')}）/ ${fHz(o.lc)}〜${fHz(o.hc)}`;}
    if(sv<=-59.5)t+=`<br>${T('Send が −∞ なので、まだ響きは付いていません。','Send is at −∞, so no effect yet.')}`;
    if(E.byp[DEV])t+=`<br>${T('<b>Bypass 中</b>：響きを止めた元の音です。','<b>Bypassed</b>: the dry sound.')}`;
    if(E.solo)t+=`<br>${T('<b>Solo 中</b>：このトラックと響きだけを聴いています。','<b>Solo</b>: this track and its effect only.')}`;
    $('#f-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  function changed(){E.setFx(S.fx,S.sends);knobs();if(!E.playing)draw();now();}
  let fr=0;function loop(){fr++;hist.push([E.meter(S.target).rms,E.fxMeter(DEV)]);if(hist.length>400)hist.shift();draw();if(fr%8===0)now();raf=requestAnimationFrame(loop);}
  E.onState=p=>{$('#f-play').textContent=p?T('■ 停止','■ Stop'):T('▶ 再生','▶ Play');$('#f-hint').style.display=p?'none':'';cancelAnimationFrame(raf);if(p)loop();else{draw();now();}};
  $('#f-play').addEventListener('click',()=>E.toggle());
  $('#f-byp').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);E.setBypass(v,DEV);draw();now();});
  $('#f-solo').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);E.setSolo(v);now();});
  $('#f-trk').addEventListener('change',e=>{S.target=e.target.value;E.setTarget(S.target);hist.length=0;knobs();draw();now();});
  $('#f-reset').addEventListener('click',()=>step&&apply(step));
  addEventListener('resize',()=>draw());
  function apply(st){step=st;const s=st.state||{};S.hot=st.hot||[];
    S.fx=JSON.parse(JSON.stringify({rev:{...E.fx.rev},dly:{...E.fx.dly}}));for(const k of ['rev','dly'])Object.assign(S.fx[k],(s.fx||{})[k]||{});
    S.sends=JSON.parse(JSON.stringify(s.sends||{}));
    if(s.tracks)E.setAll(s.tracks);if(s.strips)E.setAllStrip(s.strips);
    const tg=s.target||S.target;if(tg!==S.target){S.target=tg;hist.length=0;}$('#f-trk').value=tg;E.setTarget(tg);
    if(E.byp[DEV])E.setBypass(false,DEV);$('#f-byp').setAttribute('aria-pressed','false');
    if(s.solo!=null){$('#f-solo').setAttribute('aria-pressed',!!s.solo);E.setSolo(!!s.solo);}
    changed();draw();}
  self.__eng={E,S,changed};
  return {apply,toggle:()=>E.toggle(),engine:E};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.send={mount};
})();
