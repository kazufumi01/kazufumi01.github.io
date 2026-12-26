// Study Note — send / return panel (reverb, delay). Display on top: the effect's shape in time (decay envelope or echo taps)
// over a 92 BPM beat grid, and below it a live history (grey = the dry track, red = the effect return). Knobs below.
(function(){
const BPM=92,Q=60000/BPM;
const NOTES=[['1/16',Q/4],['1/8',Q/2],['1/8.',Q*0.75],['1/4',Q],['1/4.',Q*1.5],['1/2',Q*2]];
const TRACK={lead:['リード','Lead'],keys:['キーボード','Keys'],drums:['ドラム','Drums'],hats:['ハット','Hats'],bass:['ベース','Bass']};
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const sdB=v=>v<=-59.9?'−∞':(v>0?'+':v<0?'−':'±')+Math.abs(Math.round(v*10)/10)+' dB';
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja,DEVS=C.fx==='both'?['dly','rev']:[C.fx||'rev'],DEV=DEVS[0];
  const E=SNEQ.create({target:C.target||'lead'});
  {const its=SN_COURSE[C.course||'basic'].items,ix=its.findIndex(x=>x.slug===C.slug);E.setMix(C.mix||SN_CHAIN.mix((C.course||'basic')==='basic'?ix:10));}
  let S={target:E.target,fx:JSON.parse(JSON.stringify(E.fx)),sends:{},hot:[]},step=null,raf=0;const hist=[];
  const send=()=>{const s=S.sends[S.target]||(S.sends[S.target]={});return s;};
  root.innerHTML=`
  <div class="sn-bar"><h2>${DEVS.length>1?T('ディレイ＋リバーブ（センド）','Delay + reverb (sends)'):DEV==='rev'?T('リバーブ（センド）','Reverb (send)'):T('ディレイ（センド）','Delay (send)')}</h2>
    <button class="sn-btn pri" id="f-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="f-byp" type="button" aria-pressed="false" title="${T('リターンを止めて、かける前と比べる','Mute the return to compare')}">Bypass</button>
    <button class="sn-btn sn-tog solo" id="f-solo" type="button" aria-pressed="false" title="${T('このトラック＋エフェクトだけを聴く','This track and its effect alone')}">Solo</button>
    <select id="f-trk" aria-label="${T('センドするトラック','Track to send')}">${(C.targets||Object.keys(TRACK)).map(k=>`<option value="${k}">${TRACK[k][L==='en'?1:0]}</option>`).join('')}</select>
    <span class="sn-sp"></span>
    <button class="sn-btn" id="f-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-hint" id="f-hint">${T('▶ 再生（スペースキー）で、下の段に元の音（灰）と響き（赤）が流れます。','Press ▶ Play (space): the lower lane shows the dry track (grey) and the effect (red).')}</div>
  <div class="sn-disp mx"><svg id="f-g" aria-label="${T('エフェクトの形','Effect shape')}"></svg></div>
  <div class="sn-strip">
    ${DEVS.map(d=>`<div class="sn-grp"><small>${d==='rev'?'Reverb':'Delay'}</small><div class="sn-knobs" id="f-k-${d}"></div></div>`).join('')}
    <div class="sn-now" id="f-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#f-g');
  const KD={
    send:{lab:'Send',min:-60,max:0,fmt:sdB},
    toRev:{lab:'→ Reverb',min:-60,max:0,get:o=>o.toRev==null?-60:o.toRev,set:(o,v)=>o.toRev=v<=-59.5?-60:Math.round(v),fmt:sdB},
    damp:{lab:'Damping',min:1000,max:16000,log:1,get:o=>o.damp,set:(o,v)=>o.damp=Math.round(v/100)*100,fmt:fHz},
    ms:{lab:'Time',min:20,max:1500,log:1,get:o=>o.time,set:(o,v)=>o.time=Math.round(v),fmt:v=>{const n=NOTES.find(n=>Math.abs(n[1]-v)<4);return Math.round(v)+' ms'+(n?' = '+n[0]:'');}},
    pre:{lab:'Pre-delay',min:0,max:120,get:o=>o.pre,set:(o,v)=>o.pre=Math.round(v),fmt:v=>v+' ms'},
    decay:{lab:'Decay',min:0.3,max:6,log:1,get:o=>o.decay,set:(o,v)=>o.decay=Math.round(v*10)/10,fmt:v=>v.toFixed(1)+' s'},
    time:{lab:'Time',steps:NOTES.map(n=>n[1]),get:o=>o.time,set:(o,v)=>o.time=v,fmt:v=>{const n=NOTES.find(n=>Math.abs(n[1]-v)<1);return (n?n[0]+' · ':'')+Math.round(v)+' ms';}},
    fb:{lab:'Feedback',min:0,max:0.9,get:o=>o.fb,set:(o,v)=>o.fb=Math.round(v*100)/100,fmt:v=>Math.round(v*100)+'%'},
    lc:{lab:'Low cut',min:20,max:1000,log:1,get:o=>o.lc,set:(o,v)=>o.lc=Math.round(v/10)*10||20,fmt:fHz},
    hc:{lab:'High cut',min:1000,max:20000,log:1,get:o=>o.hc,set:(o,v)=>o.hc=Math.round(v/100)*100,fmt:fHz}};
  const IDS={rev:C.revKnobs||['pre','decay','lc','hc'],dly:C.dlyKnobs||['time','fb','lc','hc']};
  const sp=id=>{const [d,k]=id.split(':');return {d,k};};
  const get=id=>{const {d,k}=sp(id);if(k==='send'){const v=send()[d];return v==null?-60:v;}return KD[k].get(S.fx[d]);};
  const set=(id,v)=>{const {d,k}=sp(id);if(k==='send'){send()[d]=v<=-59.5?-60:Math.round(v);return;}KD[k].set(S.fx[d],v);};
  const norm=(d,v)=>d.steps?Math.max(0,d.steps.findIndex(s=>Math.abs(s-v)<1))/(d.steps.length-1):d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.steps?d.steps[Math.round(r*(d.steps.length-1))]:d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){if(self.SN_KNOB)return SN_KNOB(r);const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  const kd_=id=>KD[sp(id).k];
  const hotq=id=>S.hot.includes(id)||(DEVS.length===1&&S.hot.includes(sp(id).k));
  const kn=id=>{const d=kd_(id),v=get(id);return `<div class="sn-knob ${hotq(id)?'hot':''}" data-k="${id}">${knobSVG(norm(d,v))}<label>${d.lab}</label><span class="val">${d.fmt(v)}</span></div>`;};
  function knobs(){for(const d of DEVS)$('#f-k-'+d).innerHTML=[d+':send'].concat(IDS[d].map(k=>d+':'+k)).map(kn).join('');
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const k=el.parentNode.dataset.k;el.setAttribute('aria-label',kd_(k).lab);el.setAttribute('aria-valuetext',el.parentNode.querySelector('.val').textContent);});}
  let kd=null;
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k;kd={id,y:e.clientY,r:norm(kd_(id),get(id))};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;set(kd.id,denorm(kd_(kd.id),kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180)));changed();});
  addEventListener('pointerup',()=>{if(kd){kd=null;changed();}});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const id=k.parentNode.dataset.k,d=kd_(id);set(id,denorm(d,norm(d,get(id))-Math.sign(e.deltaY)*(d.steps?1/(d.steps.length-1):0.01)));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=kd_(id);
    set(id,denorm(d,norm(d,get(id))+s*(d.steps?1/(d.steps.length-1):0.01)));changed();root.querySelector(`[data-k="${id}"] svg`).focus();});
  root.addEventListener('dblclick',e=>{const k=e.target.closest('.sn-knob svg');if(!k||!step)return;const id=k.parentNode.dataset.k,s=step.state||{};
    const {d,k:p}=sp(id);if(p==='send'){const v=((s.sends||{})[S.target]||{})[d];set(id,v==null?-60:v);}else{const src={...E.fx[d],...((s.fx||{})[d]||{})};set(id,KD[p].get(src));}changed();});
  // ---------- display ----------
  let W=800,H=320;const X0=40;let LOC={};function locate(m){const r=LOC[m.k];return r?{svg,W,x:r[0],y:r[1],w:r[2],h:r[3]}:null;}
  function draw(){W=Math.max(300,svg.clientWidth||800);H=Math.max(200,svg.clientHeight||320);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const top=22,mid=Math.round(H*0.6),X1=W-12,rv=S.fx.rev,dy=S.fx.dly,hasR=DEVS.includes('rev'),hasD=DEVS.includes('dly');
    const span=Math.max(2.6,hasR?(rv.pre/1000+rv.decay)*1.15:0,hasD?dy.time/1000*5.5:0),tx=t=>X0+t/span*(X1-X0),ly=d=>top+(-Math.max(-60,Math.min(0,d)))/60*(mid-top);
    let h='';LOC={upper:[X0,top,X1-X0,mid-top],beats:[X0,H-16,X1-X0,16],dry:[tx(0)-6,ly(0),12,mid-ly(0)]};
    for(let b=0;b*Q/1000<=span;b++){const x=tx(b*Q/1000);h+=`<line x1="${x}" x2="${x}" y1="${top}" y2="${H-16}" stroke="${b%4?'#efe7d6':'#d2c6af'}"/>`+(b<=16?`<text x="${x+2}" y="${H-4}" font-size="9.5" fill="#776d60" font-family="IBM Plex Mono,monospace">${b%4?'♩'+(b%4+1):'|'+(b/4+1)}</text>`:'');}
    for(const d of [0,-20,-40,-60])h+=`<line x1="${X0}" x2="${X1}" y1="${ly(d)}" y2="${ly(d)}" stroke="#efe7d6"/><text x="4" y="${ly(d)+3}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${d}</text>`;
    h+=`<line x1="${tx(0)}" x2="${tx(0)}" y1="${ly(0)}" y2="${mid}" stroke="#2b2722" stroke-width="4"/><text x="${tx(0)+6}" y="${mid-6}" font-size="10.5">${T('元の音','dry')}</text>`;
    if(hasR){const dim=E.byp.rev?.35:1;
      // reverb fed by the track, and (if set) by the delay echoes
      const env=(t0,lv)=>{const x0=tx(t0+rv.pre/1000),x1=tx(t0+rv.pre/1000+rv.decay);return `<path d="M${x0} ${mid} L${x0} ${ly(lv-6)} L${x1} ${ly(lv-66)} L${x1} ${mid} Z" fill="#a5472a" opacity="${.16*dim}"/><path d="M${x0} ${ly(lv-6)} L${x1} ${ly(lv-66)}" stroke="#a5472a" stroke-width="2" opacity="${dim}"/>`;};
      h+=env(0,0);
      const x0=tx(rv.pre/1000),x1=tx(rv.pre/1000+rv.decay);LOC.tail=[x0,ly(-6),x1-x0,mid-ly(-6)];LOC.slope=[x0,ly(-6),x1-x0,ly(-60)-ly(-6)];LOC.end=[x1-8,ly(-66+6),16,mid-ly(-60)+12];LOC.pre=[tx(0),ly(-3)-8,Math.max(8,x0-tx(0)),16];LOC.decay=[x1-6,top,12,mid-top];
      h+=`<path d="M${tx(0)} ${ly(-3)} L${x0} ${ly(-3)}" stroke="#2c4a6e" stroke-width="1.5"/><text x="${x0+6}" y="${ly(-3)+4}" font-size="10.5" fill="#2c4a6e">Pre-delay ${rv.pre} ms</text>`;
      h+=`<line x1="${x1}" x2="${x1}" y1="${top}" y2="${mid}" stroke="#a5472a" stroke-dasharray="4 3"/><text x="${x1+4}" y="${top+12}" font-size="10.5" fill="#a5472a">Decay ${rv.decay.toFixed(1)} s</text>`;
      if(S.hot.includes('pre'))h+=preZoom(rv.pre,top,mid,X1);}
    if(hasD){const dim=E.byp.dly?.35:1,k=Math.ceil(span/(dy.time/1000));LOC.echo=[tx(dy.time/1000)-6,ly(-6),Math.min(X1,tx(Math.min(span,k*dy.time/1000)))-tx(dy.time/1000)+12,mid-ly(-6)];LOC.echo1=[tx(dy.time/1000)-8,ly(-6),16,mid-ly(-6)];
      for(let i=1;i<=k;i++){const t=i*dy.time/1000;if(t>span)break;const g=20*Math.log10(Math.pow(dy.fb,i-1)+1e-9)-6*Math.max(0,Math.log2(8000/dy.hc))*(i-1)*0.3;if(g<-60)break;
        h+=`<line x1="${tx(t)}" x2="${tx(t)}" y1="${ly(g)}" y2="${mid}" stroke="${hasR?'#2c4a6e':'#a5472a'}" stroke-width="4" opacity="${dim*Math.max(.25,1-(i-1)*0.12)}"/>`;}}
    h+=`<text x="${X0+4}" y="14" font-size="10.5" fill="#776d60">${hasR&&hasD?T('青＝ディレイの返り、赤＝リバーブの響き。縦線は 92 BPM の拍（太線＝小節）','Blue = delay echoes, red = reverb. Vertical lines: beats at 92 BPM (bold = bar)'):hasR?T('響きの形：Pre-delay（青）のあと、Decay の時間で −60 dB まで減る。縦線は 92 BPM の拍','Reverb shape: after the pre-delay (blue) it falls to −60 dB over the Decay time. Vertical lines: beats at 92 BPM'):T('やまびこの並び：Time の間隔で返り、Feedback で回数が決まる。縦線は 92 BPM の拍（太線＝小節）','Echo taps: spaced by Time; Feedback sets how many. Vertical lines: beats at 92 BPM (bold = bar)')}</text>`;
    const lt=mid+12,lb=H-20,yy=d=>lt+(-Math.max(-60,Math.min(0,d)))/60*(lb-lt);
    LOC.lower=[X0,lt,X1-X0,lb-lt];h+=`<rect x="${X0}" y="${lt}" width="${X1-X0}" height="${lb-lt}" fill="#ffffff"/>`;
    if(hist.length>1){const n=hist.length,dx=(X1-X0)/400;const path=j=>hist.map((v,i)=>(i?' L':'M')+(X1-(n-1-i)*dx).toFixed(1)+' '+yy(v[j]).toFixed(1)).join('');
      h+=`<path d="${path(0)}" fill="none" stroke="#9c9282" stroke-width="1.4"/><path d="${path(1)}" fill="none" stroke="#a5472a" stroke-width="1.8"/>`;}
    h+=`<text x="${X0+4}" y="${lt+12}" font-size="10" fill="#776d60">${T('灰＝元の音　赤＝響き（リターン）','grey = dry track, red = return')}</text>`;
    svg.innerHTML=h;}

  // Pre-delay close-up: the first beat at 92 BPM, with note-value ticks. ① = end of the blue gap, ② = the ticks.
  function preZoom(pre,top,mid,X1){const ix0=X0+(X1-X0)*0.42,ix1=X1-6,iy0=top+22,iy1=mid-8,span=Q/4*1.06,zx=ms=>ix0+14+ms/span*(ix1-ix0-24),by=(iy0+iy1)/2;
    const TK=[[Q/16,T('1/64（41 ms）','1/64 (41 ms)')],[Q/8,T('1/32（82 ms）','1/32 (82 ms)')],[Q/4,T('1/16（163 ms）','1/16 (163 ms)')]];
    let h=`<rect x="${ix0}" y="${iy0-16}" width="${ix1-ix0}" height="${iy1-iy0+34}" rx="6" fill="#ffffff" stroke="#2c4a6e" stroke-width="1.5"/>`;
    h+=`<text x="${ix0+8}" y="${iy0-3}" font-size="11" font-weight="700" fill="#2c4a6e">${T('拡大：元の音から 16分音符1つ分（92 BPM）','Close-up: one 16th note after the dry hit (92 BPM)')}</text>`;
    let hit=null;for(const [t] of TK)if(Math.abs(pre-t)<=4)hit=t;
    for(const [t,lab] of TK){const x=zx(t),on=hit===t;h+=`<line x1="${x}" x2="${x}" y1="${iy0+6}" y2="${iy1}" stroke="${on?'#3c7a3c':'#c9bda6'}" stroke-width="${on?3:1}" stroke-dasharray="${on?'':'3 3'}"/><text x="${x}" y="${iy1+14}" font-size="10.5" text-anchor="${t===Q/4?'end':'middle'}" font-family="IBM Plex Mono,monospace" fill="${on?'#3c7a3c':'#776d60'}" font-weight="${on?700:400}">${lab}</text>`;}
    h+=`<line x1="${zx(0)}" x2="${zx(0)}" y1="${iy0+6}" y2="${iy1}" stroke="#2b2722" stroke-width="4"/><text x="${zx(0)+5}" y="${iy0+16}" font-size="10">${T('元の音','dry')}</text>`;
    if(pre>0){h+=`<rect x="${zx(0)+2}" y="${by-7}" width="${Math.max(0,zx(pre)-zx(0)-2)}" height="14" fill="#2c4a6e" opacity=".85"/>`;}
    h+=`<path d="M${zx(pre)} ${iy0+10} L${zx(pre)} ${iy1} L${Math.min(ix1-4,zx(pre)+120)} ${iy1} Z" fill="#a5472a" opacity=".18"/><line x1="${zx(pre)}" x2="${zx(pre)}" y1="${iy0+10}" y2="${iy1}" stroke="#a5472a" stroke-width="2"/>`;
    const c=(x,y,n)=>`<circle cx="${x}" cy="${y}" r="10" fill="#f2c94c" stroke="#2b2722" stroke-width="1.5"/><text x="${x}" y="${y+4}" font-size="12" text-anchor="middle" fill="#2b2722" font-weight="700" font-family="IBM Plex Mono,monospace">${n}</text>`;
    h+=c(zx(pre)+10,by-14,'1')+c(ix0+8,iy1+10,'2');
    h+=`<text x="${ix1-6}" y="${by-12}" font-size="11" text-anchor="end" font-weight="700" fill="${hit?'#3c7a3c':'#776d60'}">${hit?T('✓ ①が ②の '+TK.find(k=>k[0]===hit)[1].split(/[（ ]/)[0]+' に一致','✓ ① lands on ② '+TK.find(k=>k[0]===hit)[1].split(/[（ ]/)[0]):T('①の右端を ②の線に合わせる','Line ① up with a ② tick')}</text>`;
    return h;}
  // ---------- readout ----------
  function now(){const rv=S.fx.rev,dy=S.fx.dly;let t=`${TRACK[S.target][L==='en'?1:0]}`,none=true;
    for(const d of DEVS){const sv=get(d+':send');if(sv>-59.5)none=false;t+=`　${d==='rev'?'Reverb':'Delay'} Send <b>${sdB(sv)}</b>`;}
    if(DEVS.includes('dly'))t+=`<br>Delay：Time <b>${KD.ms.fmt(dy.time)}</b> / Feedback <b>${Math.round(dy.fb*100)}%</b>（${T('はっきり聴こえるのは約','about')} ${dy.fb<0.05?1:Math.max(1,Math.round(1+Math.log(0.1)/Math.log(dy.fb)))} ${T('回','repeats')}）/ ${fHz(dy.lc)}〜${fHz(dy.hc)}${dy.toRev>-59.5?` / → Reverb <b>${sdB(dy.toRev)}</b>`:''}`;
    if(DEVS.includes('rev'))t+=`<br>Reverb：Pre-delay <b>${rv.pre} ms</b> / Decay <b>${rv.decay.toFixed(1)} s</b> / ${fHz(rv.lc)}〜${fHz(rv.hc)}${IDS.rev.includes('damp')?` / Damping <b>${fHz(rv.damp)}</b>`:''}`;
    if(none)t+=`<br>${T('Send が −∞ なので、まだ響きは付いていません。','Send is at −∞, so no effect yet.')}`;
    if(DEVS.some(d=>E.byp[d]))t+=`<br>${T('<b>Bypass 中</b>：響きを止めた元の音です。','<b>Bypassed</b>: the dry sound.')}`;
    if(E.solo)t+=`<br>${T('<b>Solo 中</b>：このトラックと響きだけを聴いています。','<b>Solo</b>: this track and its effect only.')}`;
    $('#f-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  function changed(){E.setFx(S.fx,S.sends);knobs();if(!E.playing)draw();now();}
  let fr=0;function loop(){fr++;hist.push([E.meter(S.target).rms,10*Math.log10(DEVS.reduce((a,d)=>a+Math.pow(10,E.fxMeter(d)/10),0)+1e-12)]);if(hist.length>400)hist.shift();draw();if(fr%8===0)now();raf=requestAnimationFrame(loop);}
  E.onState=p=>{$('#f-play').textContent=p?T('■ 停止','■ Stop'):T('▶ 再生','▶ Play');$('#f-hint').style.visibility=p?'hidden':'';cancelAnimationFrame(raf);if(p)loop();else{draw();now();}};
  $('#f-play').addEventListener('click',()=>E.toggle());
  $('#f-byp').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);DEVS.forEach(d=>E.setBypass(v,d));draw();now();});
  $('#f-solo').addEventListener('click',e=>{const v=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',v);E.setSolo(v);now();});
  $('#f-trk').addEventListener('change',e=>{S.target=e.target.value;E.setTarget(S.target);hist.length=0;knobs();draw();now();});
  $('#f-reset').addEventListener('click',()=>step&&apply(step));
  addEventListener('resize',()=>draw());
  function apply(st){step=st;const s=st.state||{};S.hot=st.hot||[];
    S.fx=JSON.parse(JSON.stringify({rev:{...E.fx.rev},dly:{...E.fx.dly}}));for(const k of ['rev','dly'])Object.assign(S.fx[k],(s.fx||{})[k]||{});
    S.sends=JSON.parse(JSON.stringify(s.sends||{}));
    if(s.tracks)E.setAll(s.tracks);if(s.strips)E.setAllStrip(s.strips);
    const tg=s.target||S.target;if(tg!==S.target){S.target=tg;hist.length=0;}$('#f-trk').value=tg;E.setTarget(tg);
    DEVS.forEach(d=>{if(E.byp[d])E.setBypass(false,d);});$('#f-byp').setAttribute('aria-pressed','false');
    if(s.solo!=null){$('#f-solo').setAttribute('aria-pressed',!!s.solo);E.setSolo(!!s.solo);}
    changed();draw();}
  self.__eng={E,S,changed};
  return {read:()=>{const o={};for(const d of DEVS)for(const k of ['send','toRev','damp','ms','pre','decay','time','fb','lc','hc']){try{const v=get(d+':'+k);if(v!=null&&!isNaN(v))o[d+':'+k]=v;}catch(e){}}return o;},apply,toggle:()=>E.toggle(),engine:E,locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.send={mount};
})();
