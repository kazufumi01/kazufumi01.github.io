/* 資料12: 16ステップのドラムパターンを描画し、ブラウザで鳴らす */
(function(){
var VEL={X:118,x:96,o:72,g:44,'.':0};
var TR={K:{n:'Kick',midi:36,note:'C1'},S:{n:'Snare',midi:38,note:'D1'},C:{n:'Clap',midi:39,note:'D#1'},H:{n:'C.Hat',midi:42,note:'F#1'},O:{n:'O.Hat',midi:46,note:'A#1'},P:{n:'Perc',midi:null,note:''}};
var BEATS=['1','e','&','a','2','e','&','a','3','e','&','a','4','e','&','a'];
/* kit: 音色の種類。P の説明は pn */
var PAT={
 pop:{name:'ポップス 8ビート',bpm:110,range:'100–125',swing:50,kit:'acou',pn:'Perc＝タンバリン',t:{K:'X.....x...x.....',S:'....X.......X...',H:'x.o.x.o.x.o.x.o.',P:'....x.......x...'}},
 rb1:{name:'R&B クラシック（スネア2・4）',bpm:84,range:'70–95',swing:58,kit:'soft',pn:'Perc＝Rim',t:{K:'X.....x...x.x...',S:'....X..g....X.g.',H:'xoxoxoxoxoxoxoxo',P:'..............o.'}},
 rb2:{name:'R&B モダン（ハーフタイム）',bpm:140,range:'130–150（体感は半分の65–75）',swing:52,kit:'808',pn:'Perc＝Rim',t:{K:'X.....x.....x...',S:'........X.......',H:'xoxoxoxoxoxoxoxo',P:'............o...'}},
 rock1:{name:'ロック 8ビート',bpm:120,range:'100–150',swing:50,kit:'acou',pn:'Perc＝Crash（1拍目のみ）',t:{K:'X.......X.x.....',S:'....X.......X...',H:'x.o.x.o.x.o.x.o.',P:'X...............'}},
 rock2:{name:'ロック 16ビート',bpm:100,range:'80–120',swing:50,kit:'acou',pn:'Perc＝Crash',t:{K:'X.....x.X.x.....',S:'....X..g...gX..g',H:'xoxoxoxoxoxoxoxo',P:'X...............'}},
 house:{name:'ハウス（四つ打ち）',bpm:124,range:'120–130',swing:50,kit:'house',pn:'Perc＝Shaker風',t:{K:'X...X...X...X...',C:'....X.......X...',H:'o.o.o.o.o.o.o.o.',O:'..x...x...x...x.',P:'................'}},
 trap:{name:'ハーフタイム（トラップ系EDM）',bpm:140,range:'130–150',swing:50,kit:'808',pn:'Perc＝Rim',t:{K:'X.......X.x.....',C:'........X.......',H:'xoxoxoxoxoxxoxox',P:'..............o.'}},
 ukg:{name:'UKG 2ステップ',bpm:132,range:'124–140（出典で割れる）',swing:58,kit:'house',pn:'Perc＝Rim',t:{K:'X.......X..x....',S:'....X.......X..g',H:'x.o.x.o.x.o.x.o.',O:'......x.......x.',P:'.g......g.....o.'}},
 afro:{name:'アフロハウス',bpm:122,range:'118–126',swing:52,kit:'house',pn:'Perc＝コンガ風',t:{K:'X...X...X...X...',C:'....x.......x...',H:'xoxoxoxoxoxoxoxo',O:'..x...x...x...x.',P:'x..x..x...x.x...'}},
 ama:{name:'アマピアノ',bpm:112,range:'108–116',swing:50,kit:'soft',pn:'Perc＝ログドラム風（低い音程つき）',t:{K:'X.......X.....x.',C:'....x.......x...',H:'xoxoxoxoxoxoxoxo',P:'..X...x...X..x..'}},
 hard:{name:'ハードテクノ',bpm:150,range:'145–160',swing:50,kit:'hard',pn:'Perc＝Ride風',t:{K:'X...X...X...X...',C:'....o.......o...',H:'..o...o...o...o.',O:'..x...x...x...x.',P:'o.o.o.o.o.o.o.o.'}},
 baile:{name:'ブラジリアン・ファンク（タンボルザン）',bpm:130,range:'130–150',swing:50,kit:'808',pn:'Perc＝タム風',t:{K:'X..x..x.X..x..x.',C:'....x.......x...',H:'x.x.x.x.x.x.x.x.',P:'...o..o....o..o.'}},
 dnb:{name:'ジャングル／ドラムンベース',bpm:172,range:'160–180（近年は170–175）',swing:50,kit:'dnb',pn:'Perc＝Ride風',t:{K:'X.........x.....',S:'....X..g...gX..g',H:'x.x.x.x.x.x.x.x.',P:'................'}}
};
window.DRUMPAT=PAT;

/* ---- 音づくり ---- */
var MASTER=0.30;
/* 最悪条件(BPM200・Swing70)でも平均RMS −18 dBFS 以下、ピーク −6 dBFS 以下に収める補正(dB) */
var TRIM={pop:0.2,rb1:-2.5,rb2:1.5,rock1:-1.7,rock2:-1.7,house:1.4,trap:1.3,ukg:1.5,afro:0.1,ama:1.8,hard:2.3,baile:1.8,dnb:1.5};
function noiseBuf(ctx){if(ctx._nb)return ctx._nb;var n=ctx.sampleRate,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0),s=12345;
  for(var i=0;i<n;i++){s=(s*1664525+1013904223)>>>0;d[i]=s/2147483648-1}ctx._nb=b;return b}
function env(g,t,peak,dec){g.gain.setValueAtTime(0.0001,t);g.gain.linearRampToValueAtTime(peak,t+0.002);g.gain.exponentialRampToValueAtTime(0.0001,t+dec)}
function noise(ctx,out,t,dec,type,freq,q,peak){var s=ctx.createBufferSource();s.buffer=noiseBuf(ctx);var f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q||0.7;var g=ctx.createGain();env(g,t,peak,dec);s.connect(f);f.connect(g);g.connect(out);s.start(t,0.1);s.stop(t+dec+0.05)}
function tone(ctx,out,t,f0,f1,dec,peak,type){var o=ctx.createOscillator();o.type=type||'sine';o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+Math.min(dec,0.12));var g=ctx.createGain();env(g,t,peak,dec);o.connect(g);g.connect(out);o.start(t);o.stop(t+dec+0.05)}
function kick(ctx,out,t,v,kit){
  var K={acou:[130,52,0.28,1,0],soft:[110,48,0.35,1,0],house:[150,48,0.3,1,0],'808':[95,40,0.7,0.95,0],hard:[170,45,0.5,1,1],dnb:[140,48,0.3,1,0]}[kit]||[130,50,.3,1,0];
  if(K[4]){var ws=ctx.createWaveShaper(),c=new Float32Array(257);for(var i=0;i<257;i++){var x=i/128-1;c[i]=Math.tanh(x*3)/Math.tanh(3)}ws.curve=c;var g2=ctx.createGain();g2.gain.value=0.8;ws.connect(g2);g2.connect(out);out=ws}
  tone(ctx,out,t,K[0],K[1],K[2],v*K[3]);noise(ctx,out,t,0.012,'highpass',2500,0.7,v*0.18)}
function snare(ctx,out,t,v,kit){tone(ctx,out,t,kit==='dnb'?260:200,150,0.12,v*0.35,'triangle');noise(ctx,out,t,kit==='808'?0.2:0.16,'highpass',1800,0.7,v*0.55)}
function clap(ctx,out,t,v){for(var i=0;i<3;i++)noise(ctx,out,t+i*0.011,0.02,'bandpass',1300,1.2,v*0.55);noise(ctx,out,t+0.033,0.16,'bandpass',1300,1.2,v*0.5)}
function hat(ctx,out,t,v,open){noise(ctx,out,t,open?0.22:0.04,'highpass',7500,0.7,v*(open?0.28:0.3))}
function perc(ctx,out,t,v,id){
  if(id==='pop'){noise(ctx,out,t,0.06,'bandpass',8000,1.5,v*0.25);return}
  if(id==='rock1'||id==='rock2'){noise(ctx,out,t,1.0,'highpass',5000,0.6,v*0.25);return}
  if(id==='ama'){tone(ctx,out,t,v>0.7?95:70,v>0.7?70:55,0.28,v*0.9,'sine');return}
  if(id==='afro'){tone(ctx,out,t,300,220,0.12,v*0.5,'triangle');return}
  if(id==='baile'){tone(ctx,out,t,180,110,0.14,v*0.55,'sine');return}
  if(id==='hard'||id==='dnb'){noise(ctx,out,t,0.09,'bandpass',9000,2,v*0.22);return}
  tone(ctx,out,t,1700,1500,0.03,v*0.4,'square')}
window.drumHit=function(ctx,out,t,trk,vel,id){var p=PAT[id],v=vel/127;
  if(trk==='K')kick(ctx,out,t,v,p.kit);else if(trk==='S')snare(ctx,out,t,v,p.kit);else if(trk==='C')clap(ctx,out,t,v);
  else if(trk==='H')hat(ctx,out,t,v,false);else if(trk==='O')hat(ctx,out,t,v,true);else if(trk==='P')perc(ctx,out,t,v,id)};
/* 1ステップの開始時刻。swing: 16分2つ組のうち前の音の割合(%) */
function stepTime(t0,i,bpm,swing){var sd=60/bpm/4;return t0+i*sd+((i&1)?(swing/100*2-1)*sd:0)}
window.drumBus=function(ctx,id){var g=ctx.createGain();g.gain.value=MASTER*Math.pow(10,(TRIM[id]||0)/20);g.connect(ctx.destination);return g};
window.drumOffline=function(id,bpm,swing,bars,mutes){
  var sr=44100,n=Math.ceil(sr*60/bpm*4*bars)+sr,ctx=new OfflineAudioContext(1,n,sr),bus=window.drumBus(ctx,id),p=PAT[id],t0=0.05;
  for(var b=0;b<bars;b++)for(var i=0;i<16;i++)for(var k in p.t){var c=p.t[k][i],v=VEL[c];if(v)window.drumHit(ctx,bus,stepTime(t0+b*60/bpm*4,i,bpm,swing),k,v,id)}
  return ctx.startRendering().then(function(buf){var d=buf.getChannelData(0),pk=0,ss=0,from=Math.floor(sr*(0.05+60/bpm*4)),to=Math.floor(sr*(0.05+60/bpm*4*bars)),m=0;
    for(var i=from;i<to;i++){var a=Math.abs(d[i]);if(a>pk)pk=a;ss+=d[i]*d[i];m++}
    return {peakDb:20*Math.log10(pk),rmsDb:10*Math.log10(ss/m)}})};

/* ---- 画面 ---- */
var active=null;
function build(box){
  var id=box.getAttribute('data-p'),p=PAT[id];if(!p)return;
  var keys=Object.keys(p.t),state={bpm:p.bpm,swing:p.swing,mute:{},playing:false,step:-1};
  var h='<h3>'+p.name+'</h3><p class="meta">BPM 目安 '+p.range+'／初期 '+p.bpm+'／スウィング '+p.swing+'%／'+p.pn+'</p>';
  h+='<div class="sgwrap"><div class="sg"><span></span>';
  BEATS.forEach(function(b,i){h+='<span class="hd'+(i%4===0?' b':'')+'" data-h="'+i+'">'+b+'</span>'});
  keys.forEach(function(k){h+='<span class="lb"><button type="button" aria-pressed="true" data-m="'+k+'" title="クリックでミュート">'+TR[k].n+'</button></span>';
    for(var i=0;i<16;i++){var v=VEL[p.t[k][i]];h+='<span class="c'+(i%4===0&&i?' b4':'')+(v?' on':'')+'" data-k="'+k+'" data-i="'+i+'" style="'+(v?'background:rgba(155,63,36,'+(0.25+v/127*0.75).toFixed(2)+')':'')+'" title="'+(v?'velocity '+v:'')+'"></span>'}});
  h+='</div></div>';
  h+='<div class="sctl"><button type="button" class="play">▶ 再生</button><label>BPM <input type="range" min="60" max="200" value="'+p.bpm+'" data-r="bpm"><output>'+p.bpm+'</output></label><label>Swing <input type="range" min="50" max="70" value="'+p.swing+'" data-r="swing"><output>'+p.swing+'%</output></label></div>';
  h+='<details class="sdaw"><summary>DAWに打ち込む（ステップ番号とベロシティ）</summary><div class="tblwrap"><table><tr><th>トラック</th><th>MIDIノート</th><th>ステップ（番号:velocity）</th></tr>';
  keys.forEach(function(k){var l=[];for(var i=0;i<16;i++){var v=VEL[p.t[k][i]];if(v)l.push((i+1)+':'+v)}
    h+='<tr><th>'+TR[k].n+'</th><td>'+(TR[k].midi?TR[k].midi+'（'+TR[k].note+'）':'好みで')+'</td><td>'+l.join('、')+'</td></tr>'});
  h+='</table></div><p class="cap">ステップは1小節を16分音符で数えた番号（1＝1拍目の頭、5＝2拍目の頭、9＝3拍目、13＝4拍目）。</p></details>';
  box.className='seq';box.innerHTML=h;
  var cells=box.querySelectorAll('.c'),heads=box.querySelectorAll('[data-h]'),btn=box.querySelector('.play'),ctx=null,bus,timer,next,idx,q=[],raf;
  function paint(s){for(var i=0;i<cells.length;i++){var ci=+cells[i].getAttribute('data-i');cells[i].classList[ci===s?'add':'remove']('cur')}
    heads.forEach(function(e){e.classList[+e.getAttribute('data-h')===s?'add':'remove']('cur')})}
  function stop(){state.playing=false;clearInterval(timer);cancelAnimationFrame(raf);btn.textContent='▶ 再生';paint(-1);if(ctx){ctx.close();ctx=null}if(active===stop)active=null}
  function sched(){while(next<ctx.currentTime+0.15){var i=idx%16,t=stepTime(next,0,0,0);
      // next は「拍の基準時刻」。スウィングは奇数ステップだけ後ろへずらす
      var sd=60/state.bpm/4,tt=next+((i&1)?(state.swing/100*2-1)*sd:0);
      keys.forEach(function(k){var v=VEL[p.t[k][i]];if(v&&!state.mute[k])window.drumHit(ctx,bus,Math.max(tt,ctx.currentTime),k,v,id)});
      q.push([tt,i]);next+=sd;idx++}}
  function draw(){var t=ctx?ctx.currentTime:0,s=-1;while(q.length&&q[0][0]<=t){s=q.shift()[1]}if(s>=0)paint(s);raf=requestAnimationFrame(draw)}
  btn.addEventListener('click',function(){
    if(state.playing){stop();return}
    if(active)active();
    ctx=new (window.AudioContext||window.webkitAudioContext)();ctx.resume&&ctx.resume();bus=window.drumBus(ctx,id);
    next=ctx.currentTime+0.08;idx=0;q=[];state.playing=true;btn.textContent='■ 停止';active=stop;
    timer=setInterval(sched,25);sched();draw()});
  box.querySelectorAll('[data-r]').forEach(function(r){r.addEventListener('input',function(){var k=r.getAttribute('data-r');state[k]=+r.value;r.nextElementSibling.textContent=r.value+(k==='swing'?'%':'')})});
  box.querySelectorAll('[data-m]').forEach(function(b){b.addEventListener('click',function(){var k=b.getAttribute('data-m'),on=b.getAttribute('aria-pressed')==='true';b.setAttribute('aria-pressed',on?'false':'true');state.mute[k]=on;
    box.querySelectorAll('.c[data-k="'+k+'"]').forEach(function(c){c.classList[on?'add':'remove']('mt')})})});
}
document.addEventListener('DOMContentLoaded',function(){document.querySelectorAll('[data-p]').forEach(build)});
})();
