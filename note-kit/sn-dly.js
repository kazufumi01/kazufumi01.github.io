// Study Note — delay internals panel (Advanced 11). Top: the echo response to one click, computed with the same
// delay core the audio uses (L above the line, R below). Bottom: the frequency response of dry + wet,
// which shows the comb filter when the time is short.
(function(){
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const SRC={click:['クリック','Click'],lead:['リード','Lead'],drums:['ドラム','Drums'],keys:['キーボード','Keys']};
function loadCore(){return new Promise(r=>{if(self.SNDelayCore)return r();const s=document.createElement('script');s.src='/note-kit/engines/delay-core.js';s.onload=r;document.head.appendChild(s);});}
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja;
  const DEF={src:'click',time:300,fb:0,lc:20,hc:20000,drive:0,mode:'digital',wow:0,rate:0.6,mix:0.5,pp:false,byp:false};
  let S={...DEF,hot:[]},step=null,ctx=null,node=null,src=null,stems=null,playing=false,raf=0,resp=null,curSrc=null,wet=0,cur=300;
  root.innerHTML=`
  <div class="sn-bar"><h2>${T('ディレイの中身','Inside a delay')}</h2>
    <button class="sn-btn pri" id="y-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="y-byp" type="button" aria-pressed="false">Bypass</button>
    <select id="y-src" aria-label="${T('音源','Source')}">${Object.keys(SRC).map(k=>`<option value="${k}">${SRC[k][L==='en'?1:0]}</option>`).join('')}</select>
    <span class="sn-sp"></span>
    <button class="sn-btn" id="y-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp mx"><svg id="y-g"></svg></div>
  <div class="sn-strip">
    <div class="sn-grp"><small>Delay</small><div class="sn-knobs" id="y-k"></div></div>
    <div class="sn-grp"><small>${T('方式','Type')}</small><div class="sn-bands" id="y-md"></div></div>
    <div class="sn-now" id="y-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#y-g');
  const KD={time:{lab:'Time',min:1,max:1000,log:1,fmt:v=>(v<10?v.toFixed(1):Math.round(v))+' ms',set:v=>S.time=v<10?Math.round(v*10)/10:Math.round(v)},
    fb:{lab:'Feedback',min:0,max:0.95,fmt:v=>Math.round(v*100)+'%',set:v=>S.fb=Math.round(v*100)/100},
    lc:{lab:'Low cut',min:20,max:1000,log:1,fmt:fHz,set:v=>S.lc=Math.round(v/10)*10||20},
    hc:{lab:'High cut',min:500,max:20000,log:1,fmt:fHz,set:v=>S.hc=Math.round(v/100)*100},
    drive:{lab:'Drive',min:0,max:18,fmt:v=>'+'+v+' dB',set:v=>S.drive=Math.round(v)},
    wow:{lab:'Wow',min:0,max:3,fmt:v=>v.toFixed(1)+' ms',set:v=>S.wow=Math.round(v*10)/10},
    mix:{lab:'Mix',min:0,max:1,fmt:v=>Math.round(v*100)+'%',set:v=>S.mix=Math.round(v*20)/20}};
  const IDS=['time','fb','lc','hc','drive','wow','mix'];
  const norm=(d,v)=>d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){if(self.SN_KNOB)return SN_KNOB(r);const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  const bt=(m,k,on,lab,hot)=>`<button type="button" class="sn-btn ${hot?'hot':''}" data-${m}="${k}" aria-pressed="${on}">${lab}</button>`;
  function ui(){$('#y-k').innerHTML=IDS.map(id=>{const d=KD[id],v=S[id];return `<div class="sn-knob ${S.hot.includes(id)?'hot':''} ${id==='wow'&&S.mode!=='tape'?'dim':''}" data-k="${id}">${knobSVG(norm(d,v))}<label>${d.lab}</label><span class="val">${d.fmt(v)}</span></div>`;}).join('');
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const id=el.parentNode.dataset.k;el.setAttribute('aria-label',KD[id].lab);el.setAttribute('aria-valuetext',KD[id].fmt(S[id]));});
    $('#y-md').innerHTML=bt('md','digital',S.mode==='digital',T('デジタル','Digital'),S.hot.includes('mode'))+bt('md','tape',S.mode==='tape',T('テープ風','Tape-like'),S.hot.includes('mode'))+bt('pp','1',S.pp,'Ping-pong',S.hot.includes('pp'));
    $('#y-src').value=S.src;$('#y-src').classList.toggle('hot',S.hot.includes('src'));$('#y-byp').setAttribute('aria-pressed',S.byp);}
  // echo response with the real core (no wow, so the drawing stays still)
  async function calc(){await loadCore();const fs=48000,len=Math.round(fs*Math.min(2.2,Math.max(0.25,S.time/1000*14))),d=new self.SNDelayCore(fs);d.set({...S,wow:0,mode:"digital"});d.cur=S.time;d.xf=1;
    const l=new Float32Array(len),r=new Float32Array(len);for(let i=0;i<len;i++){const [a,b]=d.step(i===0?1:0,i===0?(S.pp?0:1):0);l[i]=a;r[i]=b;}resp={l,r,fs};if(!playing)draw();now();}
  function clickBuf(){const sr=ctx.sampleRate,b=ctx.createBuffer(2,sr*2,sr);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<60;i++)d[Math.round(sr*0.05)+i]=Math.sin(i/60*Math.PI)*0.9*Math.sin(2*Math.PI*1500*i/sr+0.5)*Math.exp(-i/30);}return b;}
  function post(){if(node)node.port.postMessage({time:S.time,fb:S.fb,lc:S.lc,hc:S.hc,drive:S.drive,mode:S.mode,wow:S.wow,rate:S.rate,mix:S.mix,pp:S.pp,byp:S.byp});}
  function setSrc(){if(!ctx||curSrc===S.src)return;curSrc=S.src;if(src){try{src.stop();}catch(e){}src.disconnect();}src=ctx.createBufferSource();src.buffer=S.src==='click'?clickBuf():stems[S.src];src.loop=true;src.connect(node);src.start();}
  async function start(){if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();await ctx.audioWorklet.addModule('/note-kit/engines/delay-core.js');await ctx.audioWorklet.addModule('/note-kit/engines/delay-worklet.js');stems=SNStems.make(ctx);
      node=new AudioWorkletNode(ctx,'sn-delay',{numberOfInputs:1,outputChannelCount:[2]});node.connect(SNMon.out(ctx,SNMon.pageTrim()));node.port.onmessage=e=>{wet=e.data.wet;cur=e.data.cur;};post();setSrc();}
    await ctx.resume();playing=true;$('#y-play').innerHTML='■ '+T('停止','Stop');$('#y-play').classList.add('on');loop();}
  function stop(){if(ctx)ctx.suspend();playing=false;cancelAnimationFrame(raf);$('#y-play').innerHTML='▶ '+T('再生','Play');$('#y-play').classList.remove('on');draw();now();}
  function toggle(){playing?stop():start();}
  function loop(){draw();now();raf=requestAnimationFrame(loop);}
  // analytic response of dry + wet (left channel, linear part only)
  function fresp(f){const fs=48000,w=2*Math.PI*f/fs,D=S.time/1000*fs,ah=Math.exp(-2*Math.PI*S.hc/fs),al=Math.exp(-2*Math.PI*S.lc/fs);
    const c=(re,im,a,b)=>[re*a-im*b,re*b+im*a],dv=(re,im,a,b)=>{const q=a*a+b*b;return [(re*a+im*b)/q,(im*a-re*b)/q];};
    const z1=[Math.cos(-w),Math.sin(-w)];let Lp=dv(1-ah,0,1-ah*z1[0],-ah*z1[1]);let Hp=dv(al*(1-z1[0]),-al*z1[1],1-al*z1[0],-al*z1[1]);let G=c(Lp[0],Lp[1],Hp[0],Hp[1]);
    const zD=[Math.cos(-w*D),Math.sin(-w*D)];const num=zD;const den=[1-S.fb*(G[0]*zD[0]-G[1]*zD[1]),-S.fb*(G[0]*zD[1]+G[1]*zD[0])];const H=dv(num[0],num[1],den[0],den[1]);
    const m=S.byp?0:S.mix;return Math.hypot(1-m+m*H[0],m*H[1]);}
  const LC=SNLOC(svg);
  function draw(){const r=svg.getBoundingClientRect(),W=Math.max(320,r.width),H=Math.max(260,r.height);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const X0=48,X1=W-16,t1=20,b1=t1+(H-60)*0.55,t2=b1+30,b2=H-22;let h='';LC.clear(W);LC.set('echo',X0,t1,X1-X0,b1-t1);
    // echo response
    const mid=(t1+b1)/2;h+=`<rect x="${X0}" y="${t1}" width="${X1-X0}" height="${b1-t1}" fill="#ffffff" stroke="#d2c6af"/><line x1="${X0}" x2="${X1}" y1="${mid}" y2="${mid}" stroke="#c9bda6"/>`;
    h+=`<text x="${X0+6}" y="${t1+13}" font-size="10.5" fill="#776d60">${T('クリック1回へのこだま（上＝L、下＝R）。縦の点線＝Time の間隔','Echoes of one click (above = L, below = R). Dotted lines = every Time')}</text>`;
    if(resp){const n=resp.l.length,tmax=n/resp.fs,tx=t=>X0+t/tmax*(X1-X0);LC.set('echo',X0,t1,X1-X0,b1-t1,ms=>tx(ms/1000));const A=(b1-t1)/2-14,px=Math.max(1,Math.floor(n/(X1-X0)));
      for(let k=1;k*S.time/1000<tmax&&k<60;k++){const x=tx(k*S.time/1000);if(S.time>=20)h+=`<line x1="${x}" x2="${x}" y1="${t1}" y2="${b1}" stroke="#e7dfcf" stroke-dasharray="2 3"/>`;}
      for(const [arr,sg] of [[resp.l,-1],[resp.r,1]]){let p='';for(let i=0;i<n;i+=px){let m=0;for(let j=i;j<Math.min(n,i+px);j++)m=Math.max(m,Math.abs(arr[j]));p+=`${p?'L':'M'}${tx(i/resp.fs).toFixed(1)} ${(mid+sg*Math.min(1,m)*A).toFixed(1)} `;}h+=`<path d="${p}" fill="none" stroke="${sg<0?'#2b2722':'#2f5d8a'}" stroke-width="1.2"/>`;}
      for(const t of [0,0.25,0.5,1,1.5,2])if(t<tmax)h+=`<text x="${tx(t)}" y="${b1+12}" font-size="9.5" text-anchor="middle" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${t*1000} ms</text>`;}
    // frequency response
    const fx=f=>X0+Math.log(f/20)/Math.log(1000)*(X1-X0),dy=d=>t2+(12-Math.max(-24,Math.min(12,d)))/36*(b2-t2);LC.set('freq',X0,t2,X1-X0,b2-t2,fx);
    for(const d of [12,0,-12,-24])h+=`<line x1="${X0}" x2="${X1}" y1="${dy(d)}" y2="${dy(d)}" stroke="${d?'#eee7d8':'#c9bda6'}"/><text x="${X0-6}" y="${dy(d)+3}" font-size="9.5" text-anchor="end" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${d>0?'+':''}${d}</text>`;
    for(const f of [50,100,200,500,1000,2000,5000,10000])h+=`<text x="${fx(f)}" y="${b2+12}" font-size="9.5" text-anchor="middle" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${fHz(f).replace(' ','')}</text>`;
    // per pixel column: min and max over finely sampled frequencies, so dense teeth become a band, not noise
    const cols=Math.max(100,Math.round((X1-X0)/2)),sub=Math.min(60,Math.max(4,Math.ceil(S.time*0.6))),lo=[],hi=[];
    for(let c=0;c<cols;c++){let mn=1e9,mx=-1e9;for(let k=0;k<sub;k++){const f=20*Math.pow(1000,(c+k/sub)/cols),v=20*Math.log10(fresp(f)+1e-9);if(v<mn)mn=v;if(v>mx)mx=v;}lo.push(mn);hi.push(mx);}
    const cx=c=>X0+(c+0.5)/cols*(X1-X0);let p='';
    if(S.time<=12){const N=1500;for(let i=0;i<N;i++){const f=20*Math.pow(1000,i/(N-1));p+=`${i?'L':'M'}${fx(f).toFixed(1)} ${dy(20*Math.log10(fresp(f)+1e-9)).toFixed(1)} `;}h+=`<path d="${p}" fill="none" stroke="#a5472a" stroke-width="1.6"/>`;}
    else{for(let c=0;c<cols;c++)p+=`${c?'L':'M'}${cx(c).toFixed(1)} ${dy(hi[c]).toFixed(1)} `;for(let c=cols-1;c>=0;c--)p+=`L${cx(c).toFixed(1)} ${dy(lo[c]).toFixed(1)} `;h+=`<path d="${p}Z" fill="#a5472a" fill-opacity="0.22" stroke="#a5472a" stroke-width="0.8"/><text x="${X1-6}" y="${t2+16}" text-anchor="end" font-size="10.5" fill="#a5472a">${T('山と谷が細かすぎて帯に見える（耳には「こだま」として聞こえる）','Peaks and notches too dense: drawn as a band (heard as echoes)')}</text>`;}
    h+=`<text x="${X0+6}" y="${t2-6}" font-size="10.5" fill="#a5472a">${T('元の音＋ディレイを足した周波数特性（短い Time ほど山と谷が粗く並ぶ＝コムフィルター）','Response of dry + delay (shorter Time = wider peaks and notches: a comb filter)')}</text>`;
    svg.innerHTML=h;}
  function now(){let t=`Time <b>${KD.time.fmt(S.time)}</b>${S.time<30?T('（約 '+Math.round(1000/S.time)+' Hz ごとに山と谷）',' (peaks every '+Math.round(1000/S.time)+' Hz)'):''} / Feedback <b>${Math.round(S.fb*100)}%</b> / ${S.mode==='tape'?T('テープ風','Tape-like'):T('デジタル','Digital')}${S.pp?' / Ping-pong':''}`;
    if(resp&&S.fb>0&&S.time>=20){const k=Math.round(S.time/1000*resp.fs),a=x=>{let m=0;for(let j=Math.max(0,x-40);j<Math.min(resp.l.length,x+40);j++)m=Math.max(m,Math.abs(resp.l[j]),Math.abs(resp.r[j]));return m;};const e1=a(k),e2=a(2*k);if(e1>0&&e2>0)t+=`<br>${T('こだま1回ごとに','Each repeat')} <b>${(20*Math.log10(e2/e1)).toFixed(1)} dB</b>`;}
    if(playing&&S.mode==='tape'&&Math.abs(cur-S.time)>0.5)t+=`<br>${T('いまの遅れ','Delay now')} <b>${cur.toFixed(0)} ms</b> ${T('（目標へ移動中＝ピッチが動く）','(gliding = pitch bends)')}`;
    if(S.byp)t+=T('　<b>Bypass 中</b>','  <b>Bypassed</b>');
    $('#y-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  function changed(){ui();post();if(ctx)setSrc();if(!kd)calc();else if(!playing)draw();now();}
  let kd=null;
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k;kd={id,y:e.clientY,r:norm(KD[id],S[id])};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;KD[kd.id].set(denorm(KD[kd.id],kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180)));changed();});
  addEventListener('pointerup',()=>{if(kd){kd=null;calc();}});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];d.set(denorm(d,norm(d,S[id])-Math.sign(e.deltaY)*0.01));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];d.set(denorm(d,norm(d,S[id])+s*0.01));changed();root.querySelector(`[data-k="${id}"] svg`).focus();});
  root.addEventListener('click',e=>{let b;if(b=e.target.closest('[data-md]')){S.mode=b.dataset.md;changed();}else if(b=e.target.closest('[data-pp]')){S.pp=!S.pp;changed();}});
  $('#y-src').addEventListener('change',e=>{S.src=e.target.value;changed();});
  $('#y-byp').addEventListener('click',()=>{S.byp=!S.byp;changed();});
  $('#y-play').addEventListener('click',()=>toggle());
  $('#y-reset').addEventListener('click',()=>step&&apply(step));
  addEventListener('resize',()=>{if(!playing)draw();});
  function apply(st){step=st;S={...DEF,...(st.state||{}),hot:st.hot||[]};changed();}
  self.__dl={get st(){return S},changed,get resp(){return resp},get cur(){return cur}};
  return {read:()=>({...S}),apply,toggle,locate:LC.locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.dly={mount};
})();
