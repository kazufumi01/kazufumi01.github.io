// Study Note (split notes) — page frame: course flow, goal, steps (touch / value / look / listen), progress.
// The page sets window.SN before this script; the effect panel (e.g. sn-eq.js) registers itself as SN_PANELS[kind].
(function(){
const C=window.SN,L=C.lang||document.documentElement.lang||'ja',T=(ja,en)=>L==='en'?en:ja;
const course=SN_COURSE[C.course||'basic'],items=course.items,idx=items.findIndex(x=>x.slug===C.slug);
const esc=s=>String(s);
const link=(it,i,cls)=>{const name=(it[L]||it.ja).replace(/([のと・：×+])(?!$)/g,'$1<wbr>').replace(/([ァ-ヶー])([A-Za-z一-龥])/g,'$1<wbr>$2').replace(/([一-龥])([ァ-ヶー])/g,'$1<wbr>$2').replace(/(トゥルー|ノイズ|サンプル|リニア|トランジェント|マルチ|サイド)(?=[ァ-ヶー]{2})/g,'$1<wbr>').replace(/(ノーマライズ)(の)/g,'$1<wbr>$2').replace(/(トラン)(ジェント)/g,'$1<wbr>$2').replace(/(エイリア)(シング)/g,'$1<wbr>$2');const href=course.root+it.slug+'/'+(L==='en'?'en/':'');return it.ready?`<a href="${href}">${name}</a>`:`<span title="${T('準備中','Coming soon')}">${name}</span>`;};
const S0=course.start||0,seq=course.seq!==false;
const prev=items[idx-1],next=items[idx+1];
const lb=(it,i)=>`${i+S0} ${it[L]}`;
document.body.innerHTML=`
<header class="sn-head">
  <a class="sn-back" href="${L==='en'?'/#notes':'/ja/#notes'}">← ${T('スタディノート目次','Study Notes index')}</a>
  <span class="sn-langsw" role="group" aria-label="Language">${L==='en'?'<a href="../" hreflang="ja" lang="ja">日本語</a><b aria-current="true">English</b>':'<b aria-current="true">日本語</b><a href="en/" hreflang="en" lang="en">English</a>'}</span>
  <a class="sn-course" href="${C.home||(L==='en'?'/':'/ja/')}">Study Note · ${course.label[L]}<b>${course.title[L]}</b></a>
  <ol class="sn-flow ${items.length>11?'many':''}">${items.map((it,i)=>`<li data-n="${i+S0}" title="${it[L]||it.ja}" class="${i<idx&&seq?'done':i===idx?'cur':''} ${it.ready?'':'soon'}">${link(it,i)}</li>`).join('')}</ol>
  <nav class="sn-links">
    ${prev?(prev.ready?`<a href="${course.root+prev.slug}/${L==='en'?'en/':''}">← ${lb(prev,idx-1)}</a>`:`<span>← ${lb(prev,idx-1)}</span>`):''}
    ${next?(next.ready?`<a href="${course.root+next.slug}/${L==='en'?'en/':''}">${lb(next,idx+1)} →</a>`:`<span>${lb(next,idx+1)} →</span>`):''}
    ${C.deeper?`<a href="${C.deeper.href}">${C.deeper.label}</a>`:''}
  </nav>
</header>
<main class="sn-main">
  <section class="sn-card" id="sn-left">
    <div class="sn-eyebrow">${seq?'STEP ':'No. '}${idx+S0} / ${items.length-1+S0}　${esc(C.tool||'')}</div>
    <h1>${C.title}</h1>
    <div class="sn-goal"><strong>${T('この工程のゴール','Goal of this step')}</strong>${C.goal}</div>
    ${C.note?`<p class="sn-note">${C.note}</p>`:''}
    <ol class="sn-steps" id="sn-steps"></ol>
    <p class="sn-next">${C.after||''}</p>
    ${[].concat(C.plug||[]).map(g=>`<a class="sn-msn" href="${g.url}" target="_blank" rel="noopener"><img src="${g.img}" alt="${g.name}" loading="lazy"><span><b>${g.name}</b><small>${g.desc}</small><i>${T('無料で入手 →','Get it free →')}</i></span></a>`).join('')}
    ${C.related&&C.related.length?`<nav class="sn-related" aria-label="${T('関連ページ','Related pages')}"><b>${T('関連ページ','Related pages')}</b><ul>${C.related.map(r=>`<li><a href="${r.href}">${r.label}</a>${r.rec?`<em class="rec">${T('おすすめ','Recommended')}</em>`:''}${r.note?`<small>${r.note}</small>`:''}</li>`).join('')}</ul></nav>`:''}
    <p class="sn-backwrap"><a class="sn-back" href="${L==='en'?'/#notes':'/ja/#notes'}">← ${T('スタディノートの目次に戻る','Back to the Study Notes index')}</a></p>
  </section>
  <section class="sn-card sn-plug" id="sn-panel"></section>
</main>
<footer class="sn-foot">${T('ラボ・ノートは無料公開ですが、著作権などの権利は Johan Plus Kei にあります。','These labs and notes are free to use; all rights reserved by Johan Plus Kei.')} © Johan Plus Kei · Kazufumi Nishida</footer>`;
window.jpkBar&&jpkBar(); // the shared top bar was in the body just replaced
document.title=`${C.title}｜Study Note`;
// shared helper for panels: L.set(key,x,y,w,h,axis) while drawing; marks may add x:[lo,hi] (axis units) or x:v (±10 px)
self.SNLOC=svg=>{const o={R:{},A:{},W:800,clear(W){o.R={};o.A={};o.W=W;},set(k,x,y,w,h,ax){o.R[k]=[x,y,w,h];if(ax)o.A[k]=ax;},
  locate(m){let r=o.R[m.k];if(!r)return null;const ax=o.A[m.k];
    if(m.x!=null&&ax){const a=[].concat(m.x);let lo,hi;if(a.length>1){lo=ax(a[0]);hi=ax(a[1]);}else{const c=ax(a[0]);lo=c-10;hi=c+10;}if(lo>hi)[lo,hi]=[hi,lo];lo=Math.max(r[0],lo);hi=Math.min(r[0]+r[2],hi);r=[lo,r[1],Math.max(6,hi-lo),r[3]];}
    if(m.y)r=[r[0],r[1]+r[3]*m.y[0],r[2],r[3]*(m.y[1]-m.y[0])];return {svg,W:o.W,x:r[0],y:r[1],w:r[2],h:r[3]};}};return o;};
const panel=SN_PANELS[C.panel].mount(document.getElementById('sn-panel'),C,L);window.__snpanel=panel;window.__snC=C;
const KEY='sn:'+(C.course||'basic')+':'+C.slug;
let done=new Set();try{done=new Set(JSON.parse(localStorage.getItem(KEY)||'[]'));}catch(e){}
let cur=0;
const LK='①②③④⑤⑥⑦⑧⑨',badge=t=>String(t).replace(/[①-⑨]/g,c=>`<b class="sn-lk">${LK.indexOf(c)+1}</b>`);
const R=(k,v,cls)=>v?`<div class="sn-row"><b>${k}</b><span class="${cls||''}">${k===T('見る','Look')?badge(v):v}</span></div>`:'';
// ---- look marks: numbered badges over the panel that match ①② in the 見る text. step.look=[{n,k,...}|{n,sel}] ----
const pEl=document.getElementById('sn-panel'),lay=document.createElement('div');lay.className='sn-looks';lay.setAttribute('aria-hidden','true');pEl.appendChild(lay);
let marks=[],lastL='';
function place(){let h='';if(marks.length){const pr=pEl.getBoundingClientRect();
  for(const m0 of marks){let r=null;for(let m=m0;m&&!r;m=m.alt&&{...m0,...m.alt,alt:null}){
    if(m.sel){const el=[].concat(m.sel).map(q=>pEl.querySelector(q)).find(Boolean);if(el){const b=el.getBoundingClientRect();if(b.width||b.height)r={x:b.left-pr.left,y:b.top-pr.top,w:b.width,h:b.height};}}
    else if(panel.locate){const q=panel.locate(m);if(q&&q.svg){const sr=q.svg.getBoundingClientRect(),k=sr.width/(q.W||sr.width);r={x:sr.left-pr.left+q.x*k,y:sr.top-pr.top+q.y*k,w:q.w*k,h:q.h*k};}}
    }const m=m0;if(!r)continue;const p=m.pad==null?4:m.pad,x=Math.round(r.x-p),y=Math.round(r.y-p),w=Math.round(r.w+2*p),hh=Math.round(r.h+2*p);
    if(m.box!==false)h+=`<i style="left:${x}px;top:${y}px;width:${w}px;height:${hh}px"></i>`;
    const at=m.at||'tl',bx=Math.max(2,Math.min(pr.width-24,at.includes('r')?x+w-11:at==='c'?x+w/2-11:x-11)),by=Math.max(2,Math.min(pr.height-24,at.includes('b')?y+hh-11:at==='c'?y+hh/2-11:y-11));
    h+=`<b class="sn-lk" style="left:${Math.round(bx)}px;top:${Math.round(by)}px">${m.n}</b>`;}}
  if(h!==lastL){lay.innerHTML=h;lastL=h;}}
(function tick(){place();requestAnimationFrame(tick);})();
function render(){
  document.getElementById('sn-steps').innerHTML=C.steps.map((s,i)=>`<li class="sn-step ${i===cur?'on':''} ${done.has(i)?'ok':''}">
    <button type="button" data-i="${i}" aria-expanded="${i===cur}"><span class="no">${i+1}</span>${s.t}</button>
    <div class="body">${R(T('触る','Touch'),s.touch)}${R(document.documentElement.classList.contains('flat')&&C.steps.some(x=>x.judge)?T('合格の目安','Pass criteria'):T('値','Value'),s.val,'v')}${R(T('見る','Look'),s.see)}${R(T('聴く','Listen'),s.hear)}${R(T('仕組み','Why'),s.why,'why')}
    ${s.judge&&panel.read&&(!panel.sideJudge||Object.keys(s.judge).some(k=>k.includes('.')))?`<div class="sn-jg"><div class="sn-jb"><button type="button" class="sn-btn" data-jg="${i}">JUDGE</button><button type="button" class="sn-btn line" data-ja="${i}">ANSWER</button></div><div class="sn-jres" id="jg-${i}"></div></div>`:''}
    <label class="sn-check"><input type="checkbox" data-c="${i}" ${done.has(i)?'checked':''}> ${T('できた','Done')}</label></div></li>`).join('');
}
// completion card: shown when every step is ticked, with the next note
function doneCard(){const st=document.getElementById('sn-steps');if(!st)return;let c=document.getElementById('sn-finish');
  const all=C.steps.length&&done.size>=C.steps.length;
  if(!all){if(c)c.remove();return;}
  if(!c){c=document.createElement('div');c.id='sn-finish';c.setAttribute('role','status');
    c.style.cssText='margin:14px 0;padding:14px 16px;border-left:6px solid #6fe0a0;background:rgba(111,224,160,.1);font-size:15px;line-height:1.7';st.insertAdjacentElement('afterend',c);}
  const nx=next&&next.ready?`<a href="${course.root+next.slug}/${L==='en'?'en/':''}" style="display:inline-block;margin-top:8px;padding:8px 18px;background:#e8eaed;color:#0e1115;font-weight:700;text-decoration:none">${T('次のノート','Next note')}：${lb(next,idx+1)} →</a>`:'';
  c.innerHTML=`<b>✓ ${T('このノートを完了しました','You finished this note')}</b><br>${T('耳で確かめて、自分の曲でも1か所だけ試してみましょう。','Check it by ear, then try it on one spot in your own song.')}<br>${nx}`;}
const _render=render;render=function(){_render();doneCard();};
function go(i){cur=i;render();panel.apply(C.steps[i]);marks=C.steps[i].look||[];}
document.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)go(+b.dataset.i);});
// ---- JUDGE (same idea as the plugins): compare the panel's current values with the step's target ± tolerance ----
const sgn=v=>(v>0?'+':v<0?'−':'')+Math.abs(v);
const FMT={dB:v=>sgn(+(+v).toFixed(1))+' dB',Hz:v=>v>=1000?+(v/1000).toFixed(2)+' kHz':Math.round(v)+' Hz',ms:v=>+(+v).toFixed(1)+' ms',s:v=>+(+v).toFixed(2)+' s',pct:v=>Math.round(v*100)+'%',x:v=>(+v)+':1',n:v=>String(+(+v).toFixed(2)),m:v=>(+v).toFixed(1)+' m',txt:v=>String(v)};
function judgeStep(i,ans){const s=C.steps[i],J=s.judge,box=document.getElementById('jg-'+i);if(!J||!box)return;const cur=panel.read();
  const rows=Object.keys(J).map(k=>{const [t,tol,name,fm]=J[k],f=FMT[fm||'n'],v=cur[k],cat=typeof t==='string'||typeof t==='boolean';
    const e=v==null?9:cat?(String(v)===String(t)?0:9):Math.abs(v-t)/tol;return {name,t,tol,v,e,cat,f,ok:e<=1,sc:e<=1?100-20*e:Math.max(0,80-60*(e-1))};});
  const tab=`<table><tr><th></th><th>${T('目標','Target')}</th><th>${T('あなた','You')}</th><th>${T('許容','Tol.')}</th></tr>${rows.map(r=>`<tr class="${r.ok?'ok':'ng'}"><th>${r.name}</th><td>${r.f(r.t)}</td><td>${r.v==null?'—':r.f(r.v)}</td><td>${r.cat?'':'±'+r.f(r.tol).replace(/^\+/,'')}</td></tr>`).join('')}</table>`;
  if(ans){box.innerHTML=tab;return;}
  const sc=Math.round(rows.reduce((a,r)=>a+r.sc,0)/rows.length),pass=rows.every(r=>r.ok);
  box.innerHTML=`<div class="sn-score ${pass?'pass':'miss'}">${pass?'✓ PASS':'✗ TRY AGAIN'} <b>${sc}</b> / 100</div>${tab}<p>${pass?T('目標の範囲に入りました。耳でも確かめましょう。','Within range. Now confirm it by ear.'):T('赤い行がずれています。値を動かして、もう一度 JUDGE。','Rows in red are off. Adjust and press JUDGE again.')}</p>`;}
document.addEventListener('click',e=>{const j=e.target.closest('[data-jg]'),a=e.target.closest('[data-ja]');if(j)judgeStep(+j.dataset.jg,false);if(a)judgeStep(+a.dataset.ja,true);});
document.addEventListener('change',e=>{const c=e.target.dataset&&e.target.dataset.c;if(c==null)return;const i=+c;
  e.target.checked?done.add(i):done.delete(i);try{localStorage.setItem(KEY,JSON.stringify([...done]));}catch(x){}
  if(e.target.checked&&i<C.steps.length-1)go(i+1);else render();});
// Space plays / stops anywhere (not while typing)
const typing=el=>el&&(el.isContentEditable||(el.tagName==='INPUT'&&!['range','button','checkbox','radio'].includes(el.type))||el.tagName==='TEXTAREA'||el.tagName==='SELECT');
document.addEventListener('keydown',e=>{if((e.code==='Space'||e.key===' ')&&!typing(e.target)&&!e.metaKey&&!e.ctrlKey){e.preventDefault();if(!e.repeat){document.activeElement&&document.activeElement.blur&&document.activeElement.blur();panel.toggle();}}},true);
// remember the last note and its progress so that the lesson index can offer "continue"
function saveLast(){try{const nx=next&&next.ready?course.root+next.slug+'/'+(L==='en'?'en/':''):'';
  localStorage.setItem('sn:last',JSON.stringify({url:location.pathname,title:String(C.title).replace(/<[^>]*>/g,''),label:course.label[L],done:done.size,total:C.steps.length,next:nx,t:Date.now()}));}catch(x){}}
saveLast();document.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.c!=null)saveLast();});
go(0);
})();
