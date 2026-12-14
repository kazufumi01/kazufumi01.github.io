// Study Note (split notes) — page frame: course flow, goal, steps (touch / value / look / listen), progress.
// The page sets window.SN before this script; the effect panel (e.g. sn-eq.js) registers itself as SN_PANELS[kind].
(function(){
const C=window.SN,L=C.lang||document.documentElement.lang||'ja',T=(ja,en)=>L==='en'?en:ja;
const course=SN_COURSE[C.course||'basic'],items=course.items,idx=items.findIndex(x=>x.slug===C.slug);
const esc=s=>String(s);
const link=(it,i,cls)=>{const name=it[L]||it.ja;const href=course.root+it.slug+'/'+(L==='en'?'en/':'');return it.ready?`<a href="${href}">${name}</a>`:`<span title="${T('準備中','Coming soon')}">${name}</span>`;};
const S0=course.start||0,seq=course.seq!==false;
const prev=items[idx-1],next=items[idx+1];
const lb=(it,i)=>`${i+S0} ${it[L]}`;
document.body.innerHTML=`
<header class="sn-head">
  <a class="sn-back" href="${L==='en'?'/#notes':'/ja/#notes'}">← ${T('スタディノート目次','Study Notes index')}</a>
  <a class="sn-course" href="${C.home||(L==='en'?'/':'/ja/')}">Study Note · ${course.label[L]}<b>${course.title[L]}</b></a>
  <ol class="sn-flow ${items.length>11?'many':''}">${items.map((it,i)=>`<li data-n="${i+S0}" title="${it[L]||it.ja}" class="${i<idx&&seq?'done':i===idx?'cur':''} ${it.ready?'':'soon'}">${link(it,i)}</li>`).join('')}</ol>
  <nav class="sn-links">
    ${prev?(prev.ready?`<a href="${course.root+prev.slug}/${L==='en'?'en/':''}">← ${lb(prev,idx-1)}</a>`:`<span>← ${lb(prev,idx-1)}</span>`):''}
    ${next?(next.ready?`<a href="${course.root+next.slug}/${L==='en'?'en/':''}">${lb(next,idx+1)} →</a>`:`<span>${lb(next,idx+1)} →</span>`):''}
    ${C.deeper?`<a href="${C.deeper.href}">${C.deeper.label}</a>`:''}
    <a class="sn-lang" href="${L==='en'?'../':'en/'}">${L==='en'?'日本語':'English'}</a>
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
    <p class="sn-backwrap"><a class="sn-back" href="${L==='en'?'/#notes':'/ja/#notes'}">← ${T('スタディノートの目次に戻る','Back to the Study Notes index')}</a></p>
  </section>
  <section class="sn-card sn-plug" id="sn-panel"></section>
</main>
<footer class="sn-foot">${T('ラボ・ノートは無料公開ですが、著作権などの権利は Johan Plus Kei にあります。','These labs and notes are free to use; all rights reserved by Johan Plus Kei.')} © Johan Plus Kei · Kazufumi</footer>`;
document.title=`${C.title}｜Study Note`;
const panel=SN_PANELS[C.panel].mount(document.getElementById('sn-panel'),C,L);
const KEY='sn:'+(C.course||'basic')+':'+C.slug;
let done=new Set();try{done=new Set(JSON.parse(localStorage.getItem(KEY)||'[]'));}catch(e){}
let cur=0;
const R=(k,v,cls)=>v?`<div class="sn-row"><b>${k}</b><span class="${cls||''}">${v}</span></div>`:'';
function render(){
  document.getElementById('sn-steps').innerHTML=C.steps.map((s,i)=>`<li class="sn-step ${i===cur?'on':''} ${done.has(i)?'ok':''}">
    <button type="button" data-i="${i}" aria-expanded="${i===cur}"><span class="no">${i+1}</span>${s.t}</button>
    <div class="body">${R(T('触る','Touch'),s.touch)}${R(T('値','Value'),s.val,'v')}${R(T('見る','Look'),s.see)}${R(T('聴く','Listen'),s.hear)}
    <label class="sn-check"><input type="checkbox" data-c="${i}" ${done.has(i)?'checked':''}> ${T('できた','Done')}</label></div></li>`).join('');
}
function go(i){cur=i;render();panel.apply(C.steps[i]);}
document.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)go(+b.dataset.i);});
document.addEventListener('change',e=>{const c=e.target.dataset&&e.target.dataset.c;if(c==null)return;const i=+c;
  e.target.checked?done.add(i):done.delete(i);try{localStorage.setItem(KEY,JSON.stringify([...done]));}catch(x){}
  if(e.target.checked&&i<C.steps.length-1)go(i+1);else render();});
// Space plays / stops anywhere (not while typing)
const typing=el=>el&&(el.isContentEditable||(el.tagName==='INPUT'&&!['range','button','checkbox','radio'].includes(el.type))||el.tagName==='TEXTAREA'||el.tagName==='SELECT');
document.addEventListener('keydown',e=>{if((e.code==='Space'||e.key===' ')&&!typing(e.target)&&!e.metaKey&&!e.ctrlKey){e.preventDefault();if(!e.repeat){document.activeElement&&document.activeElement.blur&&document.activeElement.blur();panel.toggle();}}},true);
go(0);
})();
