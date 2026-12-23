/* CSN 共通ノートエディター。既存の SC.Roll と同じ呼び出し（lo,hi,beats,step,mono,len,rowFilter,rowClass,noteClass,chords,bg,readonly,onChange,notes,flats,BW,RH）で差し替える。
   操作仕様: compose-apps/editor-spec.md（Ableton Live 12マニュアル準拠＋Pencil）。ノートは {m,t,d,v}。
   onChange は編集を確定したとき（ドラッグ終了・キー操作）にだけ呼ぶ。 */
(function(){
const SC=window.SC, T=SC.T; if(!SC||!T)return;
const SVGNS='http://www.w3.org/2000/svg';
const STORE={}; const stOf=el=>STORE[el.id||'_']||(STORE[el.id||'_']={});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
SC.Roll=function(el,o){
  this.el=el; this.o=Object.assign({lo:55,hi:84,beats:16,step:.5,mono:true,len:.5,BW:40,RH:15,vel:true},o); this.notes=o.notes||[]; this.ph=-1;
  this.sel=new Set(); const st=stOf(el); this.mode=st.mode||'pen'; this.drag=null;
  el.classList.add('sc-roll');
  // 前回の選択を引き継ぐ（アプリが onChange で作り直しても矢印キー操作が続けられる）
  if(st.keys){ const ks=new Set(st.keys); this.notes.forEach(n=>{if(ks.has(n.m+'|'+n.t))this.sel.add(n)}); }
  const snapshot=JSON.stringify(this.notes.map(n=>[n.m,n.t,n.d,n.v]));
  if(!st.hist||st.hist.last!==snapshot){ st.hist={st:[snapshot],i:0,last:snapshot} }
  el.__scRoll=this; el.__scBound||(el.__scBound=1,this._bind());
  el.tabIndex=0; el.style.outline='none';
  this.render();
  if(st.focus)el.focus({preventScroll:true});
};
const P=SC.Roll.prototype;
P._bind=function(){
  const el=this.el;
  el.addEventListener('pointerdown',e=>el.__scRoll._down(e));
  el.addEventListener('pointermove',e=>el.__scRoll._move(e));
  el.addEventListener('pointerup',e=>el.__scRoll._up(e));
  el.addEventListener('pointercancel',e=>el.__scRoll._up(e));
  el.addEventListener('keydown',e=>el.__scRoll._key(e));
  el.addEventListener('focus',()=>{stOf(el).focus=true});
  el.addEventListener('blur',()=>{setTimeout(()=>{if(document.activeElement!==el&&!document.activeElement.closest('.sc-roll'))stOf(el).focus=false},0)});
};
P.rows=function(){const r=[];for(let m=this.o.hi;m>=this.o.lo;m--){if(!this.o.rowFilter||this.o.rowFilter(m))r.push(m)}return r};
P.render=function(){
  const o=this.o, rows=this.rows(), RH=o.RH, LW=40, CH=o.chords?18:0, VH=(!o.readonly&&o.vel)?46:0;
  const BW=o.BW, W=LW+o.beats*BW+4, GH=CH+rows.length*RH+2, H=GH+(VH?VH+4:0);
  this.geo={rows,LW,CH,BW,RH,W,H,GH,VH};
  let s='';
  if(!o.readonly) s+=`<div class="r-tools"><button type="button" data-rt="ptr" class="${this.mode==='ptr'?'on':''}" title="V：選択・移動">Pointer</button><button type="button" data-rt="pen" class="${this.mode==='pen'?'on':''}" title="B：クリックで置く">Pencil</button><button type="button" data-rt="undo">Undo</button><button type="button" data-rt="redo">Redo</button><span class="r-stat" aria-live="polite"></span></div>`;
  s+=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="ピアノロール">`;
  rows.forEach((m,i)=>{const y=CH+i*RH;
    s+=`<rect x="${LW}" y="${y}" width="${W-LW}" height="${RH}" class="r-row${T.isBlack(m)?' blk':''}${o.rowClass?' '+o.rowClass(m):''}"/>`;
    s+=`<text x="4" y="${y+RH-4}" class="r-lbl${m%12===0?' c':''}">${T.noteName(m,o.flats)}</text>`});
  const steps=Math.round(o.beats/o.step);
  for(let k=0;k<=steps;k++){const b=k*o.step, x=LW+b*BW; const cls=Math.abs(b%4)<1e-6?'r-bar':Math.abs(b%1)<1e-6?'r-beat':'r-sub';
    s+=`<line x1="${x}" x2="${x}" y1="${CH}" y2="${H}" class="${cls}"/>`}
  if(o.bg)o.bg.forEach(n=>{const ri=rows.indexOf(n.m); if(ri<0||n.t>=o.beats)return; s+=`<rect x="${LW+n.t*BW+1}" y="${CH+ri*RH+3}" width="${Math.max(3,Math.min(n.d,o.beats-n.t)*BW-2)}" height="${RH-6}" class="r-bg"/>`});
  if(o.chords)o.chords.forEach(c=>{const x=LW+c.t*BW;s+=`<rect x="${x+1}" y="1" width="${c.d*BW-2}" height="${CH-3}" class="r-chord"/><text x="${x+5}" y="${CH-6}" class="r-chordtxt">${c.label}</text>`});
  this.notes.forEach((n,i)=>{const ri=rows.indexOf(n.m); if(ri<0)return; const x=LW+n.t*BW+1, y=CH+ri*RH+1, w=Math.max(4,n.d*BW-2);
    const cls=o.noteClass?o.noteClass(n):'';
    s+=`<rect x="${x}" y="${y}" width="${w}" height="${RH-2}" class="r-note ${cls}${this.sel.has(n)?' sel':''}" data-i="${i}"/>`;
    if(w>30)s+=`<text x="${x+4}" y="${y+RH-5}" class="r-ntxt">${T.noteName(n.m,o.flats)}</text>`});
  if(o.contour&&!o.rowFilter){ let d='',prev=null; o.contour.forEach(c=>{ if(c.m==null){prev=null;return} const x=LW+c.t*BW,y=CH+(o.hi-c.m+.5)*RH; if(y<CH||y>GH){prev=null;return} d+=(prev==null||c.t-prev>.25?'M':'L')+x.toFixed(1)+' '+y.toFixed(1); prev=c.t }); if(d)s+=`<path class="r-contour" d="${d}"/>` }
  if(VH){ s+=`<rect x="${LW}" y="${GH+4}" width="${W-LW}" height="${VH}" class="r-vbg"/><text x="4" y="${GH+16}" class="r-lbl">VEL</text>`;
    this.notes.forEach((n,i)=>{ if(rows.indexOf(n.m)<0)return; const h=Math.max(2,(n.v==null?.85:n.v)*(VH-4)); s+=`<rect x="${LW+n.t*BW+1}" y="${GH+4+VH-h}" width="${Math.min(6,Math.max(3,n.d*BW-2))}" height="${h}" class="r-vel${this.sel.has(n)?' sel':''}" data-vi="${i}"/>` }) }
  if(this.band)s+=`<rect class="r-band" x="${Math.min(this.band.x0,this.band.x1)}" y="${Math.min(this.band.y0,this.band.y1)}" width="${Math.abs(this.band.x1-this.band.x0)}" height="${Math.abs(this.band.y1-this.band.y0)}"/>`;
  s+=`<line class="r-ph" x1="0" x2="0" y1="0" y2="${H}" style="display:none"/>`;
  s+='</svg>'; this.el.innerHTML=s; this.ph=this.el.querySelector('.r-ph'); this.stat=this.el.querySelector('.r-stat');
  if(this._phb!=null&&this._phb>=0)this.setPlayhead(this._phb);
  const tl=this.el.querySelector('.r-tools'); if(tl)tl.onclick=e=>{const b=e.target.closest('[data-rt]');if(!b)return; const a=b.dataset.rt; if(a==='undo')this._undo(-1); else if(a==='redo')this._undo(1); else {this.mode=a;stOf(this.el).mode=a;this.render()}; this.el.focus({preventScroll:true})};
};
P.setPlayhead=function(b){
  this._phb=b; if(!this.ph)return; if(b<0){this.ph.style.display='none';return}
  const x=this.geo.LW+b*this.geo.BW; this.ph.setAttribute('x1',x); this.ph.setAttribute('x2',x); this.ph.style.display='';
};
P._say=function(t){ if(this.stat)this.stat.textContent=t };
P._pt=function(e){ const svg=this.el.querySelector('svg'); const r=svg.getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top} };
P._hit=function(x,y){ const g=this.geo,rows=g.rows; if(x<g.LW||y<g.CH||y>=g.GH)return null;
  const ri=Math.floor((y-g.CH)/g.RH), m=rows[ri]; if(m==null)return null;
  for(let i=this.notes.length-1;i>=0;i--){const n=this.notes[i]; if(n.m!==m)continue; const x0=g.LW+n.t*g.BW+1,x1=x0+Math.max(4,n.d*g.BW-2); if(x>=x0&&x<=x1){ const ed=Math.min(8,(x1-x0)/3); return {n,i,z:x>=x1-ed?'r':x<=x0+ed?'l':'m'} } }
  return null };
P._commit=function(){
  const el=this.el, snap=JSON.stringify(this.notes.map(n=>[n.m,n.t,n.d,n.v]));
  const h=stOf(el).hist; if(h.last!==snap){ h.st=h.st.slice(0,h.i+1); h.st.push(snap); h.i=h.st.length-1; h.last=snap; if(h.st.length>100){h.st.shift();h.i--} }
  stOf(el).keys=[...this.sel].map(n=>n.m+'|'+n.t);
  this.notes.sort((a,b)=>a.t-b.t); this.o.onChange&&this.o.onChange(this.notes);
  // onChange でアプリが作り直した場合は el.__scRoll が新しいインスタンス。そうでなければここで描き直す。
  if(el.__scRoll===this)this.render();
};
P._undo=function(d){ const h=stOf(this.el).hist, i=h.i+d; if(i<0||i>=h.st.length)return; h.i=i; h.last=h.st[i]; const a=JSON.parse(h.st[i]); const keep=new Set([...this.sel].map(n=>n.m+'|'+n.t));
  this.notes.length=0; a.forEach(x=>this.notes.push({m:x[0],t:x[1],d:x[2],v:x[3]})); this.sel=new Set(this.notes.filter(n=>keep.has(n.m+'|'+n.t)));
  stOf(this.el).keys=[...this.sel].map(n=>n.m+'|'+n.t); this.o.onChange&&this.o.onChange(this.notes); if(this.el.__scRoll===this)this.render(); };
P._mono=function(moved,keepLen){ if(!this.o.mono)return; const mv=new Set(moved);
  this.notes=this.notes.filter(n=>mv.has(n)||!moved.some(k=>n.t<k.t+k.d-1e-6&&n.t+n.d>k.t+1e-6)); this.o.notes=this.notes; };
P._down=function(e){
  if(this.o.readonly||e.button===2)return; const el=this.el;
  const t=e.target; if(t.closest&&t.closest('.r-tools'))return;
  el.focus({preventScroll:true}); const {x,y}=this._pt(e), g=this.geo, o=this.o, by=e.metaKey||e.ctrlKey;
  // ベロシティ
  if(g.VH&&y>=g.GH){ const vi=t.getAttribute&&t.getAttribute('data-vi'); let n=vi!=null?this.notes[+vi]:null;
    if(!n){ let bd=1e9; this.notes.forEach(k=>{const d=Math.abs(g.LW+k.t*g.BW+3-x); if(d<bd){bd=d;n=k}}); if(bd>14)n=null }
    if(!n)return; if(!this.sel.has(n)){this.sel=new Set([n])} this.drag={t:'vel',y0:g.GH+4,moved:false}; this._vel(y); el.setPointerCapture(e.pointerId); return }
  if(x<g.LW||y<g.CH||y>=g.GH)return;
  const h=this._hit(x,y), tt=(x-g.LW)/g.BW;
  if(h){
    if(e.detail===2){ this.notes.splice(h.i,1); this.sel.delete(h.n); this._commit(); return }
    if(e.shiftKey&&this.sel.has(h.n)){ this.sel.delete(h.n); this.render(); return }
    if(!this.sel.has(h.n)){ if(!e.shiftKey)this.sel.clear(); this.sel.add(h.n) }
    let type=h.z==='r'?'rs':h.z==='l'?'ls':'mv';
    if(e.altKey&&type==='mv'){ const cp=[...this.sel].map(n=>({m:n.m,t:n.t,d:n.d,v:n.v})); cp.forEach(c=>this.notes.push(c)); this.sel=new Set(cp) }
    const orig=new Map([...this.sel].map(n=>[n,{m:n.m,t:n.t,d:n.d,ri:g.rows.indexOf(n.m)}]));
    this.drag={t:type,t0:tt,r0:Math.floor((y-g.CH)/g.RH),orig,moved:false}; SC.A.note(h.n.m,.3); this.render();
  } else if(this.mode==='pen'||e.detail===2){
    const m=g.rows[Math.floor((y-g.CH)/g.RH)]; if(m==null)return; let t0=Math.floor(tt/o.step+1e-9)*o.step; if(t0>=o.beats)return;
    const d=Math.min(o.len,o.beats-t0); const n={m,t:t0,d,v:.85}; this.notes.push(n); this.sel=new Set([n]); SC.A.note(m,.35);
    this.drag={t:'draw',n,t0,x0:x,moved:true}; this.render();
  } else { if(!e.shiftKey)this.sel.clear(); this.band={x0:x,y0:y,x1:x,y1:y}; this.drag={t:'band',base:new Set(this.sel)}; this.render() }
  el.setPointerCapture(e.pointerId);
};
P._vel=function(y){ const g=this.geo; const v=clamp(1-(y-(g.GH+4))/(g.VH-4),.05,1); [...this.sel].forEach(n=>n.v=Math.round(v*100)/100); this.drag.moved=true; this.render() };
P._move=function(e){
  const d=this.drag, g=this.geo; if(!g||this.o.readonly)return; const {x,y}=this._pt(e), o=this.o, by=e.metaKey||e.ctrlKey;
  if(!d){ if(y>=g.CH&&y<g.GH&&x>=g.LW){ const h=this._hit(x,y); const sv=this.el.querySelector('svg'); sv.style.cursor=h?(h.z==='m'?'grab':'ew-resize'):(this.mode==='pen'?'crosshair':'default');
      this._say(h?(h.z==='m'?'移動：ドラッグで時間・音程。Altでコピー、Cmd/Ctrlで吸着解除。ダブルクリックで削除':h.z==='r'?'右端：ドラッグで長さを変える':'左端：ドラッグで開始位置と長さを変える'):(this.mode==='pen'?'Pencil：クリックで置く（ドラッグで長さ）':'Pointer：空きをドラッグで囲んで選択')) } return }
  const tt=(x-g.LW)/g.BW; const sn=v=>by?v:Math.round(v/o.step)*o.step;
  if(d.t==='mv'||d.t==='rs'||d.t==='ls'){ d.moved=true; const dt=sn(tt-d.t0), dr=Math.floor((y-g.CH)/g.RH)-d.r0, mn=by?o.step/8:o.step;
    d.orig.forEach((q,n)=>{ if(d.t==='mv'){ n.t=clamp(q.t+dt,0,o.beats-q.d); const ri=clamp(q.ri+dr,0,g.rows.length-1); n.m=g.rows[ri] } else if(d.t==='rs'){ n.d=clamp(q.d+dt,mn,o.beats-q.t) } else { const ns=clamp(q.t+dt,0,q.t+q.d-mn); n.t=ns; n.d=q.t+q.d-ns } }); this.render() }
  else if(d.t==='draw'){ if(Math.abs(x-d.x0)>3){ d.n.d=clamp(Math.max(o.step,Math.ceil((tt-d.t0)/o.step-1e-6)*o.step),o.step,o.beats-d.t0); this.render() } }
  else if(d.t==='band'){ const b=this.band; b.x1=x;b.y1=y; const xa=(Math.min(b.x0,b.x1)-g.LW)/g.BW,xe=(Math.max(b.x0,b.x1)-g.LW)/g.BW; const ra=Math.floor((Math.min(b.y0,b.y1)-g.CH)/g.RH), rb=Math.floor((Math.max(b.y0,b.y1)-g.CH)/g.RH);
    const s=new Set(d.base); this.notes.forEach(n=>{const ri=g.rows.indexOf(n.m); if(ri>=ra&&ri<=rb&&n.t<xe&&n.t+n.d>xa)s.add(n)}); this.sel=s; this.render() }
  else if(d.t==='vel'){ this._vel(y) }
};
P._up=function(e){
  const d=this.drag; if(!d)return; this.drag=null; this.band=null;
  if(d.t==='band'){ this.render(); return }
  if(d.moved){ if(d.t==='draw'||d.t==='mv'||d.t==='rs'||d.t==='ls'){ this._mono([...this.sel]); this.sel=new Set([...this.sel].filter(n=>this.notes.includes(n))) } this._commit() } else this.render();
};
P._key=function(e){
  if(this.o.readonly)return; const k=e.key, mod=e.metaKey||e.ctrlKey, g=this.geo, o=this.o, s=[...this.sel]; let ch=false, used=true;
  const row=n=>g.rows.indexOf(n.m);
  if(k==='b'||k==='B'){ this.mode=this.mode==='pen'?'ptr':'pen'; stOf(this.el).mode=this.mode; this.render() }
  else if(k==='v'||k==='V'){ this.mode='ptr'; stOf(this.el).mode='ptr'; this.render() }
  else if(k==='Escape'){ this.sel.clear(); this.render() }
  else if((k==='a'||k==='A')&&mod){ this.sel=new Set(this.notes.filter(n=>row(n)>=0)); this.render() }
  else if((k==='z'||k==='Z')&&mod){ this._undo(e.shiftKey?1:-1) }
  else if((k==='d'||k==='D')&&mod&&s.length){ const a=Math.min(...s.map(n=>n.t)),b=Math.max(...s.map(n=>n.t+n.d)); const cp=s.map(n=>({m:n.m,t:n.t+(b-a),d:n.d,v:n.v})).filter(n=>n.t+n.d<=o.beats+1e-6); if(cp.length){ cp.forEach(c=>this.notes.push(c)); this.sel=new Set(cp); ch=true; this._mono(cp) } }
  else if((k==='u'||k==='U')&&mod&&s.length){ s.forEach(n=>{ n.t=clamp(Math.round(n.t/o.step)*o.step,0,o.beats-o.step); n.d=Math.max(o.step,Math.round(n.d/o.step)*o.step) }); ch=true }
  else if((k==='Delete'||k==='Backspace')&&s.length){ this.notes=this.notes.filter(n=>!this.sel.has(n)); this.o.notes=this.notes; this.sel.clear(); ch=true }
  else if(k.startsWith('Arrow')&&s.length){ const L=k==='ArrowLeft',R=k==='ArrowRight',U=k==='ArrowUp',D=k==='ArrowDown';
    if(e.altKey&&!mod){ const ord=[...this.notes].sort((a,b)=>a.t-b.t||b.m-a.m), last=s[s.length-1], i=ord.indexOf(last); const nx=ord[clamp(i+(R||D?1:-1),0,ord.length-1)]; if(!e.shiftKey)this.sel.clear(); this.sel.add(nx); SC.A.note(nx.m,.25); this.render() }
    else if(e.shiftKey&&(U||D)){ s.forEach(n=>{ const m=n.m+(U?12:-12); if(g.rows.includes(m))n.m=m }); ch=true; SC.A.note(s[0].m,.25) }
    else if(e.shiftKey&&(L||R)){ s.forEach(n=>{ n.d=clamp(n.d+(R?o.step:-o.step),o.step,o.beats-n.t) }); ch=true }
    else if(mod&&(L||R)){ s.forEach(n=>{ n.t=clamp(n.t+(R?1:-1)*o.step/8,0,o.beats-n.d) }); ch=true }
    else if(L||R){ s.forEach(n=>{ n.t=clamp(Math.round((n.t+(R?o.step:-o.step))/o.step)*o.step,0,o.beats-n.d) }); ch=true; this._mono(s) }
    else if(U||D){ s.forEach(n=>{ const ri=clamp(row(n)+(U?-1:1),0,g.rows.length-1); n.m=g.rows[ri] }); ch=true; SC.A.note(s[0].m,.25) } }
  else used=false;
  if(used){ e.preventDefault(); if(ch){ this.sel=new Set([...this.sel].filter(n=>this.notes.includes(n))); this._commit() } }
};
})();
