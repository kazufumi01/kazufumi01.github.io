// Study Note — dynamics panel (Advanced 4 comp internals, 5 sidechain, 6 multiband, 7 transient shaper).
// Display, left: a 4-second history (grey = input peak, cyan = output, red = gain reduction or gain, blue = key).
// Right: the static curve (comp / sidechain), the band layout (multiband) or the gain meter (transient shaper).
(function(){
const fHz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2).replace(/\.?0+$/,'')+' kHz':Math.round(f)+' Hz';
const sdB=v=>(v>0?'+':v<0?'−':'±')+Math.abs(Math.round(v*10)/10)+' dB';
const SRC={drums:['ドラム','Drums'],bass:['ベース','Bass'],lead:['リード','Lead'],keys:['キーボード','Keys'],mix:['4トラックのミックス','4-track mix']};
const BANDC=['#8a5a2b','#2f5d8a','#6b8a3a'];
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja,MODE=C.mode||'comp';
  const DEF={src:MODE==='sc'?'bass':MODE==='mb'?'mix':'drums',thr:-20,ratio:4,knee:0,att:10,rel:120,det:'peak',rmsw:20,topo:'ff',makeup:0,schpf:0,key:MODE==='sc',listen:'out',keyvol:0,
    x1:200,x2:2500,bands:[{thr:0,ratio:3},{thr:0,ratio:3},{thr:0,ratio:3}],solo:-1,attk:0,sust:0,byp:false};
  let S=JSON.parse(JSON.stringify({...DEF,hot:[]})),step=null,ctx=null,node=null,stems=null,src=null,key=null,playing=false,raf=0,curSrc=null;
  const HN=360,hist=[];let last=null,grHold=0,tsHold=0,tHold=0;
  const KN={comp:['thr','ratio','knee','att','rel','makeup'],sc:['thr','ratio','att','rel','schpf','keyvol'],mb:['x1','x2','b0','b1','b2','ratio','att','rel'],ts:['attk','sust','makeup']}[MODE];
  root.innerHTML=`
  <div class="sn-bar"><h2>${{comp:T('コンプの中身','Inside a compressor'),sc:T('サイドチェーンと検出回路','Sidechain and detector'),mb:T('マルチバンドコンプ','Multiband compressor'),ts:T('トランジェントシェイパー','Transient shaper')}[MODE]}</h2>
    <button class="sn-btn pri" id="d-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="d-byp" type="button" aria-pressed="false">Bypass</button>
    ${MODE==='sc'?'':`<select id="d-src" aria-label="${T('音源','Source')}">${Object.keys(SRC).map(k=>`<option value="${k}">${SRC[k][L==='en'?1:0]}</option>`).join('')}</select>`}
    <span class="sn-sp"></span>
    <button class="sn-btn" id="d-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp mx"><svg id="d-g"></svg></div>
  <div class="sn-strip">
    <div class="sn-grp"><small>${MODE==='ts'?'Transient':MODE==='mb'?'Multiband':'Compressor'}</small><div class="sn-knobs" id="d-k"></div></div>
    ${MODE==='ts'?'':`<div class="sn-grp"><small>${MODE==='mb'?'Solo':MODE==='sc'?'Sidechain':T('検出','Detector')}</small><div class="sn-bands" id="d-opt"></div></div>`}
    <div class="sn-now" id="d-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#d-g');
  const bandK=i=>({lab:['Low','Mid','High'][i]+' Thr',min:-40,max:0,fmt:sdB,get:()=>S.bands[i].thr,set:v=>S.bands[i].thr=Math.round(v)});
  const KD={thr:{lab:'Threshold',min:-50,max:0,fmt:sdB,get:()=>S.thr,set:v=>S.thr=Math.round(v)},
    ratio:{lab:'Ratio',min:1,max:20,log:1,fmt:v=>v>=19.5?'∞:1':v.toFixed(v<10?1:0)+':1',get:()=>S.ratio,set:v=>{S.ratio=Math.round(v*10)/10;if(MODE==='mb')for(const b of S.bands)b.ratio=S.ratio;}},
    knee:{lab:'Knee',min:0,max:24,fmt:v=>v+' dB',get:()=>S.knee,set:v=>S.knee=Math.round(v)},
    att:{lab:'Attack',min:0.1,max:100,log:1,fmt:v=>(v<1?v.toFixed(1):Math.round(v))+' ms',get:()=>S.att,set:v=>S.att=v<1?Math.round(v*10)/10:Math.round(v)},
    rel:{lab:'Release',min:10,max:1000,log:1,fmt:v=>Math.round(v)+' ms',get:()=>S.rel,set:v=>S.rel=Math.round(v)},
    makeup:{lab:'Makeup',min:-6,max:18,fmt:sdB,get:()=>S.makeup,set:v=>S.makeup=Math.round(v*2)/2},
    schpf:{lab:'SC HPF',min:0,max:500,fmt:v=>v<20?'Off':Math.round(v)+' Hz',get:()=>S.schpf,set:v=>S.schpf=v<20?0:Math.round(v/10)*10},
    keyvol:{lab:T('キック音量','Key vol'),min:-40,max:6,fmt:v=>v<=-39.5?'−∞':sdB(v),get:()=>S.keyvol,set:v=>S.keyvol=Math.round(v)},
    x1:{lab:'Low/Mid',min:60,max:800,log:1,fmt:fHz,get:()=>S.x1,set:v=>S.x1=Math.round(v/10)*10},
    x2:{lab:'Mid/High',min:1000,max:10000,log:1,fmt:fHz,get:()=>S.x2,set:v=>S.x2=Math.round(v/100)*100},
    b0:bandK(0),b1:bandK(1),b2:bandK(2),
    attk:{lab:'Attack',min:-12,max:12,fmt:sdB,get:()=>S.attk,set:v=>S.attk=Math.round(v)},
    sust:{lab:'Sustain',min:-12,max:12,fmt:sdB,get:()=>S.sust,set:v=>S.sust=Math.round(v)}};
  const norm=(d,v)=>d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){if(self.SN_KNOB)return SN_KNOB(r);const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  const bt=(m,k,on,lab,hot)=>`<button type="button" class="sn-btn ${hot?'hot':''}" data-${m}="${k}" aria-pressed="${on}">${lab}</button>`;
  function ui(){$('#d-k').innerHTML=KN.map(id=>{const d=KD[id],v=d.get();return `<div class="sn-knob ${S.hot.includes(id)?'hot':''}" data-k="${id}">${knobSVG(norm(d,v))}<label>${d.lab}</label><span class="val">${d.fmt(v)}</span></div>`;}).join('');
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const d=KD[el.parentNode.dataset.k];el.setAttribute('aria-label',d.lab);el.setAttribute('aria-valuetext',d.fmt(d.get()));});
    const o=$('#d-opt');if(o){const h=S.hot;if(MODE==='comp')o.innerHTML=bt('det','peak',S.det==='peak','Peak',h.includes('det'))+bt('det','rms',S.det==='rms','RMS',h.includes('det'))+bt('topo','ff',S.topo==='ff','Feed-forward',h.includes('topo'))+bt('topo','fb',S.topo==='fb','Feedback',h.includes('topo'));
      else if(MODE==='sc')o.innerHTML=bt('key','0',!S.key,T('自分で検出','Internal'),h.includes('key'))+bt('key','1',S.key,T('キックで検出','Kick (external)'),h.includes('key'))+bt('lis','sc',S.listen==='sc',T('検出信号を聴く','Listen to detector'),h.includes('listen'));
      else if(MODE==='mb')o.innerHTML=[-1,0,1,2].map(i=>bt('solo',i,S.solo===i,i<0?T('全帯域','All'):['Low','Mid','High'][i],h.includes('solo'))).join('');}
    const sel=$('#d-src');if(sel){sel.value=S.src;sel.classList.toggle('hot',S.hot.includes('src'));}$('#d-byp').setAttribute('aria-pressed',S.byp);}
  function mixBuf(){const st=stems,b=ctx.createBuffer(2,st.len,st.sr);for(let c=0;c<2;c++){const o=b.getChannelData(c);for(const [k,g] of [['drums',0.6],['bass',0.4],['keys',0.3],['lead',0.4]]){const s=st[k].getChannelData(c);for(let i=0;i<st.len;i++)o[i]+=s[i]*g;}}return b;}
  function post(){if(node)node.port.postMessage({mode:MODE,thr:S.thr,ratio:S.ratio,knee:S.knee,att:S.att,rel:S.rel,det:S.det,rmsw:S.rmsw,topo:S.topo,makeup:S.makeup,schpf:S.schpf,key:MODE==='sc'&&S.key,listen:S.listen,keyvol:S.keyvol<=-39.5?-200:S.keyvol,x1:S.x1,x2:S.x2,bands:S.bands,solo:S.solo,attk:S.attk,sust:S.sust,byp:S.byp});}
  function setSrc(){if(!ctx)return;const want=MODE==='sc'?'bass':S.src;if(want===curSrc)return;curSrc=want;const t=ctx.currentTime+0.05;
    if(src){try{src.stop();}catch(e){}src.disconnect();}src=ctx.createBufferSource();src.buffer=want==='mix'?mixBuf():stems[want];src.loop=true;src.connect(node,0,0);
    if(MODE==='sc'){if(key){try{key.stop();}catch(e){}key.disconnect();}key=ctx.createBufferSource();key.buffer=stems.drums;key.loop=true;key.connect(node,0,1);key.start(t);}src.start(t);}
  async function start(){if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();await ctx.audioWorklet.addModule('/note-kit/engines/dyn-worklet.js');stems=SNStems.make(ctx);
      node=new AudioWorkletNode(ctx,'sn-dyn',{numberOfInputs:2,outputChannelCount:[2]});node.connect(SNMon.out(ctx,SNMon.pageTrim()));node.port.onmessage=e=>{last=e.data;hist.push(e.data);if(hist.length>HN)hist.shift();};post();setSrc();}
    await ctx.resume();playing=true;$('#d-play').innerHTML='■ '+T('停止','Stop');$('#d-play').classList.add('on');loop();}
  function stop(){if(ctx)ctx.suspend();playing=false;cancelAnimationFrame(raf);$('#d-play').innerHTML='▶ '+T('再生','Play');$('#d-play').classList.remove('on');draw();now();}
  function toggle(){playing?stop():start();}
  function loop(){const t=performance.now();if(last){if(MODE==='mb'){}else if(MODE==='ts'){if(Math.abs(last.ts)>Math.abs(tsHold)||t-tHold>1500){tsHold=last.ts;tHold=t;}}else if(last.grMn<grHold||t-tHold>1500){grHold=last.grMn;tHold=t;}}draw();now();raf=requestAnimationFrame(loop);}
  // static curve (comp / sidechain)
  const curve=L0=>{const T0=S.thr,R=S.ratio>=19.5?1e9:S.ratio,K=S.knee;if(K>0&&Math.abs(L0-T0)<=K/2)return L0+(1/R-1)*Math.pow(L0-T0+K/2,2)/(2*K);return L0>T0?T0+(L0-T0)/R:L0;};
  let LOC={},LW=800;function locate(m){const r=LOC[m.k];return r?{svg,W:LW,x:r[0],y:r[1],w:r[2],h:r[3]}:null;}
  function draw(){const r=svg.getBoundingClientRect(),W=Math.max(320,r.width),H=Math.max(240,r.height);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const side=Math.min(H-60,W*0.3),X0=44,X1=W-side-60,top=26,bot=H-26,mid=top+(bot-top)*0.64,g0=mid+18,dy=d=>top+(-Math.max(-48,Math.min(0,d)))/48*(mid-top),gy=g=>g0+(-Math.max(-24,Math.min(0,g)))/24*(bot-g0),ty=v=>g0+(bot-g0)/2-Math.max(-12,Math.min(12,v))/12*(bot-g0)/2;
    let h='';LW=W;LOC={upper:[X0,top,X1-X0,mid-top],lower:[X0,g0,X1-X0,bot-g0],thr:[X0,dy(S.thr)-16,X1-X0,22]};
    for(const d of [0,-12,-24,-36,-48])h+=`<line x1="${X0}" x2="${X1}" y1="${dy(d)}" y2="${dy(d)}" stroke="#eee7d8"/><text x="${X0-6}" y="${dy(d)+3}" font-size="10" text-anchor="end" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${d}</text>`;
    const tx=i=>X1-(hist.length-1-i)*(X1-X0)/(HN-1);
    if(hist.length>1){let pin='',pout='',pk='',pg='';const gs=[[],[],[]];
      hist.forEach((a,i)=>{const x=tx(i).toFixed(1);pin+=`${i?'L':'M'}${x} ${dy(a.inMx).toFixed(1)} `;pout+=`${i?'L':'M'}${x} ${dy(a.outMx).toFixed(1)} `;if(MODE==='sc'&&S.key)pk+=`${i?'L':'M'}${x} ${dy(a.keyMx).toFixed(1)} `;
        if(MODE==='mb')a.g.forEach((g,b)=>gs[b].push(`${i?'L':'M'}${x} ${gy(g).toFixed(1)}`));else if(MODE==='ts')pg+=`${i?'L':'M'}${x} ${ty(a.ts).toFixed(1)} `;else pg+=`${i?'L':'M'}${x} ${gy(a.grMn).toFixed(1)} `;});
      h+=`<path d="${pin}" fill="none" stroke="#c2b8a6" stroke-width="1.4"/>`;if(pk)h+=`<path d="${pk}" fill="none" stroke="#2f5d8a" stroke-width="1.2" opacity=".8"/>`;h+=`<path d="${pout}" fill="none" stroke="#2b2722" stroke-width="1.4"/>`;
      if(MODE==='mb')gs.forEach((g,b)=>h+=`<path d="${g.join(' ')}" fill="none" stroke="${BANDC[b]}" stroke-width="2"/>`);else if(pg)h+=`<path d="${pg}" fill="none" stroke="#a5472a" stroke-width="2"/>`;}
    if(MODE==='comp'||MODE==='sc')h+=`<line x1="${X0}" x2="${X1}" y1="${dy(S.thr)}" y2="${dy(S.thr)}" stroke="#a5472a" stroke-dasharray="4 4"/><text x="${X0+4}" y="${dy(S.thr)-4}" font-size="10" fill="#a5472a">Threshold ${sdB(S.thr)}</text>`;
    h+=`<rect x="${X0}" y="${g0}" width="${X1-X0}" height="${bot-g0}" fill="none" stroke="#e2d8c4"/>`;
    if(MODE==='ts'){h+=`<line x1="${X0}" x2="${X1}" y1="${ty(0)}" y2="${ty(0)}" stroke="#a5472a" stroke-dasharray="2 4"/>`;for(const v of [12,0,-12])h+=`<text x="${X0-6}" y="${ty(v)+3}" font-size="10" text-anchor="end" fill="#a5472a" font-family="IBM Plex Mono,monospace">${v>0?'+':''}${v}</text>`;h+=`<text x="${X0+4}" y="${g0-4}" font-size="10" fill="#a5472a">${T('ゲイン（dB）','Gain (dB)')}</text>`;}
    else{for(const v of [0,-12,-24])h+=`<text x="${X0-6}" y="${gy(v)+3}" font-size="10" text-anchor="end" fill="#a5472a" font-family="IBM Plex Mono,monospace">${v}</text>`;h+=`<text x="${X0+4}" y="${g0-4}" font-size="10" fill="#a5472a">${T('ゲインリダクション（dB）','Gain reduction (dB)')}</text>`;}
    const leg={comp:T('灰＝入力のピーク　水色＝出力　赤＝ゲインリダクション（下の段）','Grey = input peak   cyan = output   red = gain reduction (lower lane)'),sc:T('灰＝ベースの入力　青＝キック（検出に使う音）　水色＝出力　赤＝ゲインリダクション（下の段）','Grey = bass input   blue = kick (key)   cyan = output   red = gain reduction (lower lane)'),mb:T('灰＝入力　水色＝出力　茶・青・緑＝Low／Mid／High のゲインリダクション（下の段）','Grey = input   cyan = output   brown/blue/green = Low/Mid/High gain reduction (lower lane)'),ts:T('灰＝入力　水色＝出力　赤＝かけているゲイン（下の段。点線より上＝持ち上げ、下＝下げ）','Grey = input   cyan = output   red = applied gain (lower lane; above dotted = boost, below = cut)')}[MODE];
    h+=`<text x="${X0}" y="${top-10}" font-size="10.5" fill="#776d60">${leg}　${T('（約 4 秒）','(about 4 s)')}</text>`;
    // right panel
    const RX=W-side-24,RY=top+10;
    LOC.right=[RX,RY,side,side];if(MODE==='comp'||MODE==='sc'){LOC.curve=[RX,RY,side,side];const px=v=>RX+(v+60)/60*side,py=v=>RY+side-(v+60)/60*side;
      h+=`<rect x="${RX}" y="${RY}" width="${side}" height="${side}" fill="#ffffff" stroke="#d2c6af"/><line x1="${px(-60)}" y1="${py(-60)}" x2="${px(0)}" y2="${py(0)}" stroke="#c9bda6" stroke-dasharray="3 4"/>`;
      let p='';for(let v=-60;v<=0;v+=0.5)p+=`${v===-60?'M':'L'}${px(v).toFixed(1)} ${py(curve(v)).toFixed(1)} `;h+=`<path d="${p}" fill="none" stroke="#2b2722" stroke-width="2"/>`;
      if(S.knee>0)h+=`<rect x="${px(S.thr-S.knee/2)}" y="${RY}" width="${px(S.thr+S.knee/2)-px(S.thr-S.knee/2)}" height="${side}" fill="#a5472a" opacity=".07"/>`;
      if(playing&&last&&last.detMx>-60){const v=Math.min(0,last.detMx);h+=`<circle cx="${px(v)}" cy="${py(curve(v))}" r="5" fill="#a5472a"/>`;}
      h+=`<text x="${RX}" y="${RY-4}" font-size="10" fill="#776d60">${T('検出レベル（横）→ 出力（縦）','Detector level → output')}</text><text x="${RX+side}" y="${RY+side+14}" font-size="10" text-anchor="end" fill="#8a7f70">${S.det==='rms'?'RMS':'Peak'}${S.topo==='fb'?' · Feedback':''}</text>`;}
    else if(MODE==='mb'){const fx=f=>RX+Math.log(f/20)/Math.log(1000)*side,bh=side*0.6;h+=`<text x="${RX}" y="${RY-4}" font-size="10" fill="#776d60">${T('帯域の分け方とそれぞれの GR','Bands and their GR')}</text>`;
      const ed=[20,S.x1,S.x2,20000];for(let b=0;b<3;b++){const g=hist.length?Math.min(...hist.slice(-40).map(a=>a.g[b])):0;const x0=fx(ed[b]),x1=fx(ed[b+1]);LOC['band'+b]=[x0,RY,x1-x0,bh+22];
        h+=`<rect x="${x0}" y="${RY}" width="${x1-x0}" height="${bh}" fill="${BANDC[b]}" opacity="${S.solo<0||S.solo===b?0.14:0.04}"/><rect x="${x0+4}" y="${RY}" width="${x1-x0-8}" height="${Math.min(bh,-g/24*bh)}" fill="${BANDC[b]}" opacity=".7"/>`+
          `<text x="${(x0+x1)/2}" y="${RY+bh+16}" font-size="11" text-anchor="middle" fill="${BANDC[b]}">${['Low','Mid','High'][b]} ${g<-0.05?g.toFixed(1):'0'} dB</text>`;}
      h+=`<rect x="${RX}" y="${RY}" width="${side}" height="${bh}" fill="none" stroke="#d2c6af"/>`;for(const f of [100,1000,10000])h+=`<text x="${fx(f)}" y="${RY+bh+32}" font-size="9.5" text-anchor="middle" fill="#8a7f70" font-family="IBM Plex Mono,monospace">${fHz(f).replace(' ','')}</text>`;}
    else{const cy=RY+side/2,v=playing?tsHold:0;h+=`<text x="${RX}" y="${RY-4}" font-size="10" fill="#776d60">${T('いまかけているゲイン','Gain applied now')}</text><rect x="${RX+side*0.35}" y="${RY}" width="${side*0.3}" height="${side}" fill="#ffffff" stroke="#d2c6af"/><line x1="${RX+side*0.3}" x2="${RX+side*0.7}" y1="${cy}" y2="${cy}" stroke="#776d60"/>`+
      `<rect x="${RX+side*0.38}" y="${v>0?cy-v/12*side/2:cy}" width="${side*0.24}" height="${Math.abs(v)/12*side/2}" fill="#a5472a"/><text x="${RX+side/2}" y="${RY+side+16}" font-size="12" text-anchor="middle" fill="#a5472a">${sdB(v)}</text>`;}
    svg.innerHTML=h;}
  function now(){let t='';const k=id=>`${KD[id].lab} <b>${KD[id].fmt(KD[id].get())}</b>`;
    if(MODE==='comp')t=`${[ 'thr','ratio','knee','att','rel'].map(k).join(' / ')}　${S.det==='rms'?'RMS':'Peak'} · ${S.topo==='fb'?'Feedback':'Feed-forward'}<br>${T('最大 GR','Max GR')} <b>${playing?grHold.toFixed(1):'—'} dB</b>`;
    else if(MODE==='sc')t=`${S.key?T('キックで検出','Keyed by the kick'):T('ベース自身で検出','Bass detects itself')}　${['thr','ratio','att','rel','schpf'].map(k).join(' / ')}<br>${T('最大 GR','Max GR')} <b>${playing?grHold.toFixed(1):'—'} dB</b>${S.listen==='sc'?T('　<b>検出信号を聴いています</b>','  <b>Listening to the detector</b>'):''}`;
    else if(MODE==='mb'){const g=b=>hist.length?Math.min(...hist.slice(-40).map(a=>a.g[b])):0;t=`${T('分け目','Splits')} <b>${fHz(S.x1)} / ${fHz(S.x2)}</b>　Ratio <b>${KD.ratio.fmt(S.ratio)}</b><br>GR　Low <b>${g(0).toFixed(1)}</b>　Mid <b>${g(1).toFixed(1)}</b>　High <b>${g(2).toFixed(1)}</b> dB${S.solo>=0?T('　<b>'+['Low','Mid','High'][S.solo]+' だけ聴いています</b>','  <b>'+['Low','Mid','High'][S.solo]+' solo</b>'):''}`;}
    else t=`Attack <b>${sdB(S.attk)}</b> / Sustain <b>${sdB(S.sust)}</b><br>${T('ゲインの振れ幅','Gain swing')} <b>${playing?sdB(tsHold):'—'}</b>`;
    if(S.byp)t+=T('　<b>Bypass 中</b>','  <b>Bypassed</b>');
    $('#d-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  function changed(){ui();post();if(ctx)setSrc();grHold=0;tsHold=0;now();if(!playing)draw();}
  let kd=null;
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k;kd={id,y:e.clientY,r:norm(KD[id],KD[id].get())};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;KD[kd.id].set(denorm(KD[kd.id],kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180)));changed();});
  addEventListener('pointerup',()=>{kd=null;});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const d=KD[k.parentNode.dataset.k];d.set(denorm(d,norm(d,d.get())-Math.sign(e.deltaY)*0.01));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];d.set(denorm(d,norm(d,d.get())+s*0.01));changed();root.querySelector(`[data-k="${id}"] svg`).focus();});
  root.addEventListener('click',e=>{let b;if(b=e.target.closest('[data-det]')){S.det=b.dataset.det;changed();}else if(b=e.target.closest('[data-topo]')){S.topo=b.dataset.topo;changed();}
    else if(b=e.target.closest('[data-key]')){S.key=b.dataset.key==='1';changed();}else if(b=e.target.closest('[data-lis]')){S.listen=S.listen==='sc'?'out':'sc';changed();}else if(b=e.target.closest('[data-solo]')){S.solo=+b.dataset.solo;changed();}});
  const sel=$('#d-src');if(sel)sel.addEventListener('change',e=>{S.src=e.target.value;changed();});
  $('#d-byp').addEventListener('click',()=>{S.byp=!S.byp;changed();});
  $('#d-play').addEventListener('click',()=>toggle());
  $('#d-reset').addEventListener('click',()=>step&&apply(step));
  addEventListener('resize',()=>{if(!playing)draw();});
  function apply(st){step=st;S=JSON.parse(JSON.stringify({...DEF,...(st.state||{}),hot:st.hot||[]}));if(st.state&&st.state.bands)S.bands=JSON.parse(JSON.stringify(st.state.bands));changed();}
  self.__dy={get st(){return S},changed,get hist(){return hist},get gr(){return grHold},get ts(){return tsHold}};
  return {read:()=>({...S,'l.thr':S.bands[0].thr,'m.thr':S.bands[1].thr,'h.thr':S.bands[2].thr,'l.ratio':S.bands[0].ratio,'m.ratio':S.bands[1].ratio,'h.ratio':S.bands[2].ratio}),apply,toggle,locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.dyn={mount};
})();
