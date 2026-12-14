// Study Note — aliasing panel. A test tone through a clipper at 1x–8x oversampling. The spectrum shows
// real harmonics (gold ticks) and where harmonics above Nyquist fold back as aliases (red ticks).
(function(){
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const SHAPES={none:['クリップなし','Clean'],soft:['ソフト（tanh）','Soft (tanh)'],hard:['ハード','Hard']};
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja;
  const DEF={f:4000,sweep:false,drive:12,shape:'hard',os:1,vol:-12};
  let S={...DEF,hot:[]},step=null,ctx=null,node=null,an=null,playing=false,raf=0,fd=null,sweepF=0,meas=null;
  root.innerHTML=`
  <div class="sn-bar"><h2>${T('クリッパーとオーバーサンプリング','Clipper and oversampling')}</h2>
    <button class="sn-btn pri" id="a-play" type="button">▶ ${T('再生','Play')}</button>
    <span class="sn-sp"></span>
    <button class="sn-btn" id="a-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp mx"><svg id="a-g" aria-label="${T('スペクトラム','Spectrum')}"></svg><canvas id="a-c" style="position:absolute;display:none;pointer-events:none"></canvas><div class="sn-hint" id="a-hint">${T('▶ 再生（スペースキー）でテスト音を出します。音量に注意してください。','Press ▶ Play (space) for the test tone. Mind your volume.')}</div></div>
  <div class="sn-strip">
    <div class="sn-grp"><small>Tone</small><div class="sn-knobs" id="a-k1"></div><label class="sn-dyn"><input type="checkbox" id="a-sw"> ${T('スイープ（200 Hz→12 kHz）','Sweep (200 Hz→12 kHz)')}</label></div>
    <div class="sn-grp"><small>Clipper</small><div class="sn-bands" id="a-shape"></div></div>
    <div class="sn-grp"><small>Oversampling</small><div class="sn-bands" id="a-os"></div></div>
    <div class="sn-now" id="a-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#a-g'),cv=$('#a-c');let G=null;
  const KD={f:{lab:'Freq',min:100,max:12000,log:1,fmt:fHz,set:v=>Math.round(v/10)*10},drive:{lab:'Drive',min:0,max:30,fmt:v=>'+'+v+' dB',set:v=>Math.round(v)},vol:{lab:'Volume',min:-40,max:0,fmt:v=>'−'+Math.abs(v)+' dB',set:v=>Math.round(v)}};
  const norm=(d,v)=>d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.set(d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min));};
  function knobSVG(r){const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  function ui(){
    $('#a-k1').innerHTML=['f','drive','vol'].map(id=>{const d=KD[id];return `<div class="sn-knob ${S.hot.includes(id)?'hot':''} ${id==='f'&&S.sweep?'dim':''}" data-k="${id}">${knobSVG(norm(d,S[id]))}<label>${d.lab}</label><span class="val">${d.fmt(S[id])}</span></div>`;}).join('');
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const d=KD[el.parentNode.dataset.k];el.setAttribute('aria-label',d.lab);el.setAttribute('aria-valuetext',d.fmt(S[el.parentNode.dataset.k]));});
    $('#a-sw').checked=S.sweep;$('#a-sw').parentNode.classList.toggle('hot',S.hot.includes('sweep'));
    $('#a-shape').innerHTML=Object.keys(SHAPES).map(k=>`<button type="button" class="sn-btn ${S.hot.includes('shape')?'hot':''}" data-st="${k}" aria-pressed="${S.shape===k}">${SHAPES[k][L==='en'?1:0]}</button>`).join('');
    $('#a-os').innerHTML=[1,2,4,8].map(k=>`<button type="button" class="sn-btn ${S.hot.includes('os')?'hot':''}" data-st="${k}" aria-pressed="${S.os===k}">${k}x${k===1?T('（なし）',' (off)'):''}</button>`).join('');}
  function post(){if(node)node.port.postMessage({f:S.f,sweep:S.sweep,drive:S.drive,shape:S.shape,os:S.os,vol:S.vol});}
  function changed(){ui();post();now();if(!playing)draw();}
  let kd=null;
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k;kd={id,y:e.clientY,r:norm(KD[id],S[id])};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;S[kd.id]=denorm(KD[kd.id],kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180));changed();});
  addEventListener('pointerup',()=>{kd=null;});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];S[id]=denorm(d,norm(d,S[id])-Math.sign(e.deltaY)*0.01);changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];S[id]=denorm(d,norm(d,S[id])+s*0.01);changed();root.querySelector(`[data-k="${id}"] svg`).focus();});
  root.addEventListener('dblclick',e=>{const k=e.target.closest('.sn-knob svg');if(!k||!step)return;const id=k.parentNode.dataset.k;S[id]={...DEF,...(step.state||{})}[id];changed();});
  $('#a-shape').addEventListener('click',e=>{const b=e.target.closest('[data-st]');if(b){S.shape=b.dataset.st;changed();}});
  $('#a-os').addEventListener('click',e=>{const b=e.target.closest('[data-st]');if(b){S.os=+b.dataset.st;changed();}});
  $('#a-sw').addEventListener('change',e=>{S.sweep=e.target.checked;changed();});
  $('#a-reset').addEventListener('click',()=>step&&apply(step));
  $('#a-play').addEventListener('click',()=>toggle());
  async function start(){
    if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();await ctx.audioWorklet.addModule('/note-kit/engines/alias-worklet.js');
      node=new AudioWorkletNode(ctx,'sn-alias',{numberOfInputs:0,outputChannelCount:[2]});an=ctx.createAnalyser();an.fftSize=16384;an.smoothingTimeConstant=0.6;an.minDecibels=-140;an.maxDecibels=0;
      fd=new Float32Array(an.frequencyBinCount);node.connect(an);an.connect(ctx.destination);node.port.onmessage=e=>{sweepF=e.data.f;};}
    post();await ctx.resume();playing=true;$('#a-play').innerHTML='■ '+T('停止','Stop');$('#a-play').classList.add('on');$('#a-hint').style.display='none';loop();}
  function stop(){if(ctx)ctx.suspend();playing=false;cancelAnimationFrame(raf);$('#a-play').innerHTML='▶ '+T('再生','Play');$('#a-play').classList.remove('on');draw();now();}
  function toggle(){playing?stop():start();}
  function loop(){draw();now();raf=requestAnimationFrame(loop);}
  // Harmonic k of f lands at k·f; above Nyquist it folds: |((k·f + fs/2) mod fs) − fs/2|
  const fold=(x,fs)=>Math.abs(((x+fs/2)%fs+fs)%fs-fs/2);
  function lines(f,fs){const H=[],A=[],odd=S.shape!=='none';if(!odd)return {H:[f],A:[]};for(let k=1;k*f<fs*3&&k<400;k+=2){const x=k*f;if(x<fs/2)H.push(x);else A.push(fold(x,fs));}return {H,A};}
  function draw(){
    const r=svg.getBoundingClientRect(),W=Math.max(300,r.width),Hh=Math.max(200,r.height);svg.setAttribute('viewBox',`0 0 ${W} ${Hh}`);
    const fs=ctx?ctx.sampleRate:48000,X0=44,X1=W-14,top=30,bot=Hh-28,fx=f=>X0+Math.log(f/20)/Math.log((fs/2)/20)*(X1-X0),dy=d=>top+(-Math.max(-120,Math.min(0,d)))/120*(bot-top);
    let h='';
    for(const d of [0,-20,-40,-60,-80,-100,-120])h+=`<line x1="${X0}" x2="${X1}" y1="${dy(d)}" y2="${dy(d)}" stroke="#e7dfcf"/><text x="${X0-6}" y="${dy(d)+3}" font-size="10" text-anchor="end" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${S.sweep?'':d}</text>`;
    for(const f of [50,100,200,500,1000,2000,5000,10000,20000])if(f<fs/2)h+=`<line x1="${fx(f)}" x2="${fx(f)}" y1="${top}" y2="${bot}" stroke="#eee7d8"/><text x="${fx(f)}" y="${bot+14}" font-size="10" text-anchor="middle" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${fHz(f).replace(' ','')}</text>`;
    h+=`<line x1="${X1}" x2="${X1}" y1="${top}" y2="${bot}" stroke="#a5472a" stroke-dasharray="3 3"/><text x="${X1-4}" y="${top-6}" font-size="10" text-anchor="end" fill="#a5472a">${T('ナイキスト','Nyquist')} ${fHz(fs/2)}</text>`;
    const f0=S.sweep?(sweepF||200):S.f;
    if(!S.sweep&&S.shape!=='none'){const {H,A}=lines(f0,fs);
      for(const x of A)if(x>20)h+=`<line x1="${fx(x)}" x2="${fx(x)}" y1="${top-2}" y2="${top+8}" stroke="#a5472a" stroke-width="1.5"/>`;
      for(const x of H)if(x>20)h+=`<line x1="${fx(x)}" x2="${fx(x)}" y1="${top-2}" y2="${top+8}" stroke="#b08a2e" stroke-width="2"/>`;}
    meas=null;G={X0,X1,top,bot,fs};
    if(S.sweep){cv.style.display='block';const rr=svg.getBoundingClientRect(),sc=rr.width/W;cv.style.left=(X0*sc)+'px';cv.style.top=((top+40)*sc)+'px';cv.style.width=((X1-X0)*sc)+'px';cv.style.height=((bot-top-40)*sc)+'px';
      const cw=Math.round(X1-X0),ch=Math.round(bot-top-40);if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch;}
      h+=`<text x="${X0+8}" y="${top+26}" font-size="12" fill="#a5472a">${T('下の図：上が今、下へ流れる（約 8 秒）。右へ上がる線が本来の音、左へ下がる線が折り返し','Below: newest at the top, flowing down (about 8 s). Lines moving right are the real tones; lines moving left are aliases')}</text>`;}
    else cv.style.display='none';
    if(an&&playing){an.getFloatFrequencyData(fd);const bw=fs/an.fftSize;let p='';
      for(let px=X0;px<=X1;px+=1.5){const f1=20*Math.pow((fs/2)/20,(px-X0)/(X1-X0)),f2=20*Math.pow((fs/2)/20,(px+1.5-X0)/(X1-X0));let m=-200;for(let b=Math.floor(f1/bw);b<=Math.max(Math.floor(f1/bw),Math.floor(f2/bw))&&b<fd.length;b++)if(fd[b]>m)m=fd[b];p+=(p?' L':'M')+px.toFixed(1)+' '+dy(m).toFixed(1);}
      if(S.sweep){const c=cv.getContext('2d'),cw=cv.width,ch=cv.height;c.drawImage(cv,0,0,cw,ch-1,0,1,cw,ch-1);const row=c.createImageData(cw,1);
        for(let x=0;x<cw;x++){const f1=20*Math.pow((fs/2)/20,x/cw),f2=20*Math.pow((fs/2)/20,(x+1)/cw);let m=-200;for(let b=Math.floor(f1/bw);b<=Math.max(Math.floor(f1/bw),Math.floor(f2/bw))&&b<fd.length;b++)if(fd[b]>m)m=fd[b];
          const t=Math.pow(Math.max(0,Math.min(1,(m+105)/75)),0.8);const o=x*4;row.data[o]=251-t*208;row.data[o+1]=248-t*209;row.data[o+2]=240-t*206;row.data[o+3]=255;}
        c.putImageData(row,0,0);}
      else h+=`<path d="${p}" fill="none" stroke="#2b2722" stroke-width="1.2"/>`;
      if(!S.sweep&&S.shape!=='none'){const {H,A}=lines(f0,fs),pw=x=>{const b=Math.round(x/bw);let s=0;for(let j=b-3;j<=b+3;j++)if(j>0&&j<fd.length)s+=Math.pow(10,fd[j]/10);return s;};
        let ph=0,pa=0;for(const x of H)ph+=pw(x);for(const x of A)if(H.every(y=>Math.abs(y-x)>5*bw)&&x>20)pa+=pw(x);
        meas={alias:10*Math.log10(pa/ph+1e-15)};h+=`<text x="${X0+8}" y="${top+26}" font-size="12" fill="#a5472a">${T('折り返し（エイリアス）の合計','Aliases, total')} ${meas.alias.toFixed(0)} dB ${T('（倍音に対して）','(vs. harmonics)')}</text>`;}}
    h+=`<text x="${X0}" y="${top-12}" font-size="10.5" fill="#776d60">${S.sweep?T('スペクトログラム（濃いほど大きい）','Spectrogram (darker = louder)'):S.shape==='none'?T('黒＝いまのスペクトラム','Black = spectrum now'):T('黒＝いまのスペクトラム　金＝本来の倍音　赤＝ナイキストを越えて折り返す位置','Black = spectrum now   gold = true harmonics   red = where harmonics above Nyquist fold back')}</text>`;
    svg.innerHTML=h;}
  function now(){const f0=S.sweep?(sweepF||200):S.f,fs=ctx?ctx.sampleRate:48000;let t=`${T('テスト音','Test tone')} <b>${S.sweep?T('スイープ ','sweep ')+fHz(f0):fHz(f0)}</b>　${SHAPES[S.shape][L==='en'?1:0]} <b>Drive +${S.drive} dB</b>　${T('オーバーサンプリング','Oversampling')} <b>${S.os}x</b>`;
    if(S.shape!=='none'&&!S.sweep){const n=Math.floor((fs/2)/f0);t+=`<br>${T(`ナイキスト（${fHz(fs/2)}）より下の倍音は ${Math.ceil(n/2)} 本。処理の中で扱える上限は ${S.os}x で ${fHz(fs*S.os/2)}。`,`Harmonics below Nyquist (${fHz(fs/2)}): ${Math.ceil(n/2)}. Inside, ${S.os}x reaches ${fHz(fs*S.os/2)}. `)}${S.os===1?T('越えた倍音は、そのまま折り返します。','Harmonics above it fold straight back.'):T('戻す前にナイキストより上をフィルターで消すので、折り返しが減ります。','Everything above Nyquist is filtered out before coming back down, so less folds back.')}`;}
    if(meas)t+=`<br>${T('いまの折り返し','Aliases now')} <b>${meas.alias.toFixed(0)} dB</b>`;
    $('#a-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  function apply(st){step=st;S={...DEF,...(st.state||{}),hot:st.hot||[]};changed();}
  self.__al={S,get st(){return S},changed,get meas(){return meas},get ctx(){return ctx}};
  addEventListener('resize',()=>{if(!playing)draw();});
  return {apply,toggle};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.alias={mount};
})();
