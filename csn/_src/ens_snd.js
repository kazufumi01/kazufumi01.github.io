// ---- 実サンプル音源（csn-sound.js）と共通MIDI書出（csn-midi.js）の取り付け
const SND_MAP={vn:'violin',vns:'violin',vc:'cello',fl:'flute',ob:'clarinet',cl:'clarinet',fg:'bassoon',hn:'french-horn',tpt:'trumpet',tbn:'trombone',tuba:'tuba',harp:'harp',pno:'piano',sax:'saxophone',asax:'saxophone',tsax:'saxophone',ubass:'bass-electric'};
const SND_LIST=typeof VN!=='undefined'?['violin','cello']:[...new Set(ROLES.flatMap(r=>r.opts.map(o=>SND_MAP[o.ins])).filter(Boolean))];
let SNDON=true,snd=null,sndOut=null,sndTo=null;
const sndName=x=>{if(typeof VN!=='undefined'){if(!st.ens)return 'choir';return ['violin','violin','violin','cello'][x.hand==='M'?0:VS.indexOf(x.hand)]||'violin'}return SND_MAP[x.ins||'']||null};
function sndInit(){if(snd||!ac||!window.CSNSound)return;sndOut=ac.createGain();sndOut.gain.value=1.4;
 snd=CSNSound.create(ac,sndOut,{base:'snd/',...(typeof CSN_SND_EMB!=='undefined'?{manifest:CSN_SND_MAN,embedded:CSN_SND_EMB}:{}),onStatus:s=>{const ok=Object.values(s).filter(v=>v.state==='ready').length,all=Object.keys(s).length,er=Object.values(s).some(v=>v.state==='error'),el=document.getElementById('sndst');if(el)el.textContent=er?'（サンプル未取得：合成音で鳴ります）':ok<all?`（読み込み中 ${ok}/${all}）`:'（読み込み済み）'}});
 snd.use(SND_LIST.filter(n=>n!=='choir'))}
const _rdy=ready;ready=async()=>{await _rdy();sndInit()};
const _pn=playNote;
playNote=function(ctx,dest,t,dur,x){
 const nm=SNDON&&snd&&ctx===ac?sndName(x):null;
 if(!nm){_pn(ctx,dest,t,dur,x);return}
 if(sndTo!==dest){try{sndOut.disconnect()}catch(e){}sndOut.connect(dest);sndTo=dest}
 const d=x.d===undefined?1:x.d;snd.note(t,Math.max(.05,dur),x.midi,Math.min(1,d*(x.hand==='M'?1:.8)),nm)};
(()=>{const a=document.getElementById('alt');if(!a)return;const l=document.createElement('label');l.style.cssText='display:block;font-size:12px;color:var(--sub);margin:6px 0';
 l.innerHTML='<input type="checkbox" checked> 実際の楽器の録音（サンプル）で鳴らす <span id="sndst"></span>';l.firstChild.onchange=e=>{SNDON=e.target.checked;if(snd)snd.stopAll()};a.parentNode.insertBefore(l,a);
 const c=document.createElement('div');c.style.cssText='font-size:11px;color:var(--sub);margin:4px 0';c.innerHTML='音源：Salamander Grand Piano（Alexander Holm）、tonejs-instruments（N.P. Brosowsky）ほか。CC-BY 3.0 およびパブリックドメイン。';l.after(c)})();
// ---- MIDI書出：全体（パート別トラック）＋パート別ファイルをZIPで
const KEYS=['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
async function exportMidi(){
 const say=t=>$('#alt').textContent=t,k0=V;V=ALLV;
 try{const by={};for(let i=0;i<UI.bars();i++)UI.notes(i).forEach(x=>(by[x.hand]=by[x.hand]||[]).push({midi:x.midi,start:x.start+i*4,dur:x.dur,vel:x.vel||72,ins:x.ins}));
  const ORD=typeof VN!=='undefined'?['M','A','T','B']:ROLES.map(r=>r.hand),hs=Object.keys(by).sort((a,b)=>ORD.indexOf(a)-ORD.indexOf(b));if(!hs.length){say('書き出す音がありません');return}
  const S={title:document.title.split(' ')[0],bpm:BPM,ts:[4,4],key:{tonic:KEYS[((st.tr%12)+12)%12],minor:false},
   markers:SEC.filter(s=>!s.intro).map(s=>({beat:s.a*4,text:s.n})),parts:hs.map(h=>partInfo(h,by[h]))};
  await CSNMidi.save(S,{say});
  say('保存しました。パート別のファイルは、Live・REAPER などで好きな音源のトラックに1本ずつ貼って使えます（_ALL.mid は全パートが入った1本です）')
 }catch(e){say('保存できませんでした。少し待ってもう一度押してください')}finally{V=k0}}
