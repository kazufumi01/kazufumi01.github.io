// Study Note — mixer panel (tidy tracks, gain, balance). Display on top (meter bridge or stage view), channel strips below.
// Uses the same SNEQ engine as the EQ / strip panels: trim (Gain) -> ... -> fader -> pan -> mute/solo -> bus / mix.
(function(){
// measured level of each stem as built (whole loop): [RMS, peak] dBFS — used to show levels while stopped
const NAT={drums:[-19.4,-5.2],hats:[-26.6,-8],bass:[-16.2,-6],keys:[-18.2,-6.9],lead:[-19.1,-6]};
const NM={drums:['ドラム','Drums'],hats:['ハット','Hats'],bass:['ベース','Bass'],keys:['キー','Keys'],lead:['リード','Lead'],drbus:['DRUMS','DRUMS'],inbus:['INST','INST']};
const COL=['#b7ab97','#a5472a','#2c4a6e','#5d7a4a','#b8922c'];
const RAW=['keys','drums','lead','hats','bass'],GOOD=['drums','hats','bass','keys','lead'],ROUTE={drums:'drbus',hats:'drbus',bass:'inbus',keys:'inbus'};
const FP=[[0,-60],[0.25,-30],[0.5,-12],[0.75,0],[1,6]]; // fader taper (position -> dB)
const f2d=r=>{r=Math.max(0,Math.min(1,r));for(let i=1;i<FP.length;i++)if(r<=FP[i][0]){const a=FP[i-1],b=FP[i];return a[1]+(r-a[0])/(b[0]-a[0])*(b[1]-a[1]);}return 6;};
const d2f=d=>{d=Math.max(-60,Math.min(6,d));for(let i=1;i<FP.length;i++)if(d<=FP[i][1]){const a=FP[i-1],b=FP[i];return a[0]+(d-a[1])/(b[1]-a[1])*(b[0]-a[0]);}return 1;};
const sdB=v=>v<=-59.9?'−∞':(v>0?'+':v<0?'−':'')+Math.abs(Math.round(v*10)/10).toFixed(1).replace(/\.0$/,'')+' dB';
const pfmt=v=>Math.abs(v)<0.025?'C':(v<0?'L':'R')+Math.round(Math.abs(v)*100);
const p10=v=>Math.pow(10,v/10),l10=v=>10*Math.log10(v+1e-12);
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja,nm=n=>NM[n][L==='en'?1:0];
  const E=SNEQ.create({target:'lead',raw:C.raw||{}});const NAMES=SNEQ.NAMES;
  const CTL=C.controls||['fader','pan','ms'];const view=C.view||'stage';
  let M=null,step=null,raf=0,before=false;const live={};
  root.innerHTML=`
  <div class="sn-bar"><h2>${C.panelTitle||T('ミキサー','Mixer')}</h2>
    <button class="sn-btn pri" id="m-play" type="button">▶ ${T('再生','Play')}</button>
    ${C.before?`<button class="sn-btn sn-tog byp" id="m-byp" type="button" aria-pressed="false">${C.before[L==='en'?1:0]}</button>`:''}
    <span class="sn-sp"></span>
    <button class="sn-btn" id="m-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp mx"><svg id="m-g" aria-label="${T('レベル表示','Level display')}"></svg><div class="sn-hint" id="m-hint">${T('▶ 再生（スペースキー）で、実際のレベルが動きます。止めている間は目安の位置です。','Press ▶ Play (space) to see live levels. While stopped, the display shows estimates.')}</div></div>
  <div class="sn-mix" id="m-ch"></div>
  <div class="sn-strip"><div class="sn-now" id="m-now"></div></div>`;
  const $=s=>root.querySelector(s),svg=$('#m-g');
  // ---------- levels ----------
  const trimOf=n=>before&&C.before&&C.beforeKind==='gain'?0:(M.trim[n]||0);
  const est=n=>{const v=M.vol[n]==null?0:M.vol[n];if(v<=-60||M.mute[n])return [-90,-90];const o=(C.raw&&C.raw[n]||0)+trimOf(n)+v;return [NAT[n][0]+o,NAT[n][1]+o];};
  const busOn=()=>Object.keys(M.route).some(k=>M.route[k]);
  const estMaster=()=>{let p=0,pk=0;for(const n of NAMES){const e=est(n);if(e[0]<-80)continue;if(M.solos.length&&!M.solos.includes(n))continue;p+=p10(e[0]);pk+=Math.pow(10,e[1]/10);}
    return [l10(p)-1.9,l10(pk)-1.9];};
  const lev=n=>{if(!E.playing){const e=n==='master'?estMaster():est(n);return {rms:e[0],peak:e[1],hold:e[1],est:true};}return live[n]||{rms:-90,peak:-90,hold:-90};};
  function sample(){const t=performance.now();for(const n of NAMES.concat(['master'])){const m=E.meter(n),o=live[n]||(live[n]={rms:-90,peak:-90,hold:-90,ht:0,pw:0});
    o.pw=o.pw*0.95+p10(m.rms)*0.05;o.rms=l10(o.pw);o.peak=Math.max(m.peak,o.peak-1.2);if(m.peak>=o.hold||t-o.ht>1500){o.hold=m.peak;o.ht=t;}}}
  // ---------- display ----------
  let W=800,H=320;
  const order=()=>before&&C.beforeKind==='tidy'?RAW:M.order;
  const label=n=>{if(before&&C.beforeKind==='tidy'||!M.named)return 'Audio '+(RAW.indexOf(n)+1);return nm(n);};
  const color=n=>before&&C.beforeKind==='tidy'?COL[0]:COL[M.color[n]||0];
  function bridge(){let h='';const top=16,bot=H-44,X1=W-86,yy=d=>top+(6-Math.max(-60,Math.min(6,d)))/66*(bot-top);
    for(const d of [6,0,-6,-12,-18,-24,-36,-48,-60])h+=`<line x1="34" x2="${W-8}" y1="${yy(d)}" y2="${yy(d)}" stroke="${d===0?'#a5472a':'#efe7d6'}" ${d===0?'stroke-dasharray="4 3"':''}/><text x="4" y="${yy(d)+3}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${d>0?'+'+d:d}</text>`;
    if(C.zone){h+=`<rect x="34" y="${yy(C.zone[1])}" width="${X1-34}" height="${yy(C.zone[0])-yy(C.zone[1])}" fill="#5d7a4a" opacity=".12"/><text x="${X1-4}" y="${yy(C.zone[1])-3}" font-size="10.5" fill="#5d7a4a" text-anchor="end">${C.zone[2][L==='en'?1:0]}</text>`;}
    const ord=order(),cw=(X1-40)/ord.length;LOC.bars=[40,top-14,X1-40,bot-top+46];
    if(C.zone)LOC.zone=[34,yy(C.zone[1]),X1-34,yy(C.zone[0])-yy(C.zone[1])];
    const bar=(x,w,n,lab,col)=>{const v=lev(n);let s='';LOC['m:'+n]=[x-4,top-14,w+8,bot-top+46];if(v.peak>-60)LOC['pk:'+n]=[x-7,yy(v.hold)-7,w+14,14];
      s+=`<rect x="${x}" y="${top}" width="${w}" height="${bot-top}" fill="#ece4d3"/>`;
      if(v.rms>-60)s+=`<rect x="${x}" y="${yy(v.rms)}" width="${w}" height="${bot-yy(v.rms)}" fill="${col}" opacity="${v.est?.35:.8}"/>`;
      if(v.peak>-60)s+=`<line x1="${x-3}" x2="${x+w+3}" y1="${yy(v.hold)}" y2="${yy(v.hold)}" stroke="${v.hold>0?'#a5472a':'#2b2722'}" stroke-width="2" ${v.est?'stroke-dasharray="3 2"':''}/>`;
      s+=`<text x="${x+w/2}" y="${bot+14}" font-size="11" text-anchor="middle" fill="#2b2722" font-weight="700">${lab}</text>`;
      s+=`<text x="${x+w/2}" y="${bot+28}" font-size="${cw<70?9:10}" text-anchor="middle" fill="${v.hold>0?'#a5472a':'#776d60'}" font-family="IBM Plex Mono,monospace">${v.peak>-60?(cw<70?'':'Pk ')+(v.hold>0?'+':'')+v.hold.toFixed(1):'—'}</text>`;
      if(v.hold>0)s+=`<text x="${x+w/2}" y="${top-3}" font-size="10" text-anchor="middle" fill="#a5472a" font-weight="700">CLIP</text>`;return s;};
    ord.forEach((n,i)=>{const w=Math.min(40,cw*0.45);h+=bar(40+i*cw+(cw-w)/2,w,n,label(n),color(n)==COL[0]?'#2c4a6e':color(n));});
    h+=bar(X1+22,40,'master','MASTER','#2b2722');
    h+=`<text x="40" y="11" font-size="10.5" fill="#776d60">${T('帯＝平均（RMS）　横線＝ピーク','bar = average (RMS), line = peak')}${E.playing?'':T('　（停止中は目安）','  (estimates while stopped)')}</text>`;
    return h;}
  function stage(){let h='';const top=22,bot=H-26,X0=40,X1=W-96,yy=d=>top+(-6-Math.max(-42,Math.min(-6,d)))/36*(bot-top),xx=p=>X0+(p+1)/2*(X1-X0);
    for(const d of [-6,-12,-18,-24,-30,-36,-42])h+=`<line x1="${X0}" x2="${X1}" y1="${yy(d)}" y2="${yy(d)}" stroke="#efe7d6"/><text x="4" y="${yy(d)+3}" font-size="10" fill="#776d60" font-family="IBM Plex Mono,monospace">${d}</text>`;
    for(const p of [-1,-0.5,0,0.5,1])h+=`<line x1="${xx(p)}" x2="${xx(p)}" y1="${top}" y2="${bot}" stroke="${p?'#efe7d6':'#d2c6af'}"/><text x="${xx(p)}" y="${bot+14}" font-size="10" fill="#776d60" text-anchor="middle" font-family="IBM Plex Mono,monospace">${p?pfmt(p):'C'}</text>`;
    h+=`<text x="${X0}" y="13" font-size="10.5" fill="#776d60">${T('ステージ図：左右＝パン、上下＝平均レベル（上ほど大きく前に聴こえる）','Stage: left-right = pan, up-down = average level (higher = louder, closer)')}${E.playing?'':T('　停止中は目安','  (estimates while stopped)')}</text>`;
    const pts=NAMES.map(n=>({n,v:lev(n)})).filter(o=>o.v.rms>-60).sort((a,b)=>a.v.rms-b.v.rms);
    LOC.stage=[X0,top,X1-X0,bot-top];LOC.center=[xx(-0.18),top,xx(0.18)-xx(-0.18),bot-top];
    for(const o of pts){const x=xx(M.pan[o.n]||0),y=yy(o.v.rms),r=8+Math.max(0,o.v.rms+42)*0.45;LOC['d:'+o.n]=[x-r,y-r,2*r+6+nm(o.n).length*(L==='en'?7:12),2*r];const c=COL[M.color[o.n]||0]===COL[0]?'#2c4a6e':COL[M.color[o.n]];
      h+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity="${o.v.est?.35:.75}" stroke="#ffffff" stroke-width="2"/><text x="${x+r+4}" y="${y+4}" font-size="11.5" font-weight="700" fill="#2b2722">${nm(o.n)}</text>`;}
    const mv=lev('master'),mx=W-60,yt=d=>top+(6-Math.max(-60,Math.min(6,d)))/66*(bot-top);LOC['m:master']=[mx-24,top-18,64,bot-top+34];if(mv.peak>-60)LOC['pk:master']=[mx-6,yt(mv.hold)-7,34,14];
    h+=`<rect x="${mx}" y="${top}" width="22" height="${bot-top}" fill="#ece4d3"/>`;
    if(mv.rms>-60)h+=`<rect x="${mx}" y="${yt(mv.rms)}" width="22" height="${bot-yt(mv.rms)}" fill="#2b2722" opacity="${mv.est?.35:.8}"/>`;
    if(mv.peak>-60)h+=`<line x1="${mx-3}" x2="${mx+25}" y1="${yt(mv.hold)}" y2="${yt(mv.hold)}" stroke="${mv.hold>0?'#a5472a':'#2b2722'}" stroke-width="2"/>`;
    for(const d of [0,-10,-20])h+=`<text x="${mx-4}" y="${yt(d)+3}" font-size="9.5" fill="${d?'#776d60':'#a5472a'}" text-anchor="end" font-family="IBM Plex Mono,monospace">${d}</text>`;
    h+=`<text x="${mx+11}" y="${bot+14}" font-size="10" text-anchor="middle" font-weight="700">MASTER</text><text x="${mx+11}" y="${top-6}" font-size="10" text-anchor="middle" fill="#776d60" font-family="IBM Plex Mono,monospace">Pk ${mv.peak>-60?mv.hold.toFixed(1):'—'}</text>`;
    return h;}
  let LOC={};function locate(m){const r=LOC[m.k];return r?{svg,W,x:r[0],y:r[1],w:r[2],h:r[3]}:null;}
  function draw(){W=Math.max(300,svg.clientWidth||800);H=Math.max(180,svg.clientHeight||300);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);LOC={};svg.innerHTML=view==='bridge'?bridge():stage();}
  // ---------- channel strips ----------
  const knob=(r)=>{const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=17,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 40 40" tabindex="0" role="slider"><path d="M${20+R*Math.cos(a0)} ${20+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${20+R*Math.cos(a)} ${20+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="2.6" opacity=".7"/><circle class="face" cx="20" cy="20" r="12" fill="#efe8d8" stroke="#c4ad82"/><line x1="20" y1="20" x2="${20+10*Math.cos(a)}" y2="${20+10*Math.sin(a)}" stroke="#2b2722" stroke-width="2.2" stroke-linecap="round"/></svg>`;};
  const KD={gain:{lab:'Gain',min:-24,max:24,get:n=>M.trim[n]||0,set:(n,v)=>M.trim[n]=Math.round(v*2)/2,fmt:sdB},
    pan:{lab:'Pan',min:-1,max:1,get:n=>M.pan[n]||0,set:(n,v)=>M.pan[n]=Math.abs(v)<0.03?0:Math.round(v*100)/100,fmt:pfmt},
    vol:{lab:'Vol',fader:1,get:n=>M.vol[n]==null?0:M.vol[n],set:(n,v)=>M.vol[n]=v<=-59.5?-60:Math.round(v*2)/2,fmt:sdB}};
  const nr=(k,v)=>KD[k].fader?d2f(v):(v-KD[k].min)/(KD[k].max-KD[k].min),dn=(k,r)=>KD[k].fader?f2d(r):KD[k].min+Math.max(0,Math.min(1,r))*(KD[k].max-KD[k].min);
  function chans(){const ord=order(),bus=CTL.includes('route')&&busOn()&&!(before&&C.beforeKind==='tidy');
    const ch=n=>{const isB=n==='drbus'||n==='inbus',hot=k=>M.hot.includes(k)&&(!M.hotOn||M.hotOn.includes(n))?'hot':'';let s=`<div class="sn-ch ${isB?'bus':''} ${M.solos.includes(n)?'sol':''}" data-ch="${n}">`;
      s+=CTL.includes('color')&&!isB?`<button type="button" class="sn-sw ${hot('color')}" data-col="${n}" style="background:${color(n)}" title="${T('クリックで色を変える','Click to change colour')}"></button>`:`<i class="sn-sw" style="background:${isB?'#2b2722':color(n)}"></i>`;
      if(CTL.includes('name')&&!M.named&&!isB&&!before){const v=M.names[n]||'';s+=`<select data-nm="${n}" class="${v?(v===n?'ok':'ng'):''} ${hot('name')}" aria-label="Audio ${RAW.indexOf(n)+1}"><option value="">Audio ${RAW.indexOf(n)+1}</option>${GOOD.map(k=>`<option value="${k}" ${v===k?'selected':''}>${nm(k)}</option>`).join('')}</select>`;}
      else s+=`<b class="sn-chn">${isB?nm(n):label(n)}</b>`;
      if(CTL.includes('gain')&&!isB)s+=kn('gain',n,hot('gain'));
      if(CTL.includes('pan'))s+=kn('pan',n,hot('pan'));
      if(CTL.includes('fader')){const v=KD.vol.get(n);s+=`<div class="sn-fad ${hot('vol')}" data-k="vol" data-n="${n}" tabindex="0" role="slider" aria-label="${nm(n)} Vol" aria-valuetext="${sdB(v)}"><i style="bottom:calc(${(d2f(v)*100).toFixed(1)}% - 7px)"></i><u style="bottom:${(d2f(0)*100).toFixed(1)}%"></u></div><span class="val">${sdB(v)}</span>`;}
      if(CTL.includes('ms'))s+=`<span class="sn-ms"><button type="button" class="sn-btn ${M.mute[n]?'on':''}" data-mute="${n}" aria-pressed="${!!M.mute[n]}">M</button><button type="button" class="sn-btn solo ${M.solos.includes(n)?'on':''} ${hot('solo')}" data-solo="${n}" aria-pressed="${M.solos.includes(n)}">S</button></span>`;
      if(CTL.includes('order')&&!isB&&!before)s+=`<span class="sn-ms ${hot('order')}"><button type="button" class="sn-btn" data-mv="${n}:-1" aria-label="${T('左へ','Move left')}">◀</button><button type="button" class="sn-btn" data-mv="${n}:1" aria-label="${T('右へ','Move right')}">▶</button></span>`;
      if(CTL.includes('route')&&!isB&&!before)s+=`<select data-rt="${n}" class="${hot('route')}" aria-label="Output"><option value="">→ Master</option><option value="drbus" ${M.route[n]==='drbus'?'selected':''}>→ DRUMS</option><option value="inbus" ${M.route[n]==='inbus'?'selected':''}>→ INST</option></select>`;
      return s+'</div>';};
    $('#m-ch').innerHTML=ord.map(ch).join('')+(bus?'<i class="sn-chsep"></i>'+['drbus','inbus'].filter(b=>Object.values(M.route).includes(b)).map(ch).join(''):'');}
  const kn=(k,n,hot)=>{const v=KD[k].get(n);return `<div class="sn-knob sm ${hot}" data-k="${k}" data-n="${n}">${knob(nr(k,v))}<label>${KD[k].lab}</label><span class="val">${KD[k].fmt(v)}</span></div>`;};
  // ---------- input ----------
  let kd=null;
  root.addEventListener('pointerdown',e=>{const el=e.target.closest('[data-k]');if(!el||!el.dataset.n)return;const k=el.dataset.k,n=el.dataset.n;kd={k,n,y:e.clientY,r:nr(k,KD[k].get(n))};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;KD[kd.k].set(kd.n,dn(kd.k,kd.r+(kd.y-e.clientY)/(e.shiftKey?600:(KD[kd.k].fader?120:160))));changed();});
  addEventListener('pointerup',()=>{if(kd){kd=null;changed();}});
  root.addEventListener('wheel',e=>{const el=e.target.closest('[data-k]');if(!el||!el.dataset.n)return;e.preventDefault();const {k,n}=el.dataset;KD[k].set(n,dn(k,nr(k,KD[k].get(n))-Math.sign(e.deltaY)*0.01));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const el=e.target.closest('[data-k]');if(!el||!el.dataset.n)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const {k,n}=el.dataset;
    KD[k].set(n,dn(k,nr(k,KD[k].get(n))+s*0.01));changed();const f=root.querySelector(`[data-k="${k}"][data-n="${n}"]`);(f.querySelector('svg')||f).focus();});
  root.addEventListener('dblclick',e=>{const el=e.target.closest('[data-k]');if(!el||!el.dataset.n||!step)return;const {k,n}=el.dataset,s=step.state||{};
    const src=k==='gain'?(s.trim||{})[n]||0:k==='pan'?(s.pan||{})[n]||0:(s.vol||{})[n]==null?0:s.vol[n];KD[k].set(n,src);changed();});
  root.addEventListener('click',e=>{const t=e.target;let b;
    if(b=t.closest('[data-mute]')){const n=b.dataset.mute;M.mute[n]=!M.mute[n];changed();}
    else if(b=t.closest('[data-solo]')){const n=b.dataset.solo,i=M.solos.indexOf(n);i<0?M.solos.push(n):M.solos.splice(i,1);changed();}
    else if(b=t.closest('[data-mv]')){const [n,d]=b.dataset.mv.split(':'),i=M.order.indexOf(n),j=i+ +d;if(j>=0&&j<M.order.length){[M.order[i],M.order[j]]=[M.order[j],M.order[i]];changed();}}
    else if(b=t.closest('[data-col]')){const n=b.dataset.col;M.color[n]=((M.color[n]||0)+1)%COL.length;changed();}});
  root.addEventListener('change',e=>{const t=e.target;if(t.dataset.nm){M.names[t.dataset.nm]=t.value;changed();}else if(t.dataset.rt){M.route[t.dataset.rt]=t.value||undefined;if(!t.value)delete M.route[t.dataset.rt];changed();}});
  // ---------- readout ----------
  function now(){let t='';
    if(view==='bridge'&&C.zone){const rows=NAMES.map(n=>{const p=est(n)[1];return {n,p,s:p>-4?T('大きすぎ','too hot'):p<-12?T('小さすぎ','too low'):'OK'};});
      t=`${T('ピーク（目安）','Peaks (estimate)')}：`+rows.map(r=>`${nm(r.n)} <b class="${r.s==='OK'?'':'ng'}">${r.p>0?'+':''}${r.p.toFixed(1)}</b>${r.s==='OK'?'':' '+r.s}`).join('　');
      const ok=rows.filter(r=>r.s==='OK').length;t+=`<br>${ok===5?T('<b>5本とも目安の範囲です。</b>フェーダーは 0 dB のまま次へ。','<b>All five are in range.</b> Leave the faders at 0 dB and move on.'):T(`目安の範囲：${ok} / 5 本（ピーク −12〜−4 dBFS）`,`In range: ${ok} / 5 (peaks −12 to −4 dBFS)`)}`;
      if(before)t+=`<br>${T('<b>Bypass 中</b>：Gain を付ける前（録れたままの大きさ）です。','<b>Bypassed</b>: levels as recorded, before Gain.')}`;}
    else if(C.beforeKind==='tidy'){const okN=GOOD.filter(n=>M.named||M.names[n]===n).length,okO=M.order.join()===GOOD.join(),okC=GOOD.every(n=>M.color[n])&&M.color.drums===M.color.hats&&new Set(GOOD.map(n=>M.color[n])).size>=4,okR=GOOD.every(n=>(M.route[n]||'')===(ROUTE[n]||''));
      const c=(ok,s)=>`<b class="${ok?'':'ng'}">${ok?'✓':'…'}</b> ${s}`;
      t=[c(okN===5,T(`名前 ${okN}/5`,`Names ${okN}/5`)),c(okO,T('並び（リズム→低音→和音→メロディ）','Order (rhythm → bass → chords → melody)')),c(okC,T('色（同じ仲間は同じ色）','Colours (same family, same colour)')),c(okR,T('バス（DRUMS・INST）','Buses (DRUMS, INST)'))].join('　');
      if(before)t+=`<br>${T('<b>整理前</b>を表示中：録音・書き出し直後の状態です（音は変わりません）。','Showing <b>before</b>: as the session arrived (the sound does not change).')}`;}
    else{const pts=NAMES.map(n=>({n,r:est(n)[0]})).filter(o=>o.r>-60).sort((a,b)=>b.r-a.r);const m=lev('master');
      t=`${T('大きい順（目安）','Loudest first (estimate)')}：${pts.map(o=>`${nm(o.n)}${M.pan[o.n]?' <small>'+pfmt(M.pan[o.n])+'</small>':''}`).join(' → ')||'—'}`;
      t+=`<br>${T('マスターのピーク','Master peak')} <b class="${m.hold>-3?'ng':''}">${m.peak>-60?m.hold.toFixed(1)+' dBFS':'—'}</b>${m.hold>-3?T('　大きすぎ。全部のフェーダーを同じだけ下げます','  too hot: pull every fader down by the same amount'):''}`;}
    if(M.solos.length)t+=`<br>${T('<b>Solo 中</b>：','<b>Solo</b>: ')}${M.solos.map(nm).join('・')}`;
    $('#m-now').innerHTML=`<small>${T('いまの状態','Where you are')}</small>${t}`;}
  function changed(){E.setMix({vol:M.vol,pan:M.pan,trim:Object.fromEntries(NAMES.map(n=>[n,trimOf(n)])),mute:M.mute,route:M.route,solos:M.solos});chans();now();if(!E.playing)draw();}
  // ---------- transport ----------
  E.onState=p=>{$('#m-play').textContent=p?T('■ 停止','■ Stop'):T('▶ 再生','▶ Play');$('#m-hint').style.display=p?'none':'';cancelAnimationFrame(raf);for(const k in live)delete live[k];if(p)loop();else{draw();now();}};
  let fr=0;function loop(){fr++;sample();draw();if(fr%10===0)now();raf=requestAnimationFrame(loop);}
  $('#m-play').addEventListener('click',()=>E.toggle());
  if(C.before)$('#m-byp').addEventListener('click',e=>{before=!before;e.currentTarget.setAttribute('aria-pressed',before);changed();});
  $('#m-reset').addEventListener('click',()=>step&&apply(step));
  addEventListener('resize',()=>draw());
  function apply(st){step=st;const s=JSON.parse(JSON.stringify(st.state||{}));
    M={order:s.order||[...GOOD],vol:s.vol||{},pan:s.pan||{},trim:s.trim||{},mute:{},solos:s.solos||[],route:s.route||{},names:s.names||{},color:s.color||{},named:s.named!==false,hot:st.hot||[],hotOn:st.hotOn};
    before=false;if(C.before)$('#m-byp').setAttribute('aria-pressed','false');changed();draw();}
  self.__eng={E,get M(){return M;},changed};
  return {apply,toggle:()=>E.toggle(),engine:E,locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.mixer={mount};
})();
