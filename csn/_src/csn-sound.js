/* CSN 共通音源モジュール v0.1（試作・非公開）
 * 使い方：
 *   const snd = CSNSound.create(ac, dest, {base:'snd/', onStatus:s=>..});   // サイトに置く場合
 *   const snd = CSNSound.create(ac, dest, {manifest:MAN, embedded:EMB});     // artifactなど外部取得できない場合（embed_sound.pyで生成）
 *   snd.use(['piano','violin']);                 // 読み込み開始（待たなくてよい。読み込み中は合成音で鳴る）
 *   snd.note(t, dur, midi, vel, 'violin');       // t=ac時刻(秒), dur=秒, vel=0..1
 *   snd.mode = 'auto'|'synth'|'sample';          // 聴き比べ用
 *   snd.stopAll();  snd.status();  snd.bytes(['piano']);
 * パート名→楽器：CSNSound.part('Soprano')→'choir' など。
 * 音量：読み込み時に楽器ごとのRMSをそろえる（目標0.1）。最終のピーク/RMSは呼び出し側のマスターで −18 dBFS RMS / −6 dBFS ピーク基準に合わせること。
 */
(function(g){
const mtof=m=>440*Math.pow(2,(m-69)/12);
// 楽器の性格：sus=持続音（ループで伸ばす）, atk/rel=立ち上がり・余韻(秒), amp=基準音量
const PROF={piano:{atk:.003,rel:.4,amp:1},harp:{atk:.003,rel:.5,amp:1},'bass-electric':{atk:.005,rel:.15,amp:1},
 violin:{sus:1,atk:.06,rel:.2,amp:.9},cello:{sus:1,atk:.08,rel:.25,amp:.9},contrabass:{sus:1,atk:.08,rel:.25,amp:.9},
 flute:{sus:1,atk:.05,rel:.15,amp:.9},clarinet:{sus:1,atk:.04,rel:.15,amp:.9},bassoon:{sus:1,atk:.05,rel:.15,amp:.9},
 'french-horn':{sus:1,atk:.07,rel:.2,amp:.9},trumpet:{sus:1,atk:.03,rel:.12,amp:.9},trombone:{sus:1,atk:.04,rel:.15,amp:.9},
 tuba:{sus:1,atk:.05,rel:.15,amp:.9},saxophone:{sus:1,atk:.04,rel:.15,amp:.9},choir:{synth:1,atk:.12,rel:.3,amp:.9}};
// パート名→楽器（音域の都合で近い楽器に寄せたものは注）
const PART={piano:'piano',harp:'harp',bassel:'bass-electric','electric bass':'bass-electric',bass_gtr:'bass-electric',
 soprano:'choir',alto:'choir',tenor:'choir',bass:'choir',choir:'choir',
 violin:'violin','violin 1':'violin','violin 2':'violin',vn1:'violin',vn2:'violin',viola:'violin' /*注:violin標本を5〜7半音下げる*/,cello:'cello',vc:'cello',contrabass:'contrabass',
 flute:'flute',oboe:'clarinet' /*注:代用*/,clarinet:'clarinet',bassoon:'bassoon',horn:'french-horn','french horn':'french-horn',
 trumpet:'trumpet',trombone:'trombone','bass trombone':'trombone',tuba:'tuba',
 sax:'saxophone',saxophone:'saxophone','alto sax':'saxophone','tenor sax':'saxophone','bari sax':'saxophone'};
function part(n){return PART[String(n).toLowerCase()]||'piano'}
function create(ac,dest,o){o=o||{};const S={mode:'auto'},inst={},live=new Set();
 const man=o.manifest||null;let manP=null;
 const getMan=()=>man?Promise.resolve(man):(manP=manP||fetch((o.base||'snd/')+'manifest.json').then(r=>r.json()));
 const say=()=>o.onStatus&&o.onStatus(S.status());
 async function loadOne(name){if(inst[name])return;const I=inst[name]={state:'loading',bufs:[],loaded:0,bytes:0};say();
  try{if(PROF[name]&&PROF[name].synth){I.state='ready';say();return}
   const M=(await getMan())[name];if(!M)throw new Error('no manifest '+name);I.bytes=M.bytes;
   let rms=0,n=0;
   await Promise.all(Object.entries(M.notes).map(async([m,f])=>{let ab;
     if(o.embedded){const b=atob(o.embedded[name][m]);ab=Uint8Array.from(b,c=>c.charCodeAt(0)).buffer}
     else{const r=await fetch((o.base||'snd/')+M.dir+'/'+f);ab=await r.arrayBuffer()}
     const b=await ac.decodeAudioData(ab),d=b.getChannelData(0),L=Math.min(d.length,b.sampleRate*1.5);let s=0;for(let i=0;i<L;i++)s+=d[i]*d[i];
     rms+=Math.sqrt(s/L);n++;I.bufs.push({m:+m,b});I.loaded++;say()}));
   I.bufs.sort((a,b)=>a.m-b.m);I.trim=Math.max(.3,Math.min(3,.1/(rms/n||.1)));I.state='ready';
  }catch(e){I.state='error';I.err=String(e);console.error('CSNSound',name,e)}say()}
 S.use=names=>Promise.all(names.map(loadOne));
 S.status=()=>{const r={};for(const k in inst)r[k]={state:inst[k].state,loaded:inst[k].loaded,bytes:inst[k].bytes};return r};
 S.bytes=async names=>{const m=await getMan();return names.reduce((a,n)=>a+((m[n]||{}).bytes||0),0)};
 S.part=part;
 function out(t,end,rel,node){return node}
 function synthNote(t,dur,m,vel,name){const P=PROF[name]||{},amp=.2*vel*(P.synth?1:.55),o1=ac.createOscillator(),o2=ac.createOscillator(),g1=ac.createGain(),g2=ac.createGain();
  if(P.synth){ // 合唱：のこぎり波＋母音(あ)の3つのフォルマント＋ビブラート
   o1.type='sawtooth';o1.frequency.value=mtof(m);const lf=ac.createOscillator(),lg=ac.createGain();lf.frequency.value=5.2;lg.gain.value=mtof(m)*.006;lf.connect(lg);lg.connect(o1.frequency);lf.start(t);lf.stop(t+dur+.4);
   const sum=ac.createGain();[[800,1,.9],[1150,1,.5],[2900,1,.25]].forEach(([f,q,a])=>{const b=ac.createBiquadFilter();b.type='bandpass';b.frequency.value=f;b.Q.value=7;const ga=ac.createGain();ga.gain.value=a;o1.connect(b);b.connect(ga);ga.connect(sum)});
   sum.connect(g1);g1.gain.setValueAtTime(0,t);g1.gain.linearRampToValueAtTime(amp*1.6,t+P.atk);g1.gain.setValueAtTime(amp*1.6,t+dur);g1.gain.linearRampToValueAtTime(0,t+dur+P.rel);g1.connect(dest);o1.start(t);o1.stop(t+dur+P.rel+.05);return}
  o1.type='triangle';o2.type='sine';o1.frequency.value=mtof(m);o2.frequency.value=mtof(m)*2;g2.gain.value=.25;o2.connect(g2);g2.connect(g1);o1.connect(g1);
  g1.gain.setValueAtTime(0,t);g1.gain.linearRampToValueAtTime(amp,t+.008);g1.gain.exponentialRampToValueAtTime(amp*.25,t+Math.min(dur,1.2));g1.gain.exponentialRampToValueAtTime(.0001,t+dur+.12);
  g1.connect(dest);o1.start(t);o2.start(t);o1.stop(t+dur+.15);o2.stop(t+dur+.15)}
 S.note=(t,dur,m,vel,name)=>{name=PROF[name]?name:part(name);vel=vel==null?.8:vel;const I=inst[name],P=PROF[name];
  if(S.mode==='synth'||P.synth||!I||I.state!=='ready'||!I.bufs.length){if(S.mode==='sample'&&!P.synth){/*未読込は無音にせず合成音*/}synthNote(t,dur,m,vel,name);return}
  let best=I.bufs[0];for(const s of I.bufs)if(Math.abs(s.m-m)<Math.abs(best.m-m))best=s;
  const src=ac.createBufferSource(),gn=ac.createGain(),a=P.amp*I.trim*vel*.5,end=t+dur;src.buffer=best.b;src.playbackRate.value=Math.pow(2,(m-best.m)/12);
  if(P.sus&&dur>2.8){src.loop=true;src.loopStart=1.2;src.loopEnd=3.2}
  gn.gain.setValueAtTime(0,t);gn.gain.linearRampToValueAtTime(a,t+P.atk);gn.gain.setValueAtTime(a,end);gn.gain.linearRampToValueAtTime(0,end+P.rel);
  src.connect(gn);gn.connect(dest);src.start(t);src.stop(end+P.rel+.02);live.add(src);src.onended=()=>live.delete(src)};
 S.stopAll=()=>{live.forEach(s=>{try{s.stop()}catch(e){}});live.clear()};
 return S}
g.CSNSound={create,part,PROF,PART}})(typeof window!=='undefined'?window:globalThis);
