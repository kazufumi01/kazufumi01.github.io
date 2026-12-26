// Study Note — room modes panel (Advanced 13). A rectangular room: modes f = c/2·√((nx/L)²+(ny/W)²+(nz/H)²).
// The low-frequency response at the listener is a modal sum (each mode weighted by its shape at the speaker and
// at the listener, damped by the Sabine RT60), shown relative to its own smooth trend. The same response is turned
// into an FIR (inverse FFT, faded to flat above ~400 Hz) and played through a ConvolverNode.
(function(){
const C0=343;
const fHz=f=>f>=1000?(f/1000).toFixed(2).replace(/\.?0+$/,'')+' kHz':(f<100?f.toFixed(1):Math.round(f))+' Hz';
const SRC={sweep:['スイープ','Sweep'],tone:['トーン','Tone'],bass:['ベース','Bass'],drums:['ドラム','Drums']};
function fft(re,im,inv){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
  for(let len=2;len<=n;len<<=1){const a=(inv?2:-2)*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let j=0;j<len/2;j++){const k=i+j,l=k+len/2,tr=re[l]*cr-im[l]*ci,ti=re[l]*ci+im[l]*cr;re[l]=re[k]-tr;im[l]=im[k]-ti;re[k]+=tr;im[k]+=ti;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}
  if(inv)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}}
function mount(root,C,L){
  const T=(ja,en)=>L==='en'?en:ja;
  const DEF={src:'tone',L:4.2,W:3.4,H:2.5,a:0.15,lx:0.5,sx:0.12,tone:82,byp:false};
  const SY=0.3,LY=0.5,ZZ=1.2;// speaker / listener across the width, ear height
  let S={...DEF,hot:[]},step=null,ctx=null,conv=null,outG=null,dryG=null,src=null,osc=null,stems=null,playing=false,M=null,curKey='';
  root.innerHTML=`
  <div class="sn-bar"><h2>${T('部屋の低音','Low end in a room')}</h2>
    <button class="sn-btn pri" id="r-play" type="button">▶ ${T('再生','Play')}</button>
    <button class="sn-btn sn-tog byp" id="r-byp" type="button" aria-pressed="false">Bypass</button>
    <select id="r-src" aria-label="${T('音源','Source')}">${Object.keys(SRC).map(k=>`<option value="${k}">${SRC[k][L==='en'?1:0]}</option>`).join('')}</select>
    <span class="sn-sp"></span>
    <button class="sn-btn" id="r-reset" type="button">${T('このステップの設定に戻す','Reset to this step')}</button>
  </div>
  <div class="sn-disp mx"><svg id="r-g"></svg></div>
  <div class="sn-strip">
    <div class="sn-grp"><small>${T('部屋','Room')}</small><div class="sn-knobs" id="r-k1"></div></div>
    <div class="sn-grp"><small>${T('位置と音','Position & tone')}</small><div class="sn-knobs" id="r-k2"></div></div>
    <div class="sn-now" id="r-now"></div>
  </div>`;
  const $=s=>root.querySelector(s),svg=$('#r-g');
  const KD={L:{lab:T('長さ','Length'),min:2.5,max:10,fmt:v=>v.toFixed(1)+' m',set:v=>S.L=Math.round(v*10)/10},
    W:{lab:T('幅','Width'),min:2,max:8,fmt:v=>v.toFixed(1)+' m',set:v=>S.W=Math.round(v*10)/10},
    H:{lab:T('高さ','Height'),min:2,max:5,fmt:v=>v.toFixed(1)+' m',set:v=>S.H=Math.round(v*10)/10},
    a:{lab:T('吸音 α','Absorption α'),min:0.05,max:0.6,fmt:v=>v.toFixed(2),set:v=>S.a=Math.round(v*100)/100},
    lx:{lab:T('聴く位置','Listener'),min:0.05,max:0.95,fmt:v=>Math.round(v*100)+'%',set:v=>S.lx=Math.round(v*100)/100},
    sx:{lab:T('スピーカー','Speaker'),min:0.02,max:0.6,fmt:v=>Math.round(v*100)+'%',set:v=>S.sx=Math.round(v*100)/100},
    tone:{lab:'Tone',min:20,max:300,log:1,fmt:v=>(v<100?v.toFixed(1):Math.round(v))+' Hz',set:v=>S.tone=v<100?Math.round(v*10)/10:Math.round(v)}};
  const G1=['L','W','H','a'],G2=['lx','sx','tone'];
  const norm=(d,v)=>d.log?Math.log(v/d.min)/Math.log(d.max/d.min):(v-d.min)/(d.max-d.min);
  const denorm=(d,r)=>{r=Math.max(0,Math.min(1,r));return d.log?d.min*Math.pow(d.max/d.min,r):d.min+r*(d.max-d.min);};
  function knobSVG(r){if(self.SN_KNOB)return SN_KNOB(r);const a=(-225+270*r)*Math.PI/180,a0=-225*Math.PI/180,R=22,l=(a-a0)>Math.PI?1:0;
    return `<svg viewBox="0 0 52 52" tabindex="0" role="slider"><path d="M${26+R*Math.cos(a0)} ${26+R*Math.sin(a0)} A${R} ${R} 0 ${l} 1 ${26+R*Math.cos(a)} ${26+R*Math.sin(a)}" fill="none" stroke="#a5472a" stroke-width="3" opacity=".7"/><circle class="face" cx="26" cy="26" r="16" fill="#efe8d8" stroke="#c4ad82"/><line x1="26" y1="26" x2="${26+13*Math.cos(a)}" y2="${26+13*Math.sin(a)}" stroke="#2b2722" stroke-width="2.4" stroke-linecap="round"/></svg>`;}
  const kn=id=>{const d=KD[id],v=S[id];return `<div class="sn-knob ${S.hot.includes(id)?'hot':''}" data-k="${id}">${knobSVG(norm(d,v))}<label>${d.lab}</label><span class="val">${d.fmt(v)}</span></div>`;};
  function ui(){$('#r-k1').innerHTML=G1.map(kn).join('');$('#r-k2').innerHTML=G2.map(kn).join('');
    root.querySelectorAll('.sn-knob svg').forEach(el=>{const id=el.parentNode.dataset.k;el.setAttribute('aria-label',KD[id].lab);el.setAttribute('aria-valuetext',KD[id].fmt(S[id]));});
    $('#r-src').value=S.src;$('#r-src').classList.toggle('hot',S.hot.includes('src'));$('#r-byp').setAttribute('aria-pressed',S.byp);}
  // ---- the model ----
  function model(){const {L:Lx,W:Wy,H:Hz,a}=S,V=Lx*Wy*Hz,Sa=2*(Lx*Wy+Lx*Hz+Wy*Hz),rt=0.161*V/(Sa*a),fsch=2000*Math.sqrt(rt/V);
    const fmax=700,modes=[];const nX=Math.floor(2*fmax*Lx/C0),nY=Math.floor(2*fmax*Wy/C0),nZ=Math.floor(2*fmax*Hz/C0);
    const xs=S.sx*Lx,ys=SY*Wy,xl=S.lx*Lx,yl=LY*Wy;
    for(let i=0;i<=nX;i++)for(let j=0;j<=nY;j++)for(let k=0;k<=nZ;k++){if(!i&&!j&&!k)continue;const f=C0/2*Math.hypot(i/Lx,j/Wy,k/Hz);if(f>fmax)continue;
      const ps=Math.cos(i*Math.PI*xs/Lx)*Math.cos(j*Math.PI*ys/Wy)*Math.cos(k*Math.PI*ZZ/Hz),pl=Math.cos(i*Math.PI*xl/Lx)*Math.cos(j*Math.PI*yl/Wy)*Math.cos(k*Math.PI*ZZ/Hz);
      const lam=(i?0.5:1)*(j?0.5:1)*(k?0.5:1),type=(i?1:0)+(j?1:0)+(k?1:0);modes.push({i,j,k,f,w:ps*pl/lam,type});}
    modes.sort((p,q)=>p.f-q.f);const B=2.2/rt;// −3 dB bandwidth in Hz from the decay time
    const H=f=>{let re=0,im=0;for(const m of modes){const dr=m.f*m.f-f*f,di=f*B;const q=dr*dr+di*di;re+=m.w*dr/q;im-=m.w*di/q;}return [re*f,im*f];};
    const Pavg=f=>{let s=0;for(const m of modes){const dr=m.f*m.f-f*f,di=f*B;s+=1/(dr*dr+di*di);}return s*f*f;};
    // smooth trend: straight line in log-log through the spatial average, 30–300 Hz
    let sx=0,sy=0,sxx=0,sxy=0,n=0;for(let f=30;f<=300;f*=1.03){const x=Math.log(f),y=0.5*Math.log(Pavg(f));sx+=x;sy+=y;sxx+=x*x;sxy+=x*y;n++;}
    const sl=(n*sxy-sx*sy)/(n*sxx-sx*sx),ic=(sy-sl*sx)/n,Gt=f=>Math.exp(ic+sl*Math.log(f));
    return {modes,rt,fsch,V,H,Gt};}
  function dbAt(f){const [re,im]=M.H(f);return 20*Math.log10(Math.hypot(re,im)/M.Gt(f)+1e-9);}
  function calc(){M=model();const pts=[];let s=0,s2=0,n=0;for(let f=20;f<=300;f*=1.007){const d=dbAt(f);pts.push([f,d]);if(f>=30&&f<=150){s+=d;s2+=d*d;n++;}}
    let mx=-99,fm=0;for(const [f,d] of pts)if(f>=30&&f<=150&&d>mx){mx=d;fm=f;}M.mx=mx;M.fm=fm;M.pts=pts;M.sd=Math.sqrt(Math.max(0,s2/n-(s/n)**2));M.tdb=dbAt(S.tone);
    const near=M.modes.reduce((b,m)=>Math.abs(m.f-S.tone)<Math.abs(b.f-S.tone)?m:b,M.modes[0]);M.sel=near;draw();now();if(ctx)makeIR();}
  // ---- audio ----
  function makeIR(){if(!ctx)return;const fs=ctx.sampleRate,N=16384,re=new Float64Array(N),im=new Float64Array(N);
    for(let k=0;k<=N/2;k++){const f=k*fs/N;let r=1,i=0;if(f<500){const [hr,hi]=f>5?M.H(f):[0,0],g=f>5?M.Gt(f):1,w=f<350?1:0.5+0.5*Math.cos(Math.PI*(f-350)/150);r=w*hr/g+(1-w);i=w*hi/g;}
      const hp=1/Math.sqrt(1+Math.pow(25/Math.max(f,1),4));re[k]=r*hp;im[k]=i*hp;if(k&&k<N/2){re[N-k]=re[k];im[N-k]=-im[k];}}
    fft(re,im,true);const b=ctx.createBuffer(1,N,fs),d=b.getChannelData(0);for(let i=0;i<N;i++){const fade=i>N*0.8?0.5+0.5*Math.cos(Math.PI*(i-N*0.8)/(N*0.2)):1;d[i]=re[i]*fade;}
    const c=ctx.createConvolver();c.normalize=false;c.buffer=b;c.connect(outG);if(conv){conv.disconnect();}conv=c;wire();}
  function sweepBuf(){const sr=ctx.sampleRate,len=sr*8,b=ctx.createBuffer(1,len,sr),d=b.getChannelData(0),f0=25,f1=250,Tt=7.5;let ph=0;
    for(let i=0;i<len;i++){const t=i/sr,f=t<Tt?f0*Math.pow(f1/f0,t/Tt):0;ph+=2*Math.PI*f/sr;const env=Math.min(1,t/0.05,Math.max(0,(Tt-t)/0.05));d[i]=0.3*Math.sin(ph)*env;}return b;}
  let toneOsc=null;
  function wire(){const node=osc||src;if(!node||!conv)return;try{node.disconnect();}catch(e){}node.connect(S.byp?dryG:conv);}
  function setSrc(){if(!ctx)return;const key=S.src;if(key!==curKey){curKey=key;if(src){try{src.stop();}catch(e){}src.disconnect();src=null;}if(osc){toneOsc.stop();osc.disconnect();osc=null;toneOsc=null;}
      if(key==='tone'){toneOsc=ctx.createOscillator();toneOsc.frequency.value=S.tone;osc=ctx.createGain();osc.gain.value=0.3;toneOsc.connect(osc);toneOsc.start();}
      else{src=ctx.createBufferSource();src.buffer=key==='sweep'?sweepBuf():stems[key];src.loop=true;src.start();}}
    wire();}
  async function start(){if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();stems=SNStems.make(ctx);outG=ctx.createGain();outG.gain.value=0.35;outG.connect(SNMon.out(ctx,SNMon.pageTrim()));dryG=ctx.createGain();dryG.gain.value=0.35;dryG.connect(SNMon.out(ctx,SNMon.pageTrim()));calc();setSrc();}
    await ctx.resume();playing=true;$('#r-play').innerHTML='■ '+T('停止','Stop');$('#r-play').classList.add('on');}
  function stop(){if(ctx)ctx.suspend();playing=false;$('#r-play').innerHTML='▶ '+T('再生','Play');$('#r-play').classList.remove('on');}
  function toggle(){playing?stop():start();}
  // ---- drawing ----
  const mono='font-family="IBM Plex Mono,monospace"';
  const modeName=m=>`(${m.i},${m.j},${m.k})`;
  const typeName=t=>[0,T('軸','axial'),T('接線','tangential'),T('斜め','oblique')][t];
  const LC=SNLOC(svg);
  function draw(){if(!M)return;const r=svg.getBoundingClientRect(),W=Math.max(320,r.width),H=Math.max(260,r.height);svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
    const t1=18,b1=t1+(H-40)*0.44,t2=b1+30,b2=H-22;let h='';const lab=(x,y,s,c='#776d60',a='start',fsz=10.5)=>`<text x="${x}" y="${y}" font-size="${fsz}" fill="${c}" text-anchor="${a}">${s}</text>`;
    // plan view with the pressure of the selected mode at ear height
    const XA=44,availW=W*0.4,availH=b1-t1-26,sc=Math.min(availW/S.L,availH/S.W),pw=S.L*sc,ph=S.W*sc,px=XA,py=t1+18;const m=M.sel;
    h+=lab(XA,t1+8,T(`上から見た部屋（色＝${modeName(m)} ${fHz(m.f)} の音圧の強さ、白＝節）`,`Room from above (colour = pressure of ${modeName(m)} ${fHz(m.f)}, white = node)`));
    const nx=24,ny=Math.max(6,Math.round(24*S.W/S.L)),zf=Math.abs(Math.cos(m.k*Math.PI*ZZ/S.H));
    for(let a=0;a<nx;a++)for(let b=0;b<ny;b++){const v=Math.abs(Math.cos(m.i*Math.PI*(a+0.5)/nx)*Math.cos(m.j*Math.PI*(b+0.5)/ny))*zf;h+=`<rect x="${(px+a*pw/nx).toFixed(1)}" y="${(py+b*ph/ny).toFixed(1)}" width="${(pw/nx+0.6).toFixed(1)}" height="${(ph/ny+0.6).toFixed(1)}" fill="#a5472a" fill-opacity="${(v*0.75).toFixed(2)}"/>`;}
    LC.clear(W);LC.set('plan',px,py,pw,ph);h+=`<rect x="${px}" y="${py}" width="${pw}" height="${ph}" fill="none" stroke="#2b2722" stroke-width="2"/>`;
    const spx=px+S.sx*pw,spy=py+SY*ph,lpx=px+S.lx*pw,lpy=py+LY*ph,on=k=>S.hot.includes(k);
    h+=`<rect x="${spx-7}" y="${spy-7}" width="14" height="14" fill="#2b2722" stroke="${on('sx')?'#f0b35a':'#fff'}" stroke-width="${on('sx')?3:1}"/><circle cx="${lpx}" cy="${lpy}" r="8" fill="#2f5d8a" stroke="${on('lx')?'#f0b35a':'#fff'}" stroke-width="${on('lx')?3:1.5}"/>`;
    h+=lab(spx+10,spy-8,T('スピーカー','Speaker'),'#2b2722','start',10)+lab(lpx+11,lpy+4,T('聴く位置','Listener'),'#2f5d8a','start',10);
    h+=`<text x="${px+pw/2}" y="${py+ph+14}" font-size="10" text-anchor="middle" fill="#8a7f70" ${mono}>${T('長さ','L')} ${S.L.toFixed(1)} m</text><text x="${px+pw+12}" y="${py+ph/2}" font-size="10" fill="#8a7f70" ${mono} transform="rotate(90 ${px+pw+12} ${py+ph/2})" text-anchor="middle">${T('幅','W')} ${S.W.toFixed(1)} m</text>`;
    // mode table
    const XT=Math.max(px+pw+40,W*0.47),list=M.modes.slice(0,12);h+=lab(XT,t1+8,T('低い順のモード（同じ周波数に重なると強く響く）','Lowest modes (modes that coincide ring hardest)'));
    const rowH=Math.min(15,(b1-t1-24)/12),cols=[0,70,150,220,300];LC.set('table',XT-4,t1,cols[4]+74,rowH*13+10);
    h+=[T('次数','Order'),T('周波数','Freq'),T('種類','Type'),T('この位置','Here')].map((s,i)=>`<text x="${XT+cols[i]}" y="${t1+24}" font-size="9.5" fill="#8a7f70">${s}</text>`).join('');
    list.forEach((q,n)=>{const y=t1+24+rowH*(n+1),co=M.modes.filter(o=>o!==q&&Math.abs(o.f-q.f)<1.5).length,sel=q===m;const here=Math.abs(q.w)*(q.type===1?2:q.type===2?4:8)/8;
      if(sel)LC.set('row',XT-4,y-rowH+3,cols[4]+70,rowH);if(n===0)LC.set('row0',XT-4,y-rowH+3,cols[4]+70,rowH);
      if(sel)h+=`<rect x="${XT-4}" y="${y-rowH+3}" width="${cols[4]+70}" height="${rowH}" fill="#f3dcc9"/>`;
      h+=`<text x="${XT}" y="${y}" font-size="10.5" fill="#2b2722" ${mono}>${modeName(q)}</text><text x="${XT+cols[1]}" y="${y}" font-size="10.5" fill="#2b2722" ${mono}>${fHz(q.f)}</text><text x="${XT+cols[2]}" y="${y}" font-size="10" fill="${q.type===1?'#2b2722':'#776d60'}">${typeName(q.type)}${co?` <tspan fill="#a5472a">${T('重なり','coincide')}</tspan>`:''}</text>`;
      h+=`<rect x="${XT+cols[3]}" y="${y-8}" width="${Math.min(1,here)*60}" height="7" fill="#2f5d8a" opacity=".7"/><rect x="${XT+cols[3]}" y="${y-8}" width="60" height="7" fill="none" stroke="#d2c6af"/>`;});
    // response
    const X0=44,X1=W-16,fx=f=>X0+Math.log(f/20)/Math.log(15)*(X1-X0),dy=d=>t2+(18-Math.max(-30,Math.min(18,d)))/48*(b2-t2);
    LC.set('resp',X0,t2,X1-X0,b2-t2,fx);LC.set('ticks',X0,b2-18,X1-X0,18,fx);LC.set('lpos',lpx-12,lpy-12,24,24);
    h+=`<rect x="${X0}" y="${t2}" width="${X1-X0}" height="${b2-t2}" fill="#ffffff" stroke="#d2c6af"/>`;
    for(const d of [12,0,-12,-24])h+=`<line x1="${X0}" x2="${X1}" y1="${dy(d)}" y2="${dy(d)}" stroke="${d?'#eee7d8':'#c9bda6'}"/><text x="${X0-5}" y="${dy(d)+3}" font-size="9.5" text-anchor="end" fill="#8a7f70" ${mono}>${d>0?'+':''}${d}</text>`;
    for(const f of [20,30,40,50,60,80,100,150,200,300])h+=`<text x="${fx(f)}" y="${b2+12}" font-size="9.5" text-anchor="middle" fill="#8a7f70" ${mono}>${f}</text>`;
    if(M.fsch<300){const x=fx(Math.max(20,M.fsch));h+=`<rect x="${x}" y="${t2}" width="${X1-x}" height="${b2-t2}" fill="#e9e2d2" opacity=".5"/><line x1="${x}" x2="${x}" y1="${t2}" y2="${b2}" stroke="#776d60" stroke-dasharray="4 3"/>${lab(x>X1-330?x-5:x+5,t2+26,T(`シュレーダー周波数 ${Math.round(M.fsch)} Hz：ここから上は響きが平均化（リバーブの世界）`,`Schroeder frequency ${Math.round(M.fsch)} Hz: above it the room averages out (reverb)`),'#776d60',x>X1-330?'end':'start')}`;}
    for(const q of M.modes){if(q.f>300)break;const len=q.type===1?16:q.type===2?10:6;h+=`<line x1="${fx(q.f)}" x2="${fx(q.f)}" y1="${b2}" y2="${b2-len}" stroke="${q.type===1?'#2b2722':'#8a7f70'}" stroke-width="${q.type===1?2:1}"/>`;}
    const tx=fx(S.tone);h+=`<line x1="${tx}" x2="${tx}" y1="${t2}" y2="${b2}" stroke="#2f5d8a" stroke-width="${on('tone')?2:1}" opacity=".7"/>`;
    let p='';M.pts.forEach(([f,d],i)=>p+=`${i?'L':'M'}${fx(f).toFixed(1)} ${dy(d).toFixed(1)}`);h+=`<path d="${p}" fill="none" stroke="#a5472a" stroke-width="2"/>`;
    LC.set('dot',tx-10,dy(M.tdb)-10,20,20);if(M.fsch<300){const x=fx(Math.max(20,M.fsch));LC.set('sch',x-8,t2,16,b2-t2);}
    h+=`<circle cx="${tx}" cy="${dy(M.tdb)}" r="4.5" fill="#2f5d8a"/>`+lab(tx+7,dy(M.tdb)-6,`${M.tdb>0?'+':''}${M.tdb.toFixed(1)} dB`,'#2f5d8a','start',10.5);
    h+=lab(X0+6,t2+13,T('聴く位置での低音の周波数特性（部屋の平均との差）。下の縦線＝モード（長い＝軸、短い＝接線・斜め）','Low-end response at the listener (vs the room average). Ticks = modes (long = axial, short = tangential / oblique)'));
    svg.innerHTML=h;}
  function now(){if(!M)return;const f1=C0/(2*Math.max(S.L,S.W,S.H));let t=`${T('1次モード','Lowest mode')} <b>${fHz(f1)}</b>（343 ÷ (2×${Math.max(S.L,S.W,S.H).toFixed(1)} m)） / RT60 <b>${M.rt.toFixed(2)} s</b>`;
    t+=`<br>${T('凹凸の幅','Unevenness')} 30〜150 Hz <b>±${M.sd.toFixed(1)} dB</b>（${T('最大の山','highest peak')} ${M.mx>0?'+':''}${M.mx.toFixed(1)} dB @ ${Math.round(M.fm)} Hz）　Tone ${KD.tone.fmt(S.tone)} ${T('の強さ','level')} <b>${M.tdb>0?'+':''}${M.tdb.toFixed(1)} dB</b>`;
    t+=`<br>${T('寸法比','Ratio')} 1 : ${(S.W/S.H).toFixed(2)} : ${(S.L/S.H).toFixed(2)}　${T('容積','Volume')} ${M.V.toFixed(0)} m³`;
    if(S.byp)t+=T('　<b>Bypass 中</b>','  <b>Bypassed</b>');
    $('#r-now').innerHTML=`<small>${T('いまの音の変化','What you hear now')}</small>${t}`;}
  let kd=null,tm=0;
  function changed(){ui();if(ctx){setSrc();if(toneOsc)toneOsc.frequency.setTargetAtTime(S.tone,ctx.currentTime,0.02);}clearTimeout(tm);tm=setTimeout(calc,kd?60:0);}
  root.addEventListener('pointerdown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const id=k.parentNode.dataset.k;kd={id,y:e.clientY,r:norm(KD[id],S[id])};e.preventDefault();});
  addEventListener('pointermove',e=>{if(!kd)return;KD[kd.id].set(denorm(KD[kd.id],kd.r+(kd.y-e.clientY)/(e.shiftKey?600:180)));changed();});
  addEventListener('pointerup',()=>{if(kd){kd=null;calc();}});
  root.addEventListener('wheel',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];d.set(denorm(d,norm(d,S[id])-Math.sign(e.deltaY)*0.01));changed();},{passive:false});
  root.addEventListener('keydown',e=>{const k=e.target.closest('.sn-knob svg');if(!k)return;const s={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1}[e.key];if(!s)return;e.preventDefault();const id=k.parentNode.dataset.k,d=KD[id];d.set(denorm(d,norm(d,S[id])+s*0.01));changed();root.querySelector(`[data-k="${id}"] svg`).focus();});
  $('#r-src').addEventListener('change',e=>{S.src=e.target.value;changed();});
  $('#r-byp').addEventListener('click',()=>{S.byp=!S.byp;changed();wire();});
  $('#r-play').addEventListener('click',()=>toggle());
  $('#r-reset').addEventListener('click',()=>step&&apply(step));
  addEventListener('resize',()=>draw());
  function apply(st){step=st;S={...DEF,...(st.state||{}),hot:st.hot||[]};changed();}
  self.__rm={get st(){return S},changed,get M(){return M},get ctx(){return ctx}};
  return {read:()=>({...S}),apply,toggle,locate:LC.locate};
}
self.SN_PANELS=self.SN_PANELS||{};self.SN_PANELS.room={mount};
})();
