// Study Note — delivery panel (Mastering advanced 8 dither, 9 codec, 10 sample-rate conversion).
// Spectrum of the output, with markers for the codec band limit or the new Nyquist. On the right: the noise
// floor (dither) or sample peak / true peak before and after the conversion (codec, src).
(function(){
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const sdB=v=>(v>0?'+':v<0?'−':'±')+Math.abs(Math.round(v*10)/10).toFixed(1)+' dB';
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja,MODE=C.mode||'dither';
  const DEF={dither:{src:'tone',f:1000,vol:-60,fade:false,sweep:false,bits:16,dith:'none',mon:0,lis:'out',byp:false},
    codec:{src:'in',gain:9,ceil:-0.1,lp:16000,byp:false},
    src:{src:'in',f:1000,vol:-6,sweep:false,gain:9,ceil:-0.1,rate:44100,srcq:'sinc',byp:false}}[MODE];
  let S={...DEF,hot:[]},step=null,ctx=null,node=null,an=null,fd=null,stems=null,bsrc=null,playing=false,raf=0,last=null,hold=null,holdT=0;
  const SRCN={tone:T('テスト音','Test tone'),in:T('2MIX（4トラックのミックス）','2-mix (4-track mix)')};
  root.innerHTML=`
  <div class="sn-bar"><h2>${{dither:T('ビット深度とディザ','Bit depth and dither'),codec:T('配信の変換（コーデック）とピーク','Streaming encode (codec) and peaks'),src:T('サンプリングレート変換','Sample-rate conversion')}[MODE]}</h2>
    <button class="sn-btn pri" id="b-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="b-byp" type="button" aria-pressed="false" title="${T('変換する前と比べる','Compare with the unconverted sound')}">Bypass</button>
    ${MODE==='codec'?'':`<select id="b-src" aria-label="${T('音源','Source')}">${Object.keys(SRCN).map(k=>`<option value="${k}">${SRCN[k]}</option>`).join('')}</select>`}
    <span class="sn-sp"></span>
    <button class="sn-btn" id="b-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-hint" id="b-hint">${T('▶ 再生（スペースキー）で音を出します。音量に注意してください。','Press ▶ Play (space). Mind your volume.')}</div>
  <div class="sn-disp mx"><svg id="b-g" aria-label="${T('スペクトラム','Spectrum')}"></svg></div>
  <div class="sn-strip">
    <div class="sn-grp"><small>${MODE==='dither'?'Source / Monitor':'Master'}</small><div class="sn-knobs" id="b-k"></div><div id="b-chk"></div></div>
    <div class="sn-grp"><small>${{dither:'Bit depth',codec:T('帯域（目安）','Band limit (rough)'),src:T('変換先','Convert to')}[MODE]}</small><div class="sn-bands" id="b-o1"></div></div>
    <div class="sn-grp"><small>${{dither:'Dither',codec:'',src:T('変換の質','Quality')}[MODE]}</small><div class="sn-bands" id="b-o2"></div></div>
    <div class="sn-now" id="b-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#b-g');
  const KD={vol:{lab:T('音量','Level'),min:-100,max:0,fmt:v=>(v<0?'−':'')+Math.abs(v)+' dBFS',set:v=>Math.round(v)},
    mon:{lab:T('モニター','Monitor'),min:0,max:60,fmt:v=>'+'+v+' dB',set:v=>Math.round(v)},
    f:{lab:'Freq',min:100,max:20000,log:1,fmt:fHz,set:v=>Math.round(v/10)*10},
    gain:{lab:'Gain',min:0,max:12,fmt:v=>'+'+v.toFixed(1)+' dB',set:v=>Math.round(v*2)/2},
    ceil:{lab:'Ceiling',min:-3,max:0,fmt:v=>(v<0?'−':'')+Math.abs(v).toFixed(1)+' dB',set:v=>Math.round(v*10)/10}};
  const KN={dither:['vol','f','mon'],codec:['gain','ceil'],src:['gain','ceil']}[MODE];
  const O1={dither:[[24,'24 bit'],[16,'16 bit'],[12,'12 bit'],[8,'8 bit']],codec:[[0,T('なし（WAV）','None (WAV)')],[20000,T('〜20 kHz（高ビットレート）','~20 kHz (high bitrate)')],[16000,T('〜16 kHz（128 kbps 前後）','~16 kHz (around 128 kbps)')],[11000,T('〜11 kHz（低ビットレート）','~11 kHz (low bitrate)')]],
    src:[[44100,'44.1 kHz'],[32000,'32 kHz'],[22050,'22.05 kHz']]}[MODE];
  const O2={dither:[['none',T('なし（丸めるだけ）','None (round only)')],['tpdf','TPDF'],['shaped',T('TPDF＋ノイズシェーピング','TPDF + noise shaping')]],codec:[],
    src:[['lin',T('直線補間（フィルターなし）','Linear (no filter)')],['sinc',T('高品質（ローパスあり）','High quality (low-pass)')]]}[MODE];
  const K1={dither:'bits',codec:'lp',src:'rate'}[MODE],K2={dither:'dith',src:'srcq'}[MODE];
  const norm=(d,v)=>d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.set(d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min));};
  function knobSVG(r){if(self.SN_KNOB)return SN_KNOB(r);const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  const tone=()=>S.src==='tone';
  function ui(){
    $('#b-k').innerHTML=KN.map(id=>{const d=KD[id],dim=(id==='vol'||id==='f')&&!tone()||id==='f'&&S.sweep;return `<div class="sn-knob ${S.hot.includes(id)?'hot':''} ${dim?'dim':''}" data-k="${id}">${knobSVG(norm(d,S[id]))}<label>${d.lab}</label><span class="val">${d.fmt(S[id])}</span></div>`;}).join('');
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const d=KD[el.parentNode.dataset.k];el.setAttribute('aria-label',d.lab);el.setAttribute('aria-valuetext',d.fmt(S[el.parentNode.dataset.k]));});
    let ck='';if(MODE==='dither')ck=`<label class="sn-dyn ${S.hot.includes('fade')?'hot':''}"><input type="checkbox" data-ck="fade" ${S.fade?'checked':''}> ${T('フェードアウト（8 秒で −60 dB）','Fade out (−60 dB in 8 s)')}</label><label class="sn-dyn ${S.hot.includes('lis')?'hot':''}"><input type="checkbox" data-ck="lis" ${S.lis==='err'?'checked':''}> ${T('足された誤差だけ聴く','Hear only the added error')}</label>`;
    if(MODE==='src')ck=`<label class="sn-dyn ${S.hot.includes('sweep')?'hot':''}"><input type="checkbox" data-ck="sweep" ${S.sweep?'checked':''} ${tone()?'':'disabled'}> ${T('テスト音をスイープ（200 Hz→20 kHz）','Sweep the tone (200 Hz→20 kHz)')}</label>`;
    $('#b-chk').innerHTML=ck;
    $('#b-o1').innerHTML=O1.map(([k,l])=>`<button type="button" class="sn-btn ${S.hot.includes(K1)?'hot':''}" data-o1="${k}" aria-pressed="${S[K1]===k}">${l}</button>`).join('');
    $('#b-o2').innerHTML=O2.map(([k,l])=>`<button type="button" class="sn-btn ${S.hot.includes(K2)?'hot':''}" data-o2="${k}" aria-pressed="${S[K2]===k}">${l}</button>`).join('');
    $('#b-o2').parentNode.style.display=O2.length?'':'none';
    const sel=$('#b-src');if(sel){sel.value=S.src;sel.classList.toggle('hot',S.hot.includes('src'));}
    $('#b-byp').setAttribute('aria-pressed',S.byp);}
  function mixBuf(){const st=stems,b=ctx.createBuffer(2,st.len,st.sr);for(let c=0;c<2;c++){const o=b.getChannelData(c);for(const [k,g] of [['drums',0.6],['bass',0.4],['keys',0.3],['lead',0.4]]){const s=st[k].getChannelData(c);for(let i=0;i<st.len;i++)o[i]+=s[i]*g;}}return b;}
  function post(){if(!node)return;node.port.postMessage({mode:MODE,...S,hot:undefined,src:S.src});setSrc();}
  let cur=null;function setSrc(){const k=S.src==='in'?'in':null;if(k===cur)return;cur=k;if(bsrc){try{bsrc.stop();}catch(e){}bsrc.disconnect();bsrc=null;}
    if(k){bsrc=ctx.createBufferSource();bsrc.buffer=mixBuf();bsrc.loop=true;bsrc.connect(node);bsrc.start();}}
  function changed(){hold=null;ui();post();now();if(!playing)draw();}
  let kd=null;
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k;kd={id,y:e.clientY,r:norm(KD[id],S[id])};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;S[kd.id]=denorm(KD[kd.id],kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180));changed();});
  addEventListener('pointerup',()=>{kd=null;});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];S[id]=denorm(d,norm(d,S[id])-Math.sign(e.deltaY)*0.01);changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];S[id]=denorm(d,norm(d,S[id])+s*0.01);changed();root.querySelector(`[data-k="${id}"] svg`).focus();});
  root.addEventListener('dblclick',e=>{const k=e.target.closest('.sn-knob svg');if(!k||!step)return;const id=k.parentNode.dataset.k;S[id]={...DEF,...(step.state||{})}[id];changed();});
  root.addEventListener('click',e=>{let b;
    if((b=e.target.closest('[data-o1]'))){const v=b.dataset.o1;S[K1]=isNaN(+v)?v:+v;changed();}
    else if((b=e.target.closest('[data-o2]'))){S[K2]=b.dataset.o2;changed();}});
  root.addEventListener('change',e=>{const c=e.target.closest('[data-ck]');if(!c)return;const k=c.dataset.ck;if(k==='lis')S.lis=c.checked?'err':'out';else S[k]=c.checked;changed();});
  const sel=$('#b-src');if(sel)sel.addEventListener('change',e=>{S.src=e.target.value;if(S.src==='in')S.sweep=false;changed();});
  $('#b-byp').addEventListener('click',()=>{S.byp=!S.byp;changed();});
  $('#b-reset').addEventListener('click',()=>step&&apply(step));
  $('#b-play').addEventListener('click',()=>toggle());
  async function start(){
    if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();await ctx.audioWorklet.addModule('/note-kit/engines/bits-worklet.js');stems=SNStems.make(ctx);
      node=new AudioWorkletNode(ctx,'sn-bits',{numberOfInputs:1,outputChannelCount:[2]});an=ctx.createAnalyser();an.fftSize=16384;an.smoothingTimeConstant=0.7;an.minDecibels=-200;an.maxDecibels=0;fd=new Float32Array(an.frequencyBinCount);
      node.connect(an);an.connect(SNMon.out(ctx,SNMon.pageTrim()));node.port.onmessage=e=>{last=e.data;const t=performance.now();
        if(!hold||t-holdT>3000){hold={...e.data};holdT=t;}else for(const k of ['pkA','tpA','pkB','tpB','ov'])hold[k]=Math.max(hold[k],e.data[k]);hold.noise=e.data.noise;hold.sig=e.data.sig;};}
    post();await ctx.resume();playing=true;$('#b-play').innerHTML='■ '+T('停止','Stop');$('#b-play').classList.add('on');$('#b-hint').style.visibility='hidden';loop();}
  function stop(){if(ctx)ctx.suspend();playing=false;cancelAnimationFrame(raf);$('#b-play').innerHTML='▶ '+T('再生','Play');$('#b-play').classList.remove('on');draw();now();}
  function toggle(){playing?stop():start();}
  function loop(){draw();now();raf=requestAnimationFrame(loop);}
  const LC=SNLOC(svg);
  function draw(){const r=svg.getBoundingClientRect(),W=Math.max(320,r.width),H=Math.max(220,r.height);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const fs=ctx?ctx.sampleRate:48000,side=MODE==='dither'?0:190,X0=44,X1=W-14-side,top=28,bot=H-26,FL=MODE==='dither'?-180:-140,
      fx=f=>X0+Math.log(f/20)/Math.log((fs/2)/20)*(X1-X0),dy=d=>top+(-Math.max(FL,Math.min(0,d)))/(-FL)*(bot-top);
    let h='';LC.clear(W);LC.set('spec',X0,top,X1-X0,bot-top,fx);if(side){const sx=X1+28;LC.set('pkA',sx-4,top+6,side-32,60);LC.set('pkB',sx-4,top+76,side-32,60);LC.set('sA',sx-4,top+6,side-32,28);LC.set('tA',sx-4,top+36,side-32,28);LC.set('sB',sx-4,top+76,side-32,28);LC.set('tB',sx-4,top+106,side-32,28);}
    for(let d=0;d>=FL;d-=20)h+=`<line x1="${X0}" x2="${X1}" y1="${dy(d)}" y2="${dy(d)}" stroke="#eee7d8"/><text x="${X0-6}" y="${dy(d)+3}" font-size="10" text-anchor="end" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${d}</text>`;
    for(const f of [50,100,200,500,1000,2000,5000,10000,20000])if(f<fs/2)h+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="${top}" y2="${bot}" stroke="#eee7d8"/><text x="${fx(f)}" y="${bot+14}" font-size="10" text-anchor="middle" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${fHz(f).replace(' ','')}</text>`;
    const mk=(f,lab)=>{if(f>20&&f<fs/2)h+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="${top}" y2="${bot}" stroke="#a5472a" stroke-dasharray="3 3"/><text x="${fx(f)-4}" y="${top+12}" font-size="10" text-anchor="end" fill="#a5472a">${lab}</text>`;};
    if(MODE==='codec'&&S.lp&&!S.byp)mk(S.lp,T('帯域の上限','Band limit')+' '+fHz(S.lp));
    if(MODE==='src'&&!S.byp)mk(S.rate/2,T('変換後のナイキスト','New Nyquist')+' '+fHz(S.rate/2));
    if(MODE==='dither'&&!S.byp){const lsb=20*Math.log10(Math.pow(2,-(S.bits-1)));h+=`<text x="${X1-4}" y="${top-8}" font-size="10" text-anchor="end" fill="#a5472a">${T('1 LSB（いちばん小さい段）','1 LSB (smallest step)')} ${lsb.toFixed(0)} dBFS</text>`;}
    if(an&&playing){an.getFloatFrequencyData(fd);const bw=fs/an.fftSize,off=MODE==='dither'?-S.mon:(MODE==='codec'||MODE==='src'?6:0);let p='';
      for(let px=X0;px<=X1;px+=1.5){const f1=20*Math.pow((fs/2)/20,(px-X0)/(X1-X0)),f2=20*Math.pow((fs/2)/20,(px+1.5-X0)/(X1-X0));let m=-300;for(let b=Math.floor(f1/bw);b<=Math.max(Math.floor(f1/bw),Math.floor(f2/bw))&&b<fd.length;b++)if(fd[b]>m)m=fd[b];p+=(p?' L':'M')+px.toFixed(1)+' '+dy(m+off).toFixed(1);}
      h+=`<path d="${p}" fill="none" stroke="#2b2722" stroke-width="1.2"/>`;}
    h+=`<text x="${X0}" y="${top-10}" font-size="10.5" fill="#776d60">${MODE==='dither'?T('出力のスペクトラム（モニターの持ち上げ分を引いた dBFS）','Output spectrum (dBFS, monitor gain removed)'):T('出力のスペクトラム','Output spectrum')}</text>`;
    if(side){const sx=X1+28,bw2=side-40,m=hold,row=(y,lab,v,warn)=>{const vv=v==null?null:v;const w=vv==null?0:Math.max(0,Math.min(1,(vv+12)/14));
        return `<text x="${sx}" y="${y}" font-size="10.5" fill="#776d60">${lab}</text><rect x="${sx}" y="${y+5}" width="${bw2}" height="10" fill="#f1ebdd" stroke="#e2d8c4"/><rect x="${sx}" y="${y+5}" width="${bw2*w}" height="10" fill="${warn?'#a5472a':'#6f6658'}"/><line x1="${sx+bw2*(12/14)}" x2="${sx+bw2*(12/14)}" y1="${y+2}" y2="${y+18}" stroke="#a5472a"/><text x="${sx+bw2}" y="${y}" font-size="11" text-anchor="end" font-family="IBM Plex Mono,monospace" fill="#2b2722">${vv==null?'—':(vv>0?'+':'')+vv.toFixed(1)}</text>`;};
      const A=MODE==='codec'?T('変換前','Before'):T('変換前','Before'),B=MODE==='codec'?T('変換後（デコード）','After (decoded)'):T('変換後','After');
      h+=`<text x="${sx}" y="${top}" font-size="11" fill="#2b2722" font-weight="700">${T('ピーク（dBFS / dBTP）','Peaks (dBFS / dBTP)')}</text>`;
      h+=row(top+22,A+' Sample',m&&m.pkA,m&&m.pkA>-0.05)+row(top+52,A+' True',m&&m.tpA,m&&m.tpA>0)+row(top+92,B+' Sample',S.byp?null:m&&m.pkB,m&&m.pkB>0)+row(top+122,B+' True',S.byp?null:m&&m.tpB,m&&m.tpB>0);
      h+=`<text x="${sx}" y="${top+166}" font-size="10.5" fill="#776d60">${T('赤い縦線＝0 dBFS','Red line = 0 dBFS')}</text>`;
      if(m&&!S.byp)h+=`<text x="${sx}" y="${top+184}" font-size="11" fill="${m.ov>0?'#a5472a':'#2b2722'}">${T('0 dBFS を越えたサンプル','Samples over 0 dBFS')} ${Math.round(m.ov)} ${T('/秒','/s')}</text>`;}
    svg.innerHTML=h;}
  function now(){const m=hold;let t='';
    if(MODE==='dither'){t=S.byp?T('<b>Bypass 中</b>（32 bit 浮動小数点のまま）','<b>Bypassed</b> (32-bit float)'):`<b>${S.bits} bit</b> / ${O2.find(o=>o[0]===S.dith)[1]}${S.lis==='err'?T('　<b>誤差だけ</b>','  <b>error only</b>'):''}`;
      t+=`　${T('モニター','Monitor')} <b>+${S.mon} dB</b>`;
      if(m&&playing&&!S.byp)t+=`<br>${T('足された誤差（ノイズ）','Added error (noise)')} <b>${m.noise.toFixed(0)} dBFS</b>${tone()?`　${T('信号','Signal')} <b>${m.sig.toFixed(0)} dBFS</b>`:''}`;
      t+=`<br>${T('理論値：誤差の大きさは 1 段の約 1/√12。16 bit で約 −101 dBFS、ディザを足すと約 −96 dBFS','Theory: error ≈ 1 step/√12: about −101 dBFS at 16 bit, about −96 dBFS with TPDF dither')}`;}
    else{t=MODE==='codec'?`Gain <b>+${S.gain} dB</b> → Ceiling <b>${KD.ceil.fmt(S.ceil)}</b> → ${S.byp?T('<b>変換なし</b>','<b>no encode</b>'):O1.find(o=>o[0]===S.lp)[1]}`:
        `${tone()?T('テスト音','Test tone')+(S.sweep?T(' スイープ',' sweep'):' '+fHz(S.f)):'2MIX → Gain <b>+'+S.gain+' dB</b> → Ceiling <b>'+KD.ceil.fmt(S.ceil)+'</b>'} → ${S.byp?T('<b>変換なし</b>','<b>no conversion</b>'):'<b>'+fHz(S.rate)+'</b>'+T('（',' (')+O2.find(o=>o[0]===S.srcq)[1]+T('）',')')}`;
      if(m&&playing&&!S.byp)t+=`<br>${T('変換前','Before')} True peak <b>${m.tpA.toFixed(1)}</b> → ${T('変換後','after')} Sample <b>${m.pkB.toFixed(1)}</b> / True <b>${m.tpB.toFixed(1)} dBTP</b>`;
      t+=`<br>${T('音量は聴きやすいよう −6 dB 下げて出しています（測定は下げる前）','Played 6 dB down for comfort (measured before that)')}`;}
    $('#b-now').innerHTML=`<small>${T('いまの状態','Now')}</small>${t}`;}
  function apply(st){step=st;S={...DEF,...(st.state||{}),hot:st.hot||[]};changed();}
  self.__bt={get S(){return S},changed,get hold(){return hold},get ctx(){return ctx}};
  addEventListener('resize',()=>{if(!playing)draw();});
  return {read:()=>({...S}),apply,toggle,locate:LC.locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.bits={mount};
})();
